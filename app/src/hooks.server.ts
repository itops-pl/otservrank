import type { Handle, HandleServerError, ServerInit } from '@sveltejs/kit/hooks';
import { uruchomSprzatanie } from '#lib/server/sprzatanie.ts';

const NOINDEX = process.env.OTSR_NOINDEX === '1';

// Strony konta i panelu: nigdy w pamięci podręcznej, nigdy w wyszukiwarce.
// Rozpoznajemy je po trasie, a nie po adresie: adres może być zapisany na wiele sposobów (np. /%61ccount).
const PRYWATNE = /^\/\[\[lang=lang\]\]\/(?:login|register|account|admin|server\/\[slug=slug\]\/vote)(?:\/|$)/;
const PRYWATNE_ADRES = /^\/(?:pl\/)?(?:login|register|account|admin|server\/[^/]+\/vote)(?:\/|$)/i;

export const init: ServerInit = () => {
	uruchomSprzatanie();
};

export const handle: Handle = async ({ event, resolve }) => {
	const p = event.url.pathname;
	const lang = event.params.lang === 'pl' || p === '/pl' || p.startsWith('/pl/') ? 'pl' : 'en';
	event.locals.lang = lang;
	let adres = p;
	try {
		adres = decodeURIComponent(p);
	} catch {
		// zły zapis procentowy: zostaje adres surowy
	}
	const prywatna = PRYWATNE.test(event.route.id ?? '') || PRYWATNE_ADRES.test(adres);

	const odp = await resolve(event, {
		transformPageChunk: ({ html }) => html.replace('%otsr.lang%', lang)
	});

	const typ = odp.headers.get('content-type') ?? '';
	if (prywatna) {
		odp.headers.set('cache-control', 'no-store');
		odp.headers.set('x-robots-tag', 'noindex');
		return odp;
	}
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
		// Trasa zamiast adresu: adres strony ustawiania hasła zawiera jednorazowy sekret.
		console.error(`błąd ${event.request.method} ${event.route.id ?? '(brak trasy)'}: ${e?.message ?? String(e)}`);
	}
};
