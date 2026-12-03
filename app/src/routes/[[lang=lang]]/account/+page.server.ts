import { fail, redirect } from '@sveltejs/kit';
import { sciezka } from '#lib/i18n.ts';
import { ipGoscia, komunikat } from '#lib/server/gosc.ts';
import { Zajete } from '#lib/server/haslo.ts';
import { hasloKontaPasuje, sprawdzHaslo, ustawHaslo } from '#lib/server/konta.ts';
import { bledyLogowaniaPara, LIMIT_PARA } from '#lib/server/limity.ts';
import { wymagajKonta, zakonczSesje, zakonczWszystkieSesje, zalozSesje } from '#lib/server/sesja.ts';
import { LIMIT_OCZEKUJACYCH, LIMIT_WPISOW, wpisyKonta } from '#lib/server/wpisy.ts';
import { kluczIp, zapisz } from '#lib/server/zdarzenia.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const konto = await wymagajKonta(event);
	return {
		konto,
		wpisy: await wpisyKonta(konto.id),
		teraz: Date.now(),
		limity: { oczekujace: LIMIT_OCZEKUJACYCH, razem: LIMIT_WPISOW },
		ok: komunikat(event.url, ['haslo', 'usunieto'] as const)
	};
};

export const actions: Actions = {
	logout: async (event) => {
		const konto = await wymagajKonta(event);
		await zakonczSesje(event);
		await zapisz('logout', { userId: konto.id, ip: ipGoscia(event) });
		redirect(303, sciezka(event.locals.lang, '/login'));
	},

	password: async (event) => {
		const konto = await wymagajKonta(event);
		const f = await event.request.formData();
		const obecne = f.get('current');
		const nowe = f.get('password');
		const ip = ipGoscia(event);
		const klucz = kluczIp(ip) + '|' + konto.email;
		if (bledyLogowaniaPara.ile(klucz) >= LIMIT_PARA) return fail(429, { blad: 'zaDuzo' as const });
		const blad = sprawdzHaslo(nowe, konto.email);
		if (blad) return fail(400, { blad });
		if (nowe !== f.get('password2')) return fail(400, { blad: 'hasloRozne' as const });
		try {
			if (typeof obecne !== 'string' || obecne.length > 256 || !(await hasloKontaPasuje(konto.id, obecne))) {
				bledyLogowaniaPara.dodaj(klucz);
				return fail(400, { blad: 'obecne' as const });
			}
			await ustawHaslo(konto.id, nowe as string);
		} catch (e) {
			if (e instanceof Zajete) return fail(503, { blad: 'zajete' as const });
			throw e;
		}
		// Zmiana hasła wylogowuje wszystkie urządzenia; to dostaje nową sesję.
		await zakonczWszystkieSesje(konto.id);
		await zalozSesje(event, konto.id);
		await zapisz('password_change', { userId: konto.id, ip });
		redirect(303, sciezka(event.locals.lang, '/account') + '?ok=haslo');
	}
};
