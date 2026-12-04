// Głosowanie na żywej aplikacji (uruchamia skrypty/test-strony.sh z udawanym Turnstile).
import { test } from 'node:test';
import assert from 'node:assert/strict';

const BAZA = process.env.BAZA ?? 'http://127.0.0.1:3000';
const ORIGIN = 'https://otservrank.com';
const SERWER = '/server/valemire';

async function daj(sciezka: string, ip: string, init: RequestInit = {}) {
	const h = new Headers(init.headers);
	h.set('x-real-ip', ip);
	if (!h.has('accept')) h.set('accept', 'text/html');
	const r = await fetch(BAZA + sciezka, { redirect: 'manual', ...init, headers: h });
	return { r, t: await r.text(), cel: r.headers.get('location') };
}

const glosuj = (sciezka: string, ip: string, token: string | null) => {
	const f = new URLSearchParams();
	if (token !== null) f.set('cf-turnstile-response', token);
	return daj(sciezka, ip, { method: 'POST', body: f, headers: { origin: ORIGIN, 'content-type': 'application/x-www-form-urlencoded' } });
};

const liczbyGlosow = (t: string) => [...t.matchAll(/<div class="w num">([0-9 ]+)<\/div>/g)].map((m) => Number(m[1].replace(/\s/g, '')));

test('strona głosowania: widżet, prywatna, bez pamięci podręcznej', async () => {
	const { r, t } = await daj(SERWER + '/vote', '203.0.113.10');
	assert.equal(r.status, 200);
	assert.equal(r.headers.get('cache-control'), 'no-store');
	assert.match(t, /<script src="https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js" async(="")? defer(="")?><\/script>/);
	assert.match(t, /class="cf-turnstile" data-sitekey="test-klucz-publiczny-123" data-action="vote"/);
	assert.ok(!t.includes('test-sekret'), 'klucz tajny nie trafia na stronę');
	assert.deepEqual(liczbyGlosow(t), [0, 0]);
	const pl = await daj('/pl' + SERWER + '/vote', '203.0.113.10');
	assert.match(pl.t, /Oddaj głos/);
	assert.equal((await daj('/server/nie-ma-takiego/vote', '203.0.113.10')).r.status, 404);
	assert.equal((await daj('/server/oczekujacy/vote', '203.0.113.10')).r.status, 404, 'wpis niezweryfikowany');
});

test('głos: Turnstile, jeden na dobę, liczba na stronie', async () => {
	for (const token of [null, 'zly', 'inna-domena', 'dobry-register']) {
		const w = await glosuj(SERWER + '/vote', '203.0.113.11', token);
		assert.equal(w.r.status, 400, String(token));
		assert.match(w.t, /check did not pass/, String(token));
	}
	const pierwszy = await glosuj(SERWER + '/vote', '203.0.113.11', 'dobry-vote');
	assert.equal(pierwszy.r.status, 303);
	assert.equal(pierwszy.cel, SERWER + '/vote?ok=glos');
	const po = await daj(SERWER + '/vote', '203.0.113.11');
	assert.match(po.t, /your vote for today is counted/);
	assert.ok(!po.t.includes('cf-turnstile'), 'po głosie bez formularza');
	assert.deepEqual(liczbyGlosow(po.t), [1, 1]);
	// Drugi głos z tego samego adresu nie liczy się drugi raz.
	assert.equal((await glosuj(SERWER + '/vote', '203.0.113.11', 'dobry-vote')).r.status, 303);
	assert.deepEqual(liczbyGlosow((await daj(SERWER + '/vote', '203.0.113.12')).t), [1, 1]);
	// Inny adres: drugi głos. Ten sam adres IPv6 w innej podsieci /64, ale tej samej /56: jeden głos.
	assert.equal((await glosuj(SERWER + '/vote', '203.0.113.12', 'dobry-vote')).r.status, 303);
	assert.equal((await glosuj(SERWER + '/vote', '2001:db8:aa:1::5', 'dobry-vote')).r.status, 303);
	assert.equal((await glosuj(SERWER + '/vote', '2001:db8:aa:2::9', 'dobry-vote')).r.status, 303);
	assert.match((await daj(SERWER + '/vote', '2001:db8:aa:3::1')).t, /your vote for today is counted/);
	assert.deepEqual(liczbyGlosow((await daj(SERWER + '/vote', '203.0.113.13')).t), [3, 3]);
});

