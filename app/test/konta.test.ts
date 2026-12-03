// Testy logiki kont i formularza wpisu (bez bazy i bez sieci).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizujHost, portDozwolony } from '../src/lib/server/adres.ts';
import { czystaLinia, czystyOpis, polaZFormularza, slugZNazwy, sprawdzAdres, sprawdzWpis } from '../src/lib/server/formularz.ts';
import { hasloPasuje, skrotHasla } from '../src/lib/server/haslo.ts';
import { normalizujEmail, sprawdzHaslo } from '../src/lib/server/konta.ts';
import { Licznik } from '../src/lib/server/limity.ts';
import { nowyKod } from '../src/lib/server/wpisy.ts';
import { ipDoBazy, kluczIp } from '../src/lib/server/zdarzenia.ts';

test('hasło: skrót i sprawdzenie', async () => {
	const s = await skrotHasla('poprawne-haslo-123');
	assert.match(s, /^s1\$15\$8\$3\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{43}$/);
	assert.equal(await hasloPasuje('poprawne-haslo-123', s), true);
	assert.equal(await hasloPasuje('poprawne-haslo-124', s), false);
	assert.notEqual(await skrotHasla('poprawne-haslo-123'), s, 'każdy skrót ma własną sól');
	for (const zly of ['', 'x', 's1$15$8$3$abc', 's1$30$8$3$AAAAAAAAAAAAAAAAAAAAAA$' + 'A'.repeat(43), 's2$15$8$3$AAAAAAAAAAAAAAAAAAAAAA$' + 'A'.repeat(43)]) {
		assert.equal(await hasloPasuje('cokolwiek', zly), false, zly);
	}
});

test('adres e-mail i zasady hasła', () => {
	assert.equal(normalizujEmail('  Jan.Kowalski@Example.ORG '), 'jan.kowalski@example.org');
	for (const zly of ['', 'a@b', 'bez-malpy.pl', 'a b@c.pl', 'a@b..pl', 'a@-b.pl', '<x>@y.pl', 'a@b\n.pl', 'x'.repeat(250) + '@b.pl', null, 5]) {
		assert.equal(normalizujEmail(zly), null, String(zly));
	}
	assert.equal(sprawdzHaslo('krotkie', 'a@b.pl'), 'hasloKrotkie');
	assert.equal(sprawdzHaslo('x'.repeat(129), 'a@b.pl'), 'hasloDlugie');
	assert.equal(sprawdzHaslo('jan.kowalski@example.org', 'jan.kowalski@example.org'), 'hasloEmail');
	assert.equal(sprawdzHaslo('Jan.Kowalski', 'jan.kowalski@example.org'), 'hasloEmail');
	assert.equal(sprawdzHaslo(undefined, 'a@b.pl'), 'hasloKrotkie');
	assert.equal(sprawdzHaslo('wystarczajaco-dlugie', 'a@b.pl'), null);
});

test('adres serwera: tylko publiczne hosty i bezpieczne porty', () => {
	assert.equal(normalizujHost(' Play.MojSerwer.PL. '), 'play.mojserwer.pl');
	assert.equal(normalizujHost('57.129.190.63'), '57.129.190.63');
	for (const zly of ['', 'localhost', 'serwer', '10.0.0.1', '127.0.0.1', '192.168.1.5', '172.30.12.2', '169.254.169.254', '0.0.0.0',
		'::1', '[::1]', 'a.pl:7171', 'http://a.pl', 'a.pl/x', 'user@a.pl', 'a..pl', '-a.pl', 'a_b.pl', 'a.local', 'x.internal', 'a.example',
		'127.1', '0x7f.1', 'ż.pl', 'a b.pl', 'x'.repeat(260) + '.pl']) {
		assert.equal(normalizujHost(zly), null, zly);
	}
	for (const p of [7171, 7172, 1024, 65535]) assert.equal(portDozwolony(p), true, String(p));
	for (const p of [0, 22, 80, 443, 1023, 3306, 5432, 6379, 8080, 65536, 7171.5, NaN]) assert.equal(portDozwolony(p), false, String(p));
});

test('nazwa, adres strony serwera i opis', () => {
	assert.equal(slugZNazwy('Żółta Łódź OT!!'), 'zolta-lodz-ot');
	assert.equal(slugZNazwy('  --  '), 'server');
	assert.equal(slugZNazwy('日本'), 'server');
	assert.match(slugZNazwy('a'.repeat(80) + ' b'), /^a{48}$/);
	for (const n of ['Runaria', 'a-b', 'x'.repeat(48) + '-y', 'Ala  ma\tkota', '<script>']) {
		assert.match(slugZNazwy(n), /^[a-z0-9](-?[a-z0-9])*$/, n);
	}
	assert.equal(czystaLinia('  Ala\u202e ma\n kota\u0000 '), 'Ala ma kota');
	assert.equal(czystyOpis('a\r\nb\n\n\n\nc\u0007\u200f  \n'), 'a\nb\n\nc');
});

function formularz(pola: Record<string, string | string[]>): FormData {
	const f = new FormData();
	for (const [k, w] of Object.entries(pola)) for (const x of Array.isArray(w) ? w : [w]) f.append(k, x);
	return f;
}

