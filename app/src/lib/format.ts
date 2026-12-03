import type { Lang } from './typy.ts';

/** Liczba z odstępem co trzy cyfry (1 284), bez zależności od ustawień systemu. */
export function liczba(n: number): string {
	return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
}

/** Przecinek dziesiętny po polsku, kropka po angielsku. */
function dzies(s: string, lang: Lang): string {
	return lang === 'pl' ? s.replace('.', ',') : s;
}

export function procent(u: number | null, lang: Lang = 'en'): string {
	if (u === null) return '–';
	const p = u * 100;
	if (p >= 99.95) return '100%';
	return dzies(p.toFixed(1).replace(/\.0$/, ''), lang) + '%';
}

export function exp(n: number | null, lang: Lang = 'en'): string {
	if (n === null) return '–';
	const s = n >= 100 ? String(Math.round(n)) : String(Math.round(n * 10) / 10);
	return dzies(s, lang) + 'x';
}

/** Polska odmiana: 1 serwer, 2 serwery, 5 serwerów. */
export function odmiana(n: number, jeden: string, kilka: string, wiele: string): string {
	if (n === 1) return jeden;
	const d = n % 10;
	const s = n % 100;
	if (d >= 2 && d <= 4 && (s < 12 || s > 14)) return kilka;
	return wiele;
}

/** „5 min temu”, „3 h ago”. */
export function temu(lang: Lang, ms: number): string {
	const min = Math.floor(ms / 60000);
	if (min < 1) return lang === 'pl' ? 'przed chwilą' : 'just now';
	let s: string;
	if (min < 60) s = `${min} min`;
	else if (min < 48 * 60) s = `${Math.floor(min / 60)} h`;
	else s = `${Math.floor(min / 1440)} d`;
	return lang === 'pl' ? `${s} temu` : `${s} ago`;
}

/** Odliczanie do startu: „5 d 21 h”, „3 h 10 min”. */
export function za(ms: number): string {
	const min = Math.max(0, Math.floor(ms / 60000));
	const d = Math.floor(min / 1440);
	const h = Math.floor((min % 1440) / 60);
	if (d >= 10) return `${d} d`;
	if (d >= 1) return `${d} d ${h} h`;
	if (h >= 1) return `${h} h ${min % 60} min`;
	return `${min} min`;
}

/** Czas działania serwera od restartu: „12 d 4 h”. */
export function trwanie(sek: number): string {
	return za(sek * 1000);
}

export function data(lang: Lang, ms: number): string {
	const d = new Date(ms);
	const dd = String(d.getUTCDate()).padStart(2, '0');
	const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
	return lang === 'pl' ? `${dd}.${mm}.${d.getUTCFullYear()}` : `${d.getUTCFullYear()}-${mm}-${dd}`;
}

const nazwyKrajow: Partial<Record<Lang, Intl.DisplayNames>> = {};

export function kraj(lang: Lang, kod: string): string {
	try {
		const dn = (nazwyKrajow[lang] ??= new Intl.DisplayNames([lang], { type: 'region' }));
		return dn.of(kod) ?? kod;
	} catch {
		return kod;
	}
}

const nazwyJezykow: Partial<Record<Lang, Intl.DisplayNames>> = {};

export function jezyk(lang: Lang, kod: string): string {
	try {
		const dn = (nazwyJezykow[lang] ??= new Intl.DisplayNames([lang], { type: 'language' }));
		return dn.of(kod) ?? kod;
	} catch {
		return kod;
	}
}
