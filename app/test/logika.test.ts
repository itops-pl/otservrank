import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grupaWersji, kluczWersji, poprawnaGrupa } from '../src/lib/wersje.ts';
import { adresListy, czytajFiltry, przedzialExp, stronicowanie } from '../src/lib/filtry.ts';
import { exp, liczba, odmiana, procent, temu, za } from '../src/lib/format.ts';
import { przedzialy, rysuj } from '../src/lib/wykres.ts';
import { sciezka, wInnymJezyku } from '../src/lib/i18n.ts';
import { jsonld } from '../src/lib/jsonld.ts';

test('grupy wersji', () => {
	assert.equal(grupaWersji('15.25'), '15.x');
	assert.equal(grupaWersji('12.91'), '12.x');
	assert.equal(grupaWersji('8.60'), '8.60');
	assert.equal(grupaWersji('8.6'), '8.60');
	assert.equal(grupaWersji('7.4'), '7.4');
	assert.equal(grupaWersji('7.40'), '7.4');
	assert.equal(grupaWersji('8.0'), '8.0');
	assert.equal(grupaWersji(' 10.98 '), '10.98');
	assert.equal(grupaWersji('7.72 custom'), '7.72');
	assert.equal(grupaWersji('abc'), null);
	assert.equal(grupaWersji('<b>8.6'), null);
	assert.equal(grupaWersji('8.600'), null);
	assert.equal(grupaWersji(null), null);
	assert.ok(kluczWersji('7.4') < kluczWersji('7.72'));
	assert.ok(kluczWersji('10.98') < kluczWersji('12.x'));
	assert.ok(poprawnaGrupa('12.x') && poprawnaGrupa('8.60') && !poprawnaGrupa('8.60;drop') && !poprawnaGrupa('x.x'));
});

test('filtry z adresu: tylko znane wartości', () => {
	const f = czytajFiltry(new URLSearchParams('v=8.60&pvp=war&country=PL&map=real&exp=mid&q=  Run  aria &sort=uptime&p=3'));
	assert.deepEqual(f, { v: '8.60', pvp: 'war', country: 'PL', map: 'real', exp: 'mid', q: 'Run aria', sort: 'uptime', p: 3 });
	const zle = czytajFiltry(new URLSearchParams('v=<script>&pvp=x&country=pl&map=1&exp=9&sort=drop&p=-5&q=' + 'a'.repeat(200)));
	assert.deepEqual({ ...zle, q: null }, { v: null, pvp: null, country: null, map: null, exp: null, q: null, sort: 'players', p: 1 });
	assert.equal(zle.q?.length, 64);
	assert.equal(czytajFiltry(new URLSearchParams('p=1.5')).p, 1);
	assert.equal(czytajFiltry(new URLSearchParams('p=99999')).p, 1);
});

test('adres listy', () => {
	const f = czytajFiltry(new URLSearchParams('v=8.60&p=3'));
	assert.equal(adresListy('/pl', f), '/pl?v=8.60');
	assert.equal(adresListy('/pl', f, { p: 2 }), '/pl?v=8.60&p=2');
	assert.equal(adresListy('/', f, { v: null }), '/');
	assert.equal(adresListy('/', f, { q: 'a b&c' }), '/?v=8.60&q=a+b%26c');
	assert.equal(adresListy('/', f, { country: 'PL' }), '/?v=8.60&country=PL');
});

test('przedziały exp i stronicowanie', () => {
	assert.equal(przedzialExp(1), 'low');
	assert.equal(przedzialExp(3), 'low');
	assert.equal(przedzialExp(10), 'mid');
	assert.equal(przedzialExp(200), 'high');
	assert.equal(przedzialExp(999), 'fun');
	assert.equal(przedzialExp(null), null);
	assert.deepEqual(stronicowanie(1, 1), []);
	assert.deepEqual(stronicowanie(1, 3), [1, 2, 3]);
	assert.deepEqual(stronicowanie(6, 20), [1, 0, 4, 5, 6, 7, 8, 0, 20]);
});

