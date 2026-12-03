// Test strony na żywej aplikacji z próbną bazą (uruchamia go skrypty/test-strony.sh).
// Sprawdza kody odpowiedzi, treść, brak skryptów i stylów w treści oraz to, że teksty
// pochodzące od serwerów i właścicieli wychodzą wyłącznie jako zwykły tekst.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const BAZA = process.env.BAZA ?? 'http://127.0.0.1:3000';
const WYJSCIE = process.env.WYJSCIE ?? '';

async function daj(sciezka: string, init?: RequestInit) {
	const r = await fetch(BAZA + sciezka, { redirect: 'manual', ...init });
	return { r, t: await r.text() };
}

/** Nazwy atrybutów wszystkich znaczników (wartości w cudzysłowach są pomijane, a nie przeszukiwane). */
function atrybuty(html: string): string[] {
	const nazwy: string[] = [];
	const znacznik = /<[a-zA-Z][^\s/>]*((?:\s+[^\s=>"'\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/g;
	const atrybut = /\s+([^\s=>"'\/]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/g;
	for (const m of html.matchAll(znacznik)) for (const a of m[1].matchAll(atrybut)) nazwy.push(a[1].toLowerCase());
	return nazwy;
}

/** Żadnych skryptów poza danymi schema.org, żadnych stylów w treści, żadnych obsług zdarzeń. */
function czysty(html: string, gdzie: string) {
	const skrypty = html.match(/<script\b[^>]*>/gi) ?? [];
	for (const s of skrypty) assert.equal(s, '<script type="application/ld+json">', `${gdzie}: niedozwolony skrypt ${s}`);
	assert.ok(!/<style\b/i.test(html), `${gdzie}: znacznik style`);
	assert.ok(!/<(iframe|object|embed|base|form\s[^>]*action="(?!\/))/i.test(html), `${gdzie}: niedozwolony znacznik`);
	const nazwy = atrybuty(html);
	assert.ok(nazwy.length > 20, `${gdzie}: nie udało się odczytać atrybutów`);
	for (const n of nazwy) {
		assert.ok(n !== 'style' && n !== 'srcdoc', `${gdzie}: atrybut ${n}`);
		assert.ok(!n.startsWith('on'), `${gdzie}: atrybut zdarzenia ${n}`);
	}
	for (const m of html.matchAll(/\s(?:href|src|action)="([^"]*)"/g)) {
		assert.ok(!/^\s*(javascript|data|vbscript):/i.test(m[1]), `${gdzie}: adres ${m[1].slice(0, 40)}`);
	}
}

const wiersze = (html: string) => (html.match(/<tr class="r\b/g) ?? []).length;

test('strona główna EN', async () => {
	const { r, t } = await daj('/');
	assert.equal(r.status, 200);
	assert.match(r.headers.get('content-type') ?? '', /^text\/html/);
	assert.equal(r.headers.get('cache-control'), 'public, max-age=30');
	assert.equal(r.headers.get('x-robots-tag'), 'noindex');
	assert.match(t, /<html lang="en">/);
	assert.match(t, /<h1[^>]*>Open Tibia server ranking<\/h1>/);
	assert.match(t, /Drakenfort WAR/);
	assert.equal(wiersze(t), 50);
	assert.match(t, /href="\/\?p=2"/);
	assert.match(t, /<link rel="canonical" href="https:\/\/otservrank\.com\/"/);
	assert.match(t, /hreflang="pl" href="https:\/\/otservrank\.com\/pl"/);
	assert.match(t, /"@type":"WebSite"/);
	assert.ok(!t.includes('Lost Signal'), 'serwer niewidziany od 40 dni nie może być na liście');
	czysty(t, '/');
});

test('strona główna PL i druga strona', async () => {
	const pl = await daj('/pl');
	assert.equal(pl.r.status, 200);
	assert.match(pl.t, /<html lang="pl">/);
	assert.match(pl.t, /Ranking serwerów Open Tibia/);
	assert.match(pl.t, /href="\/pl\/server\/drakenfort-war"/);
	czysty(pl.t, '/pl');
	const p2 = await daj('/?p=2');
	assert.equal(p2.r.status, 200);
	assert.ok(wiersze(p2.t) > 5 && wiersze(p2.t) < 50);
	assert.ok(!p2.t.includes('Lost Signal'));
	const p99 = await daj('/?p=999');
	assert.equal(p99.r.status, 200);
	const ukosnik = await daj('/pl/');
	assert.ok([301, 308].includes(ukosnik.r.status));
	assert.equal(new URL(ukosnik.r.headers.get('location') ?? '', 'http://x/pl/').pathname, '/pl');
});

test('filtry i wyszukiwanie', async () => {
	const v = await daj('/?v=8.60');
	assert.equal(v.r.status, 200);
	assert.match(v.t, /<title>Open Tibia 8\.60 servers \| OTServRank<\/title>/);
	const n = wiersze(v.t);
	assert.ok(n >= 3 && n <= 10, `8.60: ${n} wierszy`);
	assert.match(v.t, /<link rel="canonical" href="https:\/\/otservrank\.com\/\?v=8\.60"/);
	const q = await daj('/?q=drakenfort');
	assert.equal(wiersze(q.t), 1);
	assert.match(q.t, /<meta name="robots" content="noindex"/);
	const kraj = await daj('/pl?country=PL&pvp=war');
	assert.equal(kraj.r.status, 200);
	czysty(kraj.t, 'filtry');
	const pusto = await daj('/?v=3.1');
	assert.equal(pusto.r.status, 200);
	assert.equal(wiersze(pusto.t), 0);
	const up = await daj('/?sort=uptime');
	assert.equal(wiersze(up.t), 50);
});

test('wrogie parametry nie trafiają do strony jako kod', async () => {
	for (const s of [
		'/?q=' + encodeURIComponent('<script>alert(1)</script>'),
		'/?q=' + encodeURIComponent('"><img src=x onerror=alert(1)>'),
		'/?v=' + encodeURIComponent('8.60"><script>'),
		'/?country=' + encodeURIComponent("PL'--"),
		'/?p=' + encodeURIComponent('1;drop table servers'),
		'/pl?' + encodeURIComponent('"><svg onload=alert(1)>') + '=1',
		'/?q=' + encodeURIComponent("' or 1=1 --") + '&sort=' + encodeURIComponent('players;select')
	]) {
		const { r, t } = await daj(s);
		assert.equal(r.status, 200, s);
		assert.ok(!/<script>alert/i.test(t), s);
		assert.ok(!/<img src=x/i.test(t), s);
		assert.ok(!/<svg onload/i.test(t), s);
		czysty(t, s);
	}
});

test('strona serwera i wykresy', async () => {
	for (const zakres of ['', '?r=7d', '?r=30d', '?r=1y', '?r=zly']) {
		const { r, t } = await daj('/server/drakenfort-war' + zakres);
		assert.equal(r.status, 200, zakres);
		assert.match(t, /<svg class="wykres"/, zakres);
		assert.match(t, /class="linia"/, zakres);
		assert.match(t, /"@type":"GameServer"/);
		czysty(t, '/server/drakenfort-war' + zakres);
	}
	const pl = await daj('/pl/server/eldervale-rpg');
	assert.equal(pl.r.status, 200);
	assert.match(pl.t, /Szczegóły/);
	const przerwy = await daj('/server/brightwater');
	assert.match(przerwy.t, /class="przerwa"/, 'serwer z przerwą w działaniu ma znaczniki przerw');
	const stary = await daj('/server/lost-signal');
	assert.equal(stary.r.status, 200);
	assert.match(stary.t, /offline/);
});

test('teksty od serwerów i właścicieli wychodzą jako zwykły tekst', async () => {
	const { r, t } = await daj('/server/zly-wpis');
	assert.equal(r.status, 200);
	// Svelte zamienia „<” i „&” w tekście; samo „>” bez otwierającego „<” jest nieszkodliwe.
	assert.match(t, /<h1>&lt;img src=x onerror=alert\(1\)><\/h1>/);
	assert.ok(!t.includes('<img src=x'));
	assert.ok(!/<script>alert/.test(t));
	assert.ok(!t.includes('<style>body'));
	assert.ok(!t.includes('<svg onload'));
	assert.ok(!t.includes('<b>9.9'));
	czysty(t, '/server/zly-wpis');
	// Dane schema.org: nazwa nie może zamknąć znacznika.
	const ld = t.match(/<script type="application\/ld\+json">(.*?)<\/script>/s);
	assert.ok(ld);
	assert.equal(JSON.parse(ld[1]).name, '<img src=x onerror=alert(1)>');
	const lista = await daj('/?q=zly-wpis');
	assert.equal(wiersze(lista.t), 1);
	assert.ok(!lista.t.includes('<img src=x'));
	czysty(lista.t, 'lista ze złym wpisem');
});

test('wpisy oczekujące i zbanowane są niewidoczne', async () => {
	assert.equal((await daj('/server/oczekujacy')).r.status, 404);
	assert.equal((await daj('/server/zbanowany')).r.status, 404);
	for (const s of ['/', '/?p=2', '/new', '/soon', '/countries', '/sitemap.xml', '/?q=tajny', '/?q=oczekujacy']) {
		const { t } = await daj(s);
		assert.ok(!/Tajny/.test(t), s);
		assert.ok(!t.includes('otservrank-abcdefghjkmn'), s);
		assert.ok(!t.includes('tajny powod'), s);
		assert.ok(!t.includes('203.0.113.'), `${s}: adres IP serwera nie jest publikowany`);
	}
});

test('pozostałe strony', async () => {
	const nowe = await daj('/new');
	assert.equal(nowe.r.status, 200);
	assert.match(nowe.t, /New Open Tibia servers/);
	const wkrotce = await daj('/pl/soon');
	assert.equal(wkrotce.r.status, 200);
	assert.equal(wiersze(wkrotce.t), 3);
	assert.match(wkrotce.t, /Starfall New/);
	for (const s of ['/countries', '/pl/countries', '/help', '/pl/help']) {
		const { r, t } = await daj(s);
		assert.equal(r.status, 200, s);
		czysty(t, s);
	}
	const mapa = await daj('/sitemap.xml');
	assert.equal(mapa.r.status, 200);
	assert.match(mapa.r.headers.get('content-type') ?? '', /xml/);
	assert.match(mapa.t, /<loc>https:\/\/otservrank\.com\/pl\/server\/drakenfort-war<\/loc>/);
	const roboty = await daj('/robots.txt');
	assert.equal(roboty.r.status, 200);
	assert.match(roboty.t, /User-agent: \*/);
	const zdrowie = await daj('/healthz');
	assert.equal(zdrowie.r.status, 200);
	assert.equal(zdrowie.t, 'ok');
});

test('nieznane adresy i metody', async () => {
	for (const s of ['/nie-ma', '/pl/nie-ma', '/de', '/server/ZLY_SLUG', '/server/' + 'a'.repeat(80), '/server/a--b', '/pl/pl', '/.env', '/server/drakenfort-war/x']) {
		const { r, t } = await daj(s);
		assert.equal(r.status, 404, s);
		czysty(t, s);
	}
	for (const s of ['//zly.example', '/pl//zly.example', '//zly.example/pl']) {
		const { t } = await daj(s);
		assert.ok(!/href="\/\/zly/.test(t), `${s}: link poza stronę`);
	}
	const post = await daj('/', { method: 'POST', body: 'x=1', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://otservrank.com' } });
	assert.ok([403, 404, 405].includes(post.r.status), `POST: ${post.r.status}`);
	const obcy = await daj('/', { method: 'POST', body: 'x=1', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://zly.example' } });
	assert.ok([403, 404, 405].includes(obcy.r.status), `POST z obcej strony: ${obcy.r.status}`);
});

test('zapis stron do podglądu', { skip: !WYJSCIE }, async () => {
	await mkdir(WYJSCIE, { recursive: true });
	const glowna = await daj('/pl');
	const css = glowna.t.match(/href="([^"]+\.css)"/);
	assert.ok(css, 'strona linkuje arkusz stylów');
	const arkusz = await daj(css[1].startsWith('/') ? css[1] : '/' + css[1].replace(/^\.\//, ''));
	assert.equal(arkusz.r.status, 200);
	await writeFile(`${WYJSCIE}/styl.css`, arkusz.t);
	const strony: Record<string, string> = {
		'lista-pl': '/pl',
		'lista-en-860': '/?v=8.60',
		'serwer-pl': '/pl/server/drakenfort-war?r=7d',
		'serwer-en-rok': '/server/eldervale-rpg?r=1y',
		'nowe-pl': '/pl/new',
		'wkrotce-en': '/soon',
		'kraje-pl': '/pl/countries',
		'pomoc-pl': '/pl/help',
		'blad-404': '/pl/nie-ma'
	};
	for (const [nazwa, s] of Object.entries(strony)) await writeFile(`${WYJSCIE}/${nazwa}.html`, (await daj(s)).t);
});
