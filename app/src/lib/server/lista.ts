import { error } from '@sveltejs/kit';
import { dajMigawke, porownajGraczy, UKRYJ_PO, type Migawka } from './migawka.ts';
import { czytajFiltry, NA_STRONE, przedzialExp, type Filtry } from '../filtry.ts';
import { kluczWersji } from '../wersje.ts';
import type { Serwer } from '../typy.ts';

export type Tryb = 'ranking' | 'nowe' | 'wkrotce';

export interface Opcja {
	wartosc: string;
	ile: number;
}

export interface DaneListy {
	tryb: Tryb;
	teraz: number;
	filtry: Filtry;
	wiersze: { nr: number | null; s: Serwer }[];
	razem: number;
	strona: number;
	stron: number;
	wersje: Opcja[];
	opcje: { pvp: Opcja[]; country: Opcja[]; exp: Opcja[]; map: Opcja[] };
	bok: {
		wkrotce: Serwer[];
		zmiany: Serwer[];
		dodane: Serwer[];
		wersje: Opcja[];
	};
	onlineIle: number;
	graczyRazem: number;
	sprawdzono: number | null;
}

/** Migawka albo błąd 503, gdy baza nie odpowiada i nie ma nic w pamięci. */
export async function migawkaAlbo503(): Promise<Migawka> {
	try {
		return await dajMigawke();
	} catch {
		error(503, 'Service temporarily unavailable');
	}
}

function policz(lista: Serwer[], klucz: (s: Serwer) => string | null): Opcja[] {
	const m = new Map<string, number>();
	for (const s of lista) {
		const k = klucz(s);
		if (k !== null) m.set(k, (m.get(k) ?? 0) + 1);
	}
	return [...m.entries()].map(([wartosc, ile]) => ({ wartosc, ile })).sort((a, b) => b.ile - a.ile || a.wartosc.localeCompare(b.wartosc));
}

export async function wczytajListe(url: URL, tryb: Tryb): Promise<DaneListy> {
	const m = await migawkaAlbo503();
	const teraz = Date.now();
	const filtry = czytajFiltry(url.searchParams);

	// Widoczne na listach: dostępne teraz albo widziane w ciągu ostatnich 30 dni.
	const widoczne = m.serwery.filter((s) => s.isOnline || (s.lastOkAt !== null && teraz - s.lastOkAt < UKRYJ_PO));
	let baza = widoczne;
	if (tryb === 'wkrotce') baza = m.serwery.filter((s) => s.launchAt !== null && s.launchAt > teraz);

	const q = filtry.q ? filtry.q.toLowerCase() : null;
	const pasuje = (s: Serwer) =>
		(!filtry.v || s.versionGroup === filtry.v) &&
		(!filtry.pvp || s.pvp === filtry.pvp) &&
		(!filtry.country || s.country === filtry.country) &&
		(!filtry.map || s.map === filtry.map) &&
		(!filtry.exp || przedzialExp(s.exp) === filtry.exp) &&
		(!q ||
			s.name.toLowerCase().includes(q) ||
			s.host.includes(q) ||
			(s.version ?? '').toLowerCase().includes(q) ||
			(s.software ?? '').toLowerCase().includes(q));

	const wybrane = baza.filter(pasuje);
	if (tryb === 'nowe') {
		wybrane.sort((a, b) => b.verifiedAt - a.verifiedAt || a.id - b.id);
	} else if (tryb === 'wkrotce') {
		wybrane.sort((a, b) => (a.launchAt ?? 0) - (b.launchAt ?? 0) || a.id - b.id);
	} else {
		// Najpierw dostępne (według graczy albo dostępności), potem niedostępne od ostatnio widzianych.
		wybrane.sort((a, b) => {
			if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
			if (!a.isOnline) return (b.lastOkAt ?? 0) - (a.lastOkAt ?? 0) || a.id - b.id;
			if (filtry.sort === 'uptime') return (b.uptime7d ?? -1) - (a.uptime7d ?? -1) || porownajGraczy(a, b);
			if (filtry.sort === 'votes') return b.votes30d - a.votes30d || porownajGraczy(a, b);
			return porownajGraczy(a, b);
		});
	}

	const razem = wybrane.length;
	const stron = Math.max(1, Math.ceil(razem / NA_STRONE));
	const strona = Math.min(filtry.p, stron);
	const od = (strona - 1) * NA_STRONE;
	const wiersze = wybrane.slice(od, od + NA_STRONE).map((s, i) => ({
		nr: tryb === 'ranking' && s.isOnline ? od + i + 1 : null,
		s
	}));

	const wersje = policz(baza, (s) => s.versionGroup);
	const zmiany = widoczne
		.filter((s) => s.delta24h !== null && s.delta24h !== 0)
		.sort((a, b) => Math.abs(b.delta24h as number) - Math.abs(a.delta24h as number) || a.id - b.id)
		.slice(0, 5)
		.sort((a, b) => (b.delta24h as number) - (a.delta24h as number));

	return {
		tryb,
		teraz,
		filtry: { ...filtry, p: strona },
		wiersze,
		razem,
		strona,
		stron,
		// Zakładki: dziewięć najliczniejszych grup, ułożone od najstarszej wersji.
		wersje: wersje.slice(0, 9).sort((a, b) => kluczWersji(a.wartosc) - kluczWersji(b.wartosc)),
		opcje: {
			pvp: policz(baza, (s) => s.pvp),
			country: policz(baza, (s) => s.country),
			exp: policz(baza, (s) => przedzialExp(s.exp)),
			map: policz(baza, (s) => s.map)
		},
		bok: {
			wkrotce: m.serwery
				.filter((s) => s.launchAt !== null && s.launchAt > teraz)
				.sort((a, b) => (a.launchAt as number) - (b.launchAt as number))
				.slice(0, 5),
			zmiany,
			dodane: [...widoczne].sort((a, b) => b.verifiedAt - a.verifiedAt || a.id - b.id).slice(0, 5),
			wersje: policz(widoczne, (s) => s.versionGroup).slice(0, 7)
		},
		onlineIle: m.onlineIle,
		graczyRazem: m.graczyRazem,
		sprawdzono: m.sprawdzono
	};
}