test('głosy z serwerowni i VPN nie są liczone', async () => {
	const w = await glosuj(SERWER + '/vote', '192.0.2.77', 'dobry-vote');
	assert.equal(w.r.status, 403);
	assert.match(w.t, /data centres, VPNs/);
	assert.deepEqual(liczbyGlosow((await daj(SERWER + '/vote', '203.0.113.13')).t), [3, 3]);
});

test('z jednej sieci IPv6 /32 serwer dostaje najwyżej 50 głosów na dobę', async () => {
	const strona = await (await fetch(BAZA + '/?sort=players', { headers: { accept: 'text/html' } })).text();
	const slug = [...new Set([...strona.matchAll(/href="\/server\/([a-z0-9-]+)"/g)].map((m) => m[1]))][1];
	const wyniki = [];
	for (let i = 0; i < 51; i++) wyniki.push((await glosuj(`/server/${slug}/vote`, `2001:db8:${(0x100 + i).toString(16)}::1`, 'dobry-vote')).r.status);
	assert.deepEqual(wyniki.slice(0, 50), Array(50).fill(303));
	assert.equal(wyniki[50], 429);
	const w = await glosuj(`/server/${slug}/vote`, '2001:db8:fff::1', 'dobry-vote');
	assert.match(w.t, /many votes from your network/);
	// Inna sieć /32 głosuje normalnie.
	assert.equal((await glosuj(`/server/${slug}/vote`, '2001:db9:1::1', 'dobry-vote')).r.status, 303);
});

test('limit 20 serwerów na dobę z jednego adresu', async () => {
	const strona = await (await fetch(BAZA + '/?sort=players', { headers: { accept: 'text/html' } })).text();
	const slugi = [...new Set([...strona.matchAll(/href="\/server\/([a-z0-9-]+)"/g)].map((m) => m[1]))].slice(0, 21);
	assert.equal(slugi.length, 21);
	const wyniki = [];
	for (const s of slugi) wyniki.push((await glosuj(`/server/${s}/vote`, '203.0.113.20', 'dobry-vote')).r.status);
	assert.deepEqual(wyniki.slice(0, 20), Array(20).fill(303));
	assert.equal(wyniki[20], 429);
});

test('obce żądanie (bez Origin) jest odrzucane', async () => {
	const f = new URLSearchParams({ 'cf-turnstile-response': 'dobry-vote' });
	const w = await daj(SERWER + '/vote', '203.0.113.30', { method: 'POST', body: f, headers: { 'content-type': 'application/x-www-form-urlencoded' } });
	assert.equal(w.r.status, 403);
});

test('rejestracja wymaga regulaminu i Turnstile', async () => {
	const strona = await daj('/register', '203.0.113.40');
	assert.match(strona.t, /name="terms"/);
	assert.match(strona.t, /data-action="register"/);
	const f = (o: Record<string, string>) => new URLSearchParams({ email: 'glos-etap5@otservrank-test.net', password: 'haslo-etap5-test', password2: 'haslo-etap5-test', ...o });
	const wyslij = (o: Record<string, string>) =>
		daj('/register', '203.0.113.40', { method: 'POST', body: f(o), headers: { origin: ORIGIN, 'content-type': 'application/x-www-form-urlencoded' } });
	const bezRegulaminu = await wyslij({ 'cf-turnstile-response': 'dobry-register' });
	assert.equal(bezRegulaminu.r.status, 400);
	assert.match(bezRegulaminu.t, /accept the terms/);
	const zlyToken = await wyslij({ terms: '1', 'cf-turnstile-response': 'dobry-vote' });
	assert.equal(zlyToken.r.status, 400);
	assert.match(zlyToken.t, /check did not pass/);
	const ok = await wyslij({ terms: '1', 'cf-turnstile-response': 'dobry-register' });
	assert.equal(ok.r.status, 303);
	assert.equal(ok.cel, '/account');
});

test('regulamin i polityka prywatności', async () => {
	for (const [s, wzor] of [
		['/terms', /terms of service/],
		['/pl/terms', /Regulamin serwisu OTServRank/],
		['/privacy', /Privacy policy/],
		['/pl/privacy', /Polityka prywatności/]
	] as const) {
		const { r, t } = await daj(s, '203.0.113.50');
		assert.equal(r.status, 200, s);
		assert.match(t, wzor, s);
		assert.match(t, /contact@otservrank\.com/, s);
		assert.match(t, /class="firma/, s);
	}
	const glowna = await daj('/', '203.0.113.50');
	assert.match(glowna.t, /href="\/terms"/);
	assert.match(glowna.t, /href="\/privacy"/);
});
