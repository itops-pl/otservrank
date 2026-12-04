import { error, fail, redirect } from '@sveltejs/kit';
import { sciezka } from '#lib/i18n.ts';
import { doNastepnegoGlosu, glosowalDzis, glosowanieWlaczone, glosySerwera, kluczGlosu, oddajGlos } from '#lib/server/glosy.ts';
import { ipGoscia, komunikat } from '#lib/server/gosc.ts';
import { LIMIT_GLOSOW_NA_MINUTE, LIMIT_PROB_GLOSU, probyGlosu, wszystkieGlosy } from '#lib/server/limity.ts';
import { migawkaAlbo503 } from '#lib/server/lista.ts';
import { kluczTurnstile, sprawdzTurnstile, turnstileWlaczony } from '#lib/server/turnstile.ts';
import type { Actions, PageServerLoad } from './$types';

export type BladGlosu = 'turnstile' | 'siec' | 'limit' | 'pula' | 'limitProb' | 'adres' | 'zajete' | 'brak';

const wlaczone = () => glosowanieWlaczone() && turnstileWlaczony();

export const load: PageServerLoad = async (event) => {
	const m = await migawkaAlbo503();
	const s = m.poSlug.get(event.params.slug);
	if (!s) error(404, 'Not found');
	const ip = ipGoscia(event);
	let glosy = { dzis: 0, d30: 0 };
	let juz = false;
	try {
		[glosy, juz] = await Promise.all([glosySerwera(s.id), wlaczone() ? glosowalDzis(s.id, ip) : Promise.resolve(false)]);
	} catch {
		error(503, 'Service temporarily unavailable');
	}
	return {
		s: { id: s.id, slug: s.slug, name: s.name },
		glosy,
		juz,
		wlaczone: wlaczone(),
		klucz: kluczTurnstile(),
		zaIle: doNastepnegoGlosu(),
		ok: komunikat(event.url, ['glos'] as const)
	};
};

export const actions: Actions = {
	default: async (event) => {
		const zle = (kod: number, blad: BladGlosu) => fail(kod, { blad });
		if (!wlaczone()) return zle(503, 'zajete');
		const m = await migawkaAlbo503();
		const s = m.poSlug.get(event.params.slug);
		if (!s) return zle(404, 'brak');

		const ip = ipGoscia(event);
		const klucz = kluczGlosu(ip);
		if (!ip || !klucz) return zle(400, 'adres');
		if (wszystkieGlosy.ile('wszystkie') >= LIMIT_GLOSOW_NA_MINUTE) return zle(503, 'zajete');
		if (probyGlosu.ile(klucz) >= LIMIT_PROB_GLOSU) return zle(429, 'limitProb');
		// Próbę z łącza liczymy przed oczekiwaniem na Cloudflare. Do limitu całego serwisu wchodzą tylko
		// głosy, które przeszły Turnstile: śmieciowe żądania nie mogą wyłączyć głosowania innym.
		probyGlosu.dodaj(klucz);

		const f = await event.request.formData();
		const t = await sprawdzTurnstile(f.get('cf-turnstile-response'), ip, 'vote');
		if (t === 'blad') return zle(503, 'zajete');
		if (t !== 'ok') return zle(400, 'turnstile');
		if (wszystkieGlosy.ile('wszystkie') >= LIMIT_GLOSOW_NA_MINUTE) return zle(503, 'zajete');
		wszystkieGlosy.dodaj('wszystkie');

		let wynik;
		try {
			wynik = await oddajGlos(s.id, ip);
		} catch (e) {
			console.error('głos nie zapisany:', (e as Error).message);
			return zle(503, 'zajete');
		}
		if (wynik === 'siec') return zle(403, 'siec');
		if (wynik === 'limit') return zle(429, 'limit');
		if (wynik === 'pula') return zle(429, 'pula');
		if (wynik === 'adres') return zle(400, 'adres');
		if (wynik === 'brak') return zle(404, 'brak');
		// „ok” i „juz” kończą się tak samo: gość widzi, że jego dzisiejszy głos jest policzony.
		redirect(303, sciezka(event.locals.lang, `/server/${s.slug}/vote`) + '?ok=glos');
	}
};
