import { fail, redirect } from '@sveltejs/kit';
import { sciezka } from '#lib/i18n.ts';
import { ipGoscia } from '#lib/server/gosc.ts';
import { Zajete } from '#lib/server/haslo.ts';
import { normalizujEmail, sprawdzLogowanie } from '#lib/server/konta.ts';
import {
	bledyLogowaniaEmail,
	bledyLogowaniaIp,
	bledyLogowaniaPara,
	LIMIT_EMAIL,
	LIMIT_IP,
	LIMIT_LOGOWAN_Z_ADRESU,
	LIMIT_PARA,
	LIMIT_PROB_NA_MINUTE,
	logowaniaZAdresu,
	wszystkieProby
} from '#lib/server/limity.ts';
import { rejestracjaOtwarta } from '#lib/server/rejestracja.ts';
import { bezpiecznyPowrot, ktoZalogowany, zalozSesje } from '#lib/server/sesja.ts';
import { kluczIp, zapisz } from '#lib/server/zdarzenia.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	if (await ktoZalogowany(event)) redirect(303, sciezka(event.locals.lang, '/account'));
	return { next: bezpiecznyPowrot(event.url.searchParams.get('next')), rejestracja: rejestracjaOtwarta() };
};

export const actions: Actions = {
	default: async (event) => {
		const f = await event.request.formData();
		const wpisany = String(f.get('email') ?? '').slice(0, 254);
		const haslo = f.get('password');
		const next = bezpiecznyPowrot(typeof f.get('next') === 'string' ? (f.get('next') as string) : null);
		const email = normalizujEmail(wpisany);
		if (!email || typeof haslo !== 'string' || haslo.length === 0 || haslo.length > 256) {
			return fail(400, { email: wpisany, blad: 'logowanie' as const });
		}
		const ip = ipGoscia(event);
		const kip = kluczIp(ip);
		const para = kip + '|' + email;
		if (
			logowaniaZAdresu.ile(kip) >= LIMIT_LOGOWAN_Z_ADRESU ||
			bledyLogowaniaIp.ile(kip) >= LIMIT_IP ||
			bledyLogowaniaPara.ile(para) >= LIMIT_PARA ||
			bledyLogowaniaEmail.ile(email) >= LIMIT_EMAIL
		) {
			return fail(429, { email: wpisany, blad: 'zaDuzo' as const });
		}
		if (wszystkieProby.ile('wszystkie') >= LIMIT_PROB_NA_MINUTE) return fail(503, { email: wpisany, blad: 'zajete' as const });
		wszystkieProby.dodaj('wszystkie');
		logowaniaZAdresu.dodaj(kip);

		let id: number | null;
		try {
			id = await sprawdzLogowanie(email, haslo);
		} catch (e) {
			if (e instanceof Zajete) return fail(503, { email: wpisany, blad: 'zajete' as const });
			throw e;
		}
		if (id === null) {
			bledyLogowaniaIp.dodaj(kip);
			bledyLogowaniaPara.dodaj(para);
			bledyLogowaniaEmail.dodaj(email);
			return fail(400, { email: wpisany, blad: 'logowanie' as const });
		}
		bledyLogowaniaPara.wyczysc(para);
		await zalozSesje(event, id);
		await zapisz('login', { userId: id, ip });
		redirect(303, next ?? sciezka(event.locals.lang, '/account'));
	}
};
