import type { LayoutServerLoad } from './$types';

// Strony są w całości składane na serwerze i nie wysyłają skryptów do przeglądarki.
// Dzięki temu Content-Security-Policy może blokować wszystkie skrypty.
export const csr = false;

export const load: LayoutServerLoad = ({ locals }) => ({
	lang: locals.lang,
	origin: (process.env.ORIGIN ?? 'https://otservrank.com').replace(/\/$/, ''),
	noindex: process.env.OTSR_NOINDEX === '1'
});
