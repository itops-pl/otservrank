import { fail, redirect } from '@sveltejs/kit';
import { sciezka } from '#lib/i18n.ts';
import { ipGoscia } from '#lib/server/gosc.ts';
import { Zajete } from '#lib/server/haslo.ts';
import { normalizujEmail, sprawdzHaslo, zalozKonto } from '#lib/server/konta.ts';
import {
	LIMIT_KONT_NA_GODZINE,
	LIMIT_PROB_NA_MINUTE,
	LIMIT_REJESTRACJI_Z_ADRESU,
	noweKonta,
	rejestracjeZAdresu,
	wszystkieProby
} from '#lib/server/limity.ts';
import { rejestracjaOtwarta } from '#lib/server/rejestracja.ts';
import { kluczTurnstile, sprawdzTurnstile, turnstileWlaczony } from '#lib/server/turnstile.ts';
import { ktoZalogowany, zalozSesje } from '#lib/server/sesja.ts';
import { ileZAdresu, kluczIp, zapisz } from '#lib/server/zdarzenia.ts';
import type { Actions, PageServerLoad } from './$types';

const KONT_Z_ADRESU_NA_DOBE = 5;

export const load: PageServerLoad = async (event) => {
	if (await ktoZalogowany(event)) redirect(303, sciezka(event.locals.lang, '/account'));
	return { otwarta: rejestracjaOtwarta(), klucz: kluczTurnstile() };
};

export const actions: Actions = {
	default: async (event) => {
		if (!rejestracjaOtwarta()) return fail(403, { email: '', blad: 'formularz' as const });
		const f = await event.request.formData();
		const wpisany = String(f.get('email') ?? '').slice(0, 254);
		const haslo = f.get('password');
		const haslo2 = f.get('password2');
		const zle = (kod: number, blad: 'email' | 'hasloKrotkie' | 'hasloDlugie' | 'hasloEmail' | 'hasloRozne' | 'zajety' | 'limitRejestracji' | 'zajete' | 'formularz' | 'regulamin' | 'turnstile') =>
			fail(kod, { email: wpisany, blad });

		// Pole-pułapka: człowiek go nie widzi, automat zwykle je wypełnia.
		if (String(f.get('website') ?? '') !== '') return zle(400, 'formularz');
		const email = normalizujEmail(wpisany);
		if (!email) return zle(400, 'email');
		const bladHasla = sprawdzHaslo(haslo, email);
		if (bladHasla) return zle(400, bladHasla);
		if (haslo !== haslo2) return zle(400, 'hasloRozne');
		if (f.get('terms') !== '1') return zle(400, 'regulamin');

		const ip = ipGoscia(event);
		const kip = kluczIp(ip);
		if (wszystkieProby.ile('wszystkie') >= LIMIT_PROB_NA_MINUTE || noweKonta.ile('wszystkie') >= LIMIT_KONT_NA_GODZINE) {
			return zle(503, 'zajete');
		}
		if (rejestracjeZAdresu.ile(kip) >= LIMIT_REJESTRACJI_Z_ADRESU) return zle(429, 'limitRejestracji');
		// Miejsce w limitach zajmujemy od razu, przed pierwszym oczekiwaniem: żądania wysłane
		// równocześnie nie przejdą wtedy wszystkie naraz.
		wszystkieProby.dodaj('wszystkie');
		noweKonta.dodaj('wszystkie');
		rejestracjeZAdresu.dodaj(kip);
		if ((await ileZAdresu('register', ip, 24)) >= KONT_Z_ADRESU_NA_DOBE) return zle(429, 'limitRejestracji');
		// Po limitach, żeby automat nie zużywał zapytań do Cloudflare.
		if (turnstileWlaczony()) {
			const t = await sprawdzTurnstile(f.get('cf-turnstile-response'), ip, 'register');
			if (t === 'blad') return zle(503, 'zajete');
			if (t !== 'ok') return zle(400, 'turnstile');
		}

		let id: number | 'zajety';
		try {
			id = await zalozKonto(email, haslo as string, ip);
		} catch (e) {
			if (e instanceof Zajete) return zle(503, 'zajete');
			throw e;
		}
		if (id === 'zajety') return zle(400, 'zajety');
		await zapisz('register', { userId: id, ip });
		await zalozSesje(event, id);
		redirect(303, sciezka(event.locals.lang, '/account'));
	}
};