test('formatowanie', () => {
	assert.equal(liczba(1284), '1\u00a0284');
	assert.equal(liczba(18412), '18\u00a0412');
	assert.equal(liczba(999), '999');
	assert.equal(procent(1), '100%');
	assert.equal(procent(0.9912), '99.1%');
	assert.equal(procent(0.5), '50%');
	assert.equal(procent(null), '–');
	assert.equal(exp(1), '1x');
	assert.equal(exp(2.5), '2.5x');
	assert.equal(exp(999.4), '999x');
	assert.equal(exp(null), '–');
	assert.equal(odmiana(1, 'serwer', 'serwery', 'serwerów'), 'serwer');
	assert.equal(odmiana(3, 'serwer', 'serwery', 'serwerów'), 'serwery');
	assert.equal(odmiana(12, 'serwer', 'serwery', 'serwerów'), 'serwerów');
	assert.equal(odmiana(22, 'serwer', 'serwery', 'serwerów'), 'serwery');
	assert.equal(temu('pl', 30_000), 'przed chwilą');
	assert.equal(temu('en', 5 * 60_000), '5 min ago');
	assert.equal(temu('pl', 3 * 3_600_000), '3 h temu');
	assert.equal(temu('en', 3 * 86_400_000), '3 d ago');
	assert.equal(za(5 * 86_400_000 + 21 * 3_600_000), '5 d 21 h');
	assert.equal(za(16 * 86_400_000), '16 d');
});

test('ścieżki językowe', () => {
	assert.equal(sciezka('en', '/'), '/');
	assert.equal(sciezka('pl', '/'), '/pl');
	assert.equal(sciezka('pl', '/server/x'), '/pl/server/x');
	assert.equal(wInnymJezyku('/pl/server/x', 'en'), '/server/x');
	assert.equal(wInnymJezyku('/pl', 'en'), '/');
	assert.equal(wInnymJezyku('/new', 'pl'), '/pl/new');
	assert.equal(wInnymJezyku('/plan', 'pl'), '/pl/plan');
	assert.equal(wInnymJezyku('//zly.example', 'en'), '/zly.example');
	assert.equal(wInnymJezyku('/pl//zly.example', 'en'), '/zly.example');
	assert.equal(wInnymJezyku('//zly.example', 'pl'), '/pl/zly.example');
});

test('wykres: ścieżki, przerwy i osie', () => {
	const teraz = Date.UTC(2026, 11, 3, 18, 0, 0);
	const krok = 5 * 60_000;
	const punkty = [];
	for (let i = 0; i < 100; i++) {
		const t = teraz - (100 - i) * krok;
		const offline = i >= 40 && i < 50;
		punkty.push({ t, v: offline ? null : 10 + (i % 7), u: offline ? 0 : 1 });
	}
	const w = rysuj(punkty, '24h', teraz);
	assert.equal(w.pusty, false);
	assert.equal(w.linie.length, 2);
	assert.equal(w.pola.length, 2);
	assert.equal(w.przerwy.length, 10);
	assert.ok(w.osX.length >= 4 && w.osX.every((o) => /^\d\d:00$/.test(o.opis)));
	assert.equal(w.osY[0].opis, '0');
	assert.equal(w.osY[4].opis, '20');
	// Ścieżki zawierają wyłącznie polecenia M, L, Z i liczby.
	for (const d of [...w.linie, ...w.pola]) assert.match(d, /^[MLZ0-9. ]+$/);
	const pusty = rysuj([], '7d', teraz);
	assert.equal(pusty.pusty, true);
	const jeden = rysuj([{ t: teraz - krok, v: 5, u: 1 }], '24h', teraz);
	assert.equal(jeden.linie.length, 1);
});

test('wykres: łączenie w przedziały', () => {
	const h = 3_600_000;
	const p = przedzialy(
		[
			{ t: 0, v: 10, u: 1 },
			{ t: h, v: 20, u: 1 },
			{ t: 2 * h, v: null, u: 0 },
			{ t: 6 * h, v: null, u: 0 }
		],
		6 * h
	);
	assert.equal(p.length, 2);
	assert.equal(p[0].v, 15);
	assert.ok(Math.abs(p[0].u - 2 / 3) < 1e-9);
	assert.equal(p[1].v, null);
});

test('dane strukturalne nie wychodzą poza znacznik', () => {
	const s = jsonld({ name: '</script><script>alert(1)</script>', x: 'a&b\u2028' });
	assert.equal(s.match(/<\/script>/g)?.length, 1);
	assert.ok(!s.includes('<script>alert'));
	assert.ok(s.startsWith('<script type="application/ld+json">{'));
	assert.equal(JSON.parse(s.slice(35, -9)).name, '</script><script>alert(1)</script>');
});
