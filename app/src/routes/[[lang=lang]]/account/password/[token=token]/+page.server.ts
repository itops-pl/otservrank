import { fail, redirect } from '@sveltejs/kit';
import { sciezka } from '#lib/i18n.ts';
import { ipGoscia } from '#lib/server/gosc.ts';
import { Zajete } from '#lib/server/haslo.ts';
import { linkHaslaWazny, sprawdzHaslo, ustawHasloLinkiem } from '#lib/server/konta.ts';
import { Licznik } from '#lib/server/limity.ts';
import { zakonczWszystkieSesje, zalozSesje } from '#lib/server/sesja.ts';
import { kluczIp, zapisz } from '#lib/server/zdarzenia.ts';
import type { Actions, PageServerLoad } from './$types';

// Zgadywanie linków: najwyżej 20 odsłon i prób na 15 minut z jednego adresu.
const proby = new Licznik(15 * 60_000);

export const load: PageServerLoad = async (event) => {
	const kip = kluczIp(ipGoscia(event));
	if (proby.ile(kip) >= 20) return { email: null };
	proby.dodaj(kip);
	const k = await linkHaslaWazny(event.params.token);
	return { email: k?.email ?? null };
};

export const actions: Actions = {
	default: async (event) => {
		const ip = ipGoscia(event);
		const kip = kluczIp(ip);
		if (proby.ile(kip) >= 20) return fail(429, { blad: 'zaDuzo' as const });
		proby.dodaj(kip);
		const k = await linkHaslaWazny(event.params.token);
		if (!k) return fail(400, { blad: 'link' as const });
		const f = await event.request.formData();
		const haslo = f.get('password');
		const blad = sprawdzHaslo(haslo, k.email);
		if (blad) return fail(400, { blad });
		if (haslo !== f.get('password2')) return fail(400, { blad: 'hasloRozne' as const });
		let id: number | null;
		try {
			id = await ustawHasloLinkiem(event.params.token, haslo as string);
		} catch (e) {
			if (e instanceof Zajete) return fail(503, { blad: 'zajete' as const });
			throw e;
		}
		if (id === null) return fail(400, { blad: 'link' as const });
		await zakonczWszystkieSesje(id);
		await zalozSesje(event, id);
		await zapisz('password_link_used', { userId: id, ip });
		redirect(303, sciezka(event.locals.lang, '/account') + '?ok=haslo');
	}
};
