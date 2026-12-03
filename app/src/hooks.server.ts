import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';

const NOINDEX = process.env.OTSR_NOINDEX === '1';

export const handle: Handle = async ({ event, resolve }) => {
	const p = event.url.pathname;
	const lang = p === '/pl' || p.startsWith('/pl/') ? 'pl' : 'en';
	event.locals.lang = lang;

	const odp = await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%otsr.lang%', lang)
	});

	const typ = odp.headers.get('content-type') ?? '';
	if (event.request.method === 'GET' && odp.status === 200 && typ.startsWith('text/html')) {
		// Krótka pamięć podręczna: dane i tak odświeżają się co 30 sekund.
		odp.headers.set('cache-control', 'public, max-age=30');
	}
	// Do czasu oficjalnego startu strona nie jest indeksowana (OTSR_NOINDEX=1 w compose.yml).
	if (NOINDEX) odp.headers.set('x-robots-tag', 'noindex');
	return odp;
};

// Błędy nieprzewidziane trafiają do dziennika kontenera. Do przeglądarki idzie tylko domyślny,
// ogólny komunikat SvelteKit („Internal Error”), nigdy treść błędu.
export const handleError: HandleServerError = ({ kind, error, event }) => {
	if (kind === 'unknown') {
		const e = error as Error;
		console.error(`błąd ${event.request.method} ${event.url.pathname}: ${e?.message ?? String(e)}`);
	}
};
