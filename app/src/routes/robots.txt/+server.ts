import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => {
	const origin = (process.env.ORIGIN ?? 'https://otservrank.com').replace(/\/$/, '');
	// Przed startem strony nie zapraszamy wyszukiwarek mapą; blokuje je nagłówek X-Robots-Tag.
	const mapa = process.env.OTSR_NOINDEX === '1' ? '' : `\nSitemap: ${origin}/sitemap.xml\n`;
	return new Response(`User-agent: *\nAllow: /\n${mapa}`, {
		headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' }
	});
};
