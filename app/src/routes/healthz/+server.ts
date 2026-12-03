import type { RequestHandler } from './$types';

// Sprawdzenie, że proces odpowiada (dla Dockera). Nie pyta bazy: jej stan pilnuje osobna kontrola.
export const GET: RequestHandler = () => new Response('ok', { headers: { 'cache-control': 'no-store' } });
