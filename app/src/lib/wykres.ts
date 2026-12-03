import type { Punkt, Zakres } from './typy.ts';

export interface Wykres {
	w: number;
	h: number;
	/** Obszar rysowania (bez marginesów na opisy osi). */
	x0: number;
	y0: number;
	x1: number;
	y1: number;
	linie: string[];
	pola: string[];
	osY: { y: number; opis: string }[];
	osX: { x: number; opis: string }[];
	/** Odcinki bez odpowiedzi serwera (czerwone znaczniki u dołu). */
	przerwy: { x: number; w: number }[];
	pusty: boolean;
}

export const KROK: Record<Zakres, number> = {
	'24h': 5 * 60_000,
	'7d': 3_600_000,
	'30d': 6 * 3_600_000,
	'1y': 86_400_000
};

export const DLUGOSC: Record<Zakres, number> = {
	'24h': 86_400_000,
	'7d': 7 * 86_400_000,
	'30d': 30 * 86_400_000,
	'1y': 365 * 86_400_000
};

function ladnyMax(m: number): number {
	if (m <= 4) return 4;
	const p = Math.pow(10, Math.floor(Math.log10(m)));
	for (const k of [1, 2, 4, 5, 8, 10]) if (m <= k * p) return k * p;
	return 10 * p;
}

function dwie(n: number): string {
	return String(n).padStart(2, '0');
}

function znacznikiX(zakres: Zakres, od: number, do_: number): { t: number; opis: string }[] {
	const wynik: { t: number; opis: string }[] = [];
	if (zakres === '24h') {
		const krok = 4 * 3_600_000;
		for (let t = Math.ceil(od / krok) * krok; t <= do_; t += krok) {
			wynik.push({ t, opis: `${dwie(new Date(t).getUTCHours())}:00` });
		}
	} else if (zakres === '7d' || zakres === '30d') {
		const krok = (zakres === '7d' ? 1 : 5) * 86_400_000;
		for (let t = Math.ceil(od / krok) * krok; t <= do_; t += krok) {
			const d = new Date(t);
			wynik.push({ t, opis: `${dwie(d.getUTCDate())}.${dwie(d.getUTCMonth() + 1)}` });
		}
	} else {
		const d = new Date(od);
		let rok = d.getUTCFullYear();
		let mies = d.getUTCMonth() + 1;
		for (;;) {
			if (mies > 11) {
				mies = 0;
				rok++;
			}
			const t = Date.UTC(rok, mies, 1);
			if (t > do_) break;
			wynik.push({ t, opis: `${dwie(mies + 1)}.${String(rok).slice(2)}` });
			mies += 2;
		}
	}
	return wynik;
}

/** Zamienia pomiary na gotowe ścieżki SVG. Rysowanie odbywa się na serwerze, bez skryptów w przeglądarce. */
export function rysuj(punkty: Punkt[], zakres: Zakres, teraz: number): Wykres {
	const w = 760;
	const h = 230;
	const x0 = 38;
	const y0 = 10;
	const x1 = w - 8;
	const y1 = h - 26;
	const do_ = teraz;
	const od = teraz - DLUGOSC[zakres];
	const krok = KROK[zakres];
	const wZakresie = punkty.filter((p) => p.t >= od - krok && p.t <= do_);
	const maks = ladnyMax(Math.max(0, ...wZakresie.map((p) => p.v ?? 0)));
	const X = (t: number) => x0 + ((Math.min(Math.max(t, od), do_) - od) / (do_ - od)) * (x1 - x0);
	const Y = (v: number) => y1 - (v / maks) * (y1 - y0);
	const r = (n: number) => Math.round(n * 10) / 10;

	const linie: string[] = [];
	const pola: string[] = [];
	const przerwy: { x: number; w: number }[] = [];
	let odcinek: { x: number; y: number }[] = [];
	const zamknij = () => {
		if (odcinek.length === 1) {
			// Pojedynczy pomiar: krótka kreska, żeby był widoczny.
			const p = odcinek[0];
			odcinek = [{ x: Math.max(x0, p.x - 1.5), y: p.y }, { x: Math.min(x1, p.x + 1.5), y: p.y }];
		}
		if (odcinek.length > 1) {
			const d = odcinek.map((p, i) => `${i ? 'L' : 'M'}${r(p.x)} ${r(p.y)}`).join('');
			linie.push(d);
			pola.push(`${d}L${r(odcinek[odcinek.length - 1].x)} ${y1}L${r(odcinek[0].x)} ${y1}Z`);
		}
		odcinek = [];
	};
	let poprz: number | null = null;
	for (const p of wZakresie) {
		if (p.u < 0.5) przerwy.push({ x: r(X(p.t)), w: Math.max(1.5, r(X(p.t + krok) - X(p.t))) });
		if (p.v === null) {
			zamknij();
			poprz = null;
			continue;
		}
		if (poprz !== null && p.t - poprz > krok * 2.5) zamknij();
		odcinek.push({ x: X(p.t), y: Y(p.v) });
		poprz = p.t;
	}
	zamknij();

	const osY = [0, 0.25, 0.5, 0.75, 1].map((k) => {
		const v = maks * k;
		return { y: r(Y(v)), opis: Number.isInteger(v) ? String(v) : v.toFixed(1) };
	});
	const osX = znacznikiX(zakres, od, do_)
		.map((z) => ({ x: r(X(z.t)), opis: z.opis }))
		.filter((z) => z.x >= x0 + 14 && z.x <= x1 - 14);

	return { w, h, x0, y0, x1, y1, linie, pola, osY, osX, przerwy, pusty: linie.length === 0 };
}

/** Łączy punkty w przedziały o stałej długości (średnia graczy i dostępności). */
export function przedzialy(punkty: Punkt[], krok: number): Punkt[] {
	const m = new Map<number, { sv: number; nv: number; su: number; n: number }>();
	for (const p of punkty) {
		const k = Math.floor(p.t / krok) * krok;
		const e = m.get(k) ?? { sv: 0, nv: 0, su: 0, n: 0 };
		if (p.v !== null) {
			e.sv += p.v;
			e.nv++;
		}
		e.su += p.u;
		e.n++;
		m.set(k, e);
	}
	return [...m.entries()]
		.sort((a, b) => a[0] - b[0])
		.map(([t, e]) => ({ t, v: e.nv ? e.sv / e.nv : null, u: e.su / e.n }));
}
