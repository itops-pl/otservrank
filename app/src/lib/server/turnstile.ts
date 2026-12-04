// Cloudflare Turnstile: sprawdzenie, że formularz wysłał człowiek. Włączone tylko, gdy w
// /etc/otservrank/app.env są oba klucze (sudo skrypty/09-glosy.sh turnstile). Weryfikacja idzie
// przez nginx na hoście (172.30.12.1:8445), który przekazuje ją tylko do challenges.cloudflare.com;
// sam kontener strony nie ma wyjścia do internetu.
const KLUCZ = /^[0-9A-Za-z_-]{10,100}$/;
const SITEKEY = process.env.OTSR_TURNSTILE_SITEKEY ?? '';
const SECRET = process.env.OTSR_TURNSTILE_SECRET ?? '';
const URL_WERYFIKACJI = process.env.OTSR_TURNSTILE_URL ?? 'http://172.30.12.1:8445/turnstile/v0/siteverify';
const HOST = new URL(process.env.ORIGIN ?? 'https://otservrank.com').hostname;

export type Akcja = 'vote' | 'register';
export type WynikTurnstile = 'ok' | 'zly' | 'blad';

export function turnstileWlaczony(): boolean {
	return KLUCZ.test(SITEKEY) && KLUCZ.test(SECRET);
}

/** Klucz publiczny do widżetu na stronie (pusty, gdy Turnstile jest wyłączony). */
export function kluczTurnstile(): string {
	return turnstileWlaczony() ? SITEKEY : '';
}

/** Sprawdza odpowiedź widżetu u Cloudflare. „blad” oznacza kłopot po naszej stronie albo Cloudflare, nie gościa. */
export async function sprawdzTurnstile(token: unknown, ip: string | null, akcja: Akcja): Promise<WynikTurnstile> {
	if (!turnstileWlaczony()) return 'blad';
	if (typeof token !== 'string' || token.length < 1 || token.length > 2048) return 'zly';
	const cialo = new URLSearchParams({ secret: SECRET, response: token });
	if (ip) cialo.set('remoteip', ip);
	let odp: Response;
	try {
		odp = await fetch(URL_WERYFIKACJI, { method: 'POST', body: cialo, signal: AbortSignal.timeout(6000) });
	} catch (e) {
		console.error('turnstile: brak połączenia z Cloudflare:', (e as Error).name);
		return 'blad';
	}
	if (!odp.ok) {
		console.error('turnstile: odpowiedź', odp.status);
		return 'blad';
	}
	let j: { success?: unknown; hostname?: unknown; action?: unknown; 'error-codes'?: unknown };
	try {
		j = (await odp.json()) as typeof j;
	} catch {
		return 'blad';
	}
	if (j.success !== true) {
		const kody = Array.isArray(j['error-codes']) ? j['error-codes'].map(String) : [];
		// Zły klucz tajny albo zapytanie: to nasz błąd, nie gościa.
		if (kody.some((k) => k.startsWith('missing-input-secret') || k.startsWith('invalid-input-secret') || k === 'bad-request' || k === 'internal-error')) {
			console.error('turnstile: błąd konfiguracji', kody.join(','));
			return 'blad';
		}
		return 'zly';
	}
	// Token wydany dla innej strony albo innego formularza nie przechodzi.
	if (j.hostname !== HOST || j.action !== akcja) return 'zly';
	return 'ok';
}
