import { dajMigawke } from '#lib/server/migawka.ts';
import { sciezka } from '#lib/i18n.ts';
import type { RequestHandler } from './$types';

let gotowa: { o: number; xml: string } | null = null;
const naglowki = { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=600' };

// Mapa strony: strony stałe i strony serwerów, każda w obu językach. Budowana raz na odświeżenie listy.
export const GET: RequestHandler = async () => {
	const origin = (process.env.ORIGIN ?? 'https://otservrank.com').replace(/\/$/, '');
	let slugi: string[] = [];
	let o = 0;
	try {
		const m = await dajMigawke();
		if (gotowa && gotowa.o === m.o) return new Response(gotowa.xml, { headers: naglowki });
		o = m.o;
		slugi = m.serwery.map((s) => s.slug);
	} catch {
		return new Response('Service temporarily unavailable', { status: 503 });
	}
	const sciezki = ['/', '/new', '/soon', '/countries', '/help', '/terms', '/privacy', ...slugi.map((s) => '/server/' + s)];
	const wpis = (p: string) =>
		(['en', 'pl'] as const)
			.map(
				(l) =>
					`<url><loc>${origin}${sciezka(l, p)}</loc>` +
					`<xhtml:link rel="alternate" hreflang="en" href="${origin}${sciezka('en', p)}"/>` +
					`<xhtml:link rel="alternate" hreflang="pl" href="${origin}${sciezka('pl', p)}"/></url>`
			)
			.join('');
	// Slug ma tylko małe litery, cyfry i myślniki (pilnuje tego baza), więc nie wymaga zamiany znaków XML.
	const xml =
		'<?xml version="1.0" encoding="UTF-8"?>' +
		'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' +
		sciezki.filter((p) => /^\/[a-z0-9/-]*$/.test(p)).map(wpis).join('') +
		'</urlset>';
	gotowa = { o, xml };
	return new Response(xml, { headers: naglowki });
};