test('formularz wpisu: poprawne dane', () => {
	const p = polaZFormularza(formularz({
		name: '  Mój   Serwer ', host: 'Play.MojSerwer.pl', port: '7171', website: 'https://mojserwer.pl/start', discord: 'https://discord.gg/abc123',
		country: 'PL', languages: ['pl', 'en', 'xx'], pvp: 'pvp', map: 'real', android: 'on', launch: '2027-01-15T18:00', description: 'Opis\r\nserwera'
	}));
	const a = sprawdzAdres(p);
	assert.deepEqual(a, { host: 'play.mojserwer.pl', port: 7171, bledy: [] });
	const w = sprawdzWpis(p, Date.UTC(2026, 11, 3));
	assert.deepEqual(w.bledy, []);
	assert.deepEqual(w.dane, {
		name: 'Mój Serwer', website: 'https://mojserwer.pl/start', discord: 'https://discord.gg/abc123', country: 'PL', languages: ['en', 'pl'],
		pvp: 'pvp', map: 'real', android: true, launchAt: '2027-01-15T18:00:00.000Z', description: 'Opis\nserwera'
	});
});

test('formularz wpisu: złe dane wracają jako błędy pól', () => {
	const p = polaZFormularza(formularz({
		name: 'x', host: '10.1.2.3', port: '22', website: 'javascript:alert(1)', discord: 'https://discord.gg.zly.example/abc', country: 'XX',
		pvp: 'drop table', map: '<b>', launch: '2027-02-31T10:00', description: 'y'.repeat(4001)
	}));
	assert.deepEqual(sprawdzAdres(p).bledy, ['host', 'port']);
	const w = sprawdzWpis(p, Date.UTC(2026, 11, 3));
	assert.deepEqual(w.bledy, ['nazwa', 'strona', 'discord', 'kraj', 'start', 'opis']);
	assert.equal(w.dane.pvp, null);
	assert.equal(w.dane.map, null);
	for (const www of ['http://a.pl', 'https://a.pl/"onmouseover="x', 'https://a.pl/<b>', 'https://a.pl/ x', 'https://uzytkownik:haslo@a.pl', '//a.pl', 'https://' + 'a'.repeat(200) + '.pl']) {
		assert.deepEqual(sprawdzWpis({ ...p, name: 'Dobra nazwa', website: www, discord: '', country: '', launch: '', description: '' }).bledy, ['strona'], www);
	}
	for (const www of ['https://a.pl/x\u0000y', 'https://a.pl/\u202eabc', 'https://a.pl/\u200bx', 'https://a.pl/zażółć']) {
		assert.deepEqual(sprawdzWpis({ ...p, name: 'Dobra nazwa', website: www, discord: '', country: '', launch: '', description: '' }).bledy, ['strona'], JSON.stringify(www));
	}
	const samaNazwa = (name: string) => sprawdzWpis({ ...p, name, website: '', discord: '', country: '', launch: '', description: '' });
	for (const nazwa of ['--', '!!!', '  ', '\u3164\u3164\u3164', '\u2800\u2800', 'a' + '\u0301'.repeat(12)]) {
		assert.deepEqual(samaNazwa(nazwa).bledy, ['nazwa'], JSON.stringify(nazwa));
	}
	assert.equal(samaNazwa('Ｆｕｌｌ　Ｗｉｄｔｈ').dane.name, 'Full Width', 'jedna postać zapisu nazwy');
	assert.deepEqual(samaNazwa('Żółw OT 2').bledy, []);
	for (const start of ['1999-01-01T00:00', '2031-01-01T00:00', '2027-13-01T00:00', 'jutro', '2027-01-15 18:00']) {
		assert.deepEqual(sprawdzWpis({ ...p, name: 'Dobra nazwa', website: '', discord: '', country: '', launch: start, description: '' }, Date.UTC(2026, 11, 3)).bledy, ['start'], start);
	}
});

test('kod weryfikacyjny ma format wymagany przez bazę i poller', () => {
	const kody = new Set<string>();
	for (let i = 0; i < 200; i++) {
		const k = nowyKod();
		assert.match(k, /^otservrank-[abcdefghjkmnpqrstuvwxyz23456789]{12}$/);
		kody.add(k);
	}
	assert.equal(kody.size, 200);
});

test('licznik prób i klucz adresu IP', () => {
	const l = new Licznik(1000, 3);
	l.dodaj('a', 0);
	l.dodaj('a', 500);
	assert.equal(l.ile('a', 900), 2);
	assert.equal(l.ile('a', 1100), 1);
	assert.equal(l.ile('a', 1600), 0);
	for (const k of ['a', 'b', 'c', 'd']) l.dodaj(k, 2000);
	assert.equal(l.ile('a', 2001), 0, 'najstarszy klucz wypada po przekroczeniu limitu kluczy');
	assert.equal(l.ile('d', 2001), 1);
	l.wyczysc('d');
	assert.equal(l.ile('d', 2001), 0);

	// Licznik musi umieć doliczyć do limitu, którego pilnuje (pamięta więcej zdarzeń niż limit).
	const duzy = new Licznik(60_000, 4, 301);
	for (let i = 0; i < 320; i++) duzy.dodaj('x', 1000 + i);
	assert.ok(duzy.ile('x', 2000) >= 300);

	assert.equal(kluczIp('203.0.113.7'), '203.0.113.7');
	assert.equal(kluczIp('::ffff:203.0.113.7'), '203.0.113.7');
	assert.equal(kluczIp('2001:db8:1:2:aaaa:bbbb:cccc:dddd'), '2001:db8:1:2::/64');
	assert.equal(kluczIp('2001:0db8:0001:0002::1'), '2001:db8:1:2::/64');
	assert.equal(kluczIp('2001:db8::1'), '2001:db8:0:0::/64');
	assert.equal(kluczIp('bzdura'), 'brak');
	assert.equal(kluczIp(null), 'brak');
	assert.equal(ipDoBazy('203.0.113.7'), '203.0.113.7');
	assert.equal(ipDoBazy("1.1.1.1'; drop table users"), null);
});
