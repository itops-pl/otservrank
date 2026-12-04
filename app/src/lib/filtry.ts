import { poprawnaGrupa } from './wersje.ts';

export const PVP = ['pvp', 'no_pvp', 'pvp_enforced', 'war', 'fun', 'other'] as const;
export const MAPY = ['real', 'custom', 'evo', 'other'] as const;
export const EXP = ['low', 'mid', 'high', 'fun'] as const;
export const SORT = ['players', 'uptime', 'votes'] as const;
export const NA_STRONE = 50;

export interface Filtry {
	v: string | null;
	pvp: (typeof PVP)[number] | null;
	country: string | null;
	map: (typeof MAPY)[number] | null;
	exp: (typeof EXP)[number] | null;
	q: string | null;
	sort: (typeof SORT)[number];
	p: number;
}

function zListy<T extends string>(lista: readonly T[], x: string | null): T | null {
	return x !== null && (lista as readonly string[]).includes(x) ? (x as T) : null;
}

/** Czyta filtry z adresu. Nieznane wartości są pomijane, nigdy nie trafiają dalej. */
export function czytajFiltry(sp: URLSearchParams): Filtry {
	const v = sp.get('v');
	const country = sp.get('country');
	const q = (sp.get('q') ?? '').normalize('NFKC').replace(/\s+/g, ' ').trim().slice(0, 64);
	const p = Number(sp.get('p'));
	return {
		v: v !== null && poprawnaGrupa(v) ? v : null,
		pvp: zListy(PVP, sp.get('pvp')),
		country: country !== null && /^[A-Z]{2}$/.test(country) ? country : null,
		map: zListy(MAPY, sp.get('map')),
		exp: zListy(EXP, sp.get('exp')),
		q: q === '' ? null : q,
		sort: zListy(SORT, sp.get('sort')) ?? 'players',
		p: Number.isInteger(p) && p >= 1 && p <= 1000 ? p : 1
	};
}

/** Buduje adres listy z filtrami; `zmiany` nadpisują bieżące wartości (null usuwa filtr). */
export function adresListy(baza: string, f: Filtry, zmiany: Partial<Filtry> = {}): string {
	const n: Filtry = { ...f, ...zmiany };
	// Zmiana filtra wraca na pierwszą stronę.
	if (!('p' in zmiany)) n.p = 1;
	const sp = new URLSearchParams();
	if (n.v) sp.set('v', n.v);
	if (n.pvp) sp.set('pvp', n.pvp);
	if (n.country) sp.set('country', n.country);
	if (n.map) sp.set('map', n.map);
	if (n.exp) sp.set('exp', n.exp);
	if (n.q) sp.set('q', n.q);
	if (n.sort !== 'players') sp.set('sort', n.sort);
	if (n.p > 1) sp.set('p', String(n.p));
	const s = sp.toString();
	return s ? `${baza}?${s}` : baza;
}

export function przedzialExp(x: number | null): (typeof EXP)[number] | null {
	if (x === null) return null;
	if (x <= 3) return 'low';
	if (x <= 20) return 'mid';
	if (x <= 200) return 'high';
	return 'fun';
}

/** Numery stron do pokazania: 1 … 4 5 [6] 7 8 … 20. Zero oznacza wielokropek. */
export function stronicowanie(strona: number, ile: number): number[] {
	if (ile <= 1) return [];
	const s = new Set<number>([1, ile]);
	for (let i = strona - 2; i <= strona + 2; i++) if (i >= 1 && i <= ile) s.add(i);
	const lista = [...s].sort((a, b) => a - b);
	const wynik: number[] = [];
	let poprz = 0;
	for (const n of lista) {
		if (n - poprz > 1) wynik.push(0);
		wynik.push(n);
		poprz = n;
	}
	return wynik;
}
