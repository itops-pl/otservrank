// Grupowanie wersji klienta podawanych przez serwery (tekst z odpowiedzi statusu).
// Do 10.x liczy się dokładna wersja (7.4, 7.72, 8.60, 10.98), od 11 w górę całe wydanie (12.x, 15.x).

export function grupaWersji(v: string | null | undefined): string | null {
	if (!v) return null;
	const m = /^(\d{1,2})\.(\d{1,2})(?!\d)/.exec(v.trim());
	if (!m) return null;
	const maj = Number(m[1]);
	if (maj < 1) return null;
	if (maj >= 11) return `${maj}.x`;
	const min = m[2].length === 1 ? m[2] + '0' : m[2];
	const k = `${maj}.${min}`;
	if (k === '7.40') return '7.4';
	if (k === '8.00') return '8.0';
	return k;
}

/** Klucz do sortowania grup od najstarszej do najnowszej. */
export function kluczWersji(g: string): number {
	const [a, b] = g.split('.');
	const min = b === 'x' ? 0 : Number(b.length === 1 ? b + '0' : b);
	return Number(a) * 100 + min;
}

export function poprawnaGrupa(g: string): boolean {
	return /^\d{1,2}\.(\d{1,2}|x)$/.test(g);
}
