import type { RequestEvent } from '@sveltejs/kit';

/** Adres IP gościa podany przez nginx (X-Real-IP). null, gdy nie da się go ustalić. */
export function ipGoscia(event: RequestEvent): string | null {
	try {
		return event.getClientAddress();
	} catch {
		return null;
	}
}

/** Komunikat po przekierowaniu: tylko znane klucze trafiają na stronę. */
export function komunikat<T extends string>(url: URL, znane: readonly T[]): T | null {
	const k = url.searchParams.get('ok');
	return (znane as readonly string[]).includes(k ?? '') ? (k as T) : null;
}
