import { error } from '@sveltejs/kit';
import { dajHistorie, dajOpis } from '#lib/server/historia.ts';
import { migawkaAlbo503 } from '#lib/server/lista.ts';
import { rysuj } from '#lib/wykres.ts';
import type { Zakres } from '#lib/typy.ts';
import type { PageServerLoad } from './$types';

const ZAKRESY: readonly Zakres[] = ['24h', '7d', '30d', '1y'];

export const load: PageServerLoad = async ({ params, url }) => {
	const m = await migawkaAlbo503();
	const s = m.poSlug.get(params.slug);
	if (!s) error(404, 'Not found');

	const r = url.searchParams.get('r');
	const zakres: Zakres = ZAKRESY.includes(r as Zakres) ? (r as Zakres) : '24h';
	const teraz = Date.now();
	let historia;
	let opis;
	try {
		[historia, opis] = await Promise.all([dajHistorie(s.id, zakres), dajOpis(s.id)]);
	} catch {
		error(503, 'Service temporarily unavailable');
	}

	return {
		s,
		teraz,
		zakres,
		zakresy: ZAKRESY,
		wykres: rysuj(historia.punkty, zakres, teraz),
		statystyki: { srednia: historia.srednia, min: historia.min, max: historia.max, dostepnosc: historia.dostepnosc },
		opis: opis.description,
		strona: opis.website,
		discord: opis.discord,
		serwerowOnline: m.onlineIle
	};
};
