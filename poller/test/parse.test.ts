import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStatus, sanityFlags, cleanText, cleanUrl, ParseError } from '../src/parse.ts';
import { hasVerificationToken, newVerificationToken, isValidTokenFormat } from '../src/verify.ts';

// Prawdziwa odpowiedź Canary 3.6.1 (Runaria), e-mail zamieniony.
const CANARY = `<?xml version="1.0"?><tsqp version="1.0"><serverinfo uptime="561" ip="57.129.190.63" servername="Runaria" port="7171" location="Europe" url="https://runaria.pl" server="Canary" version="3.0" client="15.25"/><owner name="Runaria" email="x@example.com"/><players online="12" unique="10" max="500" peak="31"/><monsters total="82942"/><npcs total="1012"/><rates experience="1" skill="1" loot="2" magic="1" spawn="1"/><map name="otservbr" author="OpenTibiaBR" width="35143" height="34812"/><motd>Witaj na Runarii! otservrank-abcdefghjkmn</motd></tsqp>`;

const code = (fn: () => unknown) => {
  try {
    fn();
    return 'ok';
  } catch (e) {
    return (e as ParseError).code;
  }
};

test('odczyt odpowiedzi Canary', () => {
  const s = parseStatus(Buffer.from(CANARY));
  assert.equal(s.serverName, 'Runaria');
  assert.equal(s.client, '15.25');
  assert.equal(s.uptimeSec, 561);
  assert.deepEqual(s.players, { online: 12, unique: 10, max: 500, peak: 31 });
  assert.equal(s.rates.loot, 2);
  assert.equal(s.map.width, 35143);
  assert.equal(s.ownerName, 'Runaria');
  assert.ok(!('email' in s));
  assert.deepEqual(sanityFlags(s), []);
});

test('nagłówek przed XML jest tolerowany, śmieci nie', () => {
  assert.equal(parseStatus(Buffer.concat([Buffer.from([0x28, 0x02]), Buffer.from(CANARY)])).players.online, 12);
  assert.equal(code(() => parseStatus(Buffer.from('HTTP/1.1 400 Bad Request\r\n\r\n<html>'))), 'not_xml');
  assert.equal(code(() => parseStatus(Buffer.alloc(0))), 'empty');
  assert.equal(code(() => parseStatus(Buffer.from('<html><body>hi</body></html>'))), 'not_status');
});

test('DTD i encje zewnętrzne są odrzucane', () => {
  const xxe = `<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a SYSTEM "file:///etc/passwd">]><tsqp><players online="1"/><motd>&a;</motd></tsqp>`;
  assert.equal(code(() => parseStatus(Buffer.from(xxe))), 'forbidden_markup');
  const lol = `<?xml version="1.0"?><!DOCTYPE l [<!ENTITY l "lol"><!ENTITY l2 "&l;&l;&l;">]><tsqp><players online="1"/></tsqp>`;
  assert.equal(code(() => parseStatus(Buffer.from(lol))), 'forbidden_markup');
});

test('liczby spoza zakresu i brak graczy', () => {
  assert.equal(code(() => parseStatus(Buffer.from('<tsqp><players online="-5"/></tsqp>'))), 'bad_players');
  assert.equal(code(() => parseStatus(Buffer.from('<tsqp><players online="99999999999"/></tsqp>'))), 'bad_players');
  assert.equal(code(() => parseStatus(Buffer.from('<tsqp><serverinfo servername="x"/></tsqp>'))), 'no_players');
  const s = parseStatus(Buffer.from('<tsqp><players online="5" max="1e9" unique="abc"/></tsqp>'));
  assert.equal(s.players.max, null);
  assert.equal(s.players.unique, null);
});

test('teksty: encje, znaki sterujące, długość', () => {
  const long = 'A'.repeat(5000);
  const s = parseStatus(Buffer.from(`<tsqp><serverinfo servername="Zł&amp;y &lt;b&gt;&#x202E;\u0007serwer" url="${long}"/><players online="1"/><motd>${'ą'.repeat(5000)}</motd></tsqp>`));
  assert.equal(s.serverName, 'Zł&y <b> serwer');
  assert.equal(s.url, null); // atrybut dłuższy niż 2048 znaków nie jest w ogóle odczytany
  assert.equal(s.motd, null); // MOTD dłuższe niż 4096 znaków też
  const s2 = parseStatus(Buffer.from(`<tsqp><players online="1"/><motd>${'ą'.repeat(600)}</motd></tsqp>`));
  assert.equal(Array.from(s2.motd!).length, 512);
});

test('znaki niewidoczne i adres strony', () => {
  const evil = 'A⁦B​C﻿D\u0085E­F\u{e0041}GㅤH؜I⁠J️K';
  const s = parseStatus(Buffer.from(`<tsqp><serverinfo servername="${evil}"/><players online="1"/></tsqp>`));
  assert.equal(s.serverName, 'A B C D E F G H I J K');
  assert.equal(cleanText('é', 10), 'é'); // NFC
  assert.equal(cleanUrl('https://runaria.pl/x?y=1'), 'https://runaria.pl/x?y=1');
  assert.equal(cleanUrl('runaria.pl'), null);
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,x', 'https://u:p@evil.com/', 'ftp://x.com', 'https://a b.com']) {
    assert.equal(cleanUrl(bad), null, bad);
  }
});

test('złośliwe dokumenty nie zawieszają odczytu (ReDoS)', () => {
  const docs = [
    `<tsqp><players online="1"/><serverinfo ${'a="'.repeat(20000)}/></tsqp>`,
    `<tsqp><players online="1"/>${'<motd>'.repeat(9000)}</tsqp>`,
    `<tsqp><players online="1" ${'x'.repeat(60000)}/></tsqp>`,
    `<tsqp><players online="1"/>${'&#x'.repeat(20000)}</tsqp>`,
  ];
  for (const d of docs) {
    const t0 = performance.now();
    try {
      parseStatus(Buffer.from(d.slice(0, 64 * 1024)));
    } catch {
      // błąd jest w porządku, liczy się czas
    }
    assert.ok(performance.now() - t0 < 200, `za wolno: ${d.slice(0, 40)}`);
  }
});

test('za duża odpowiedź', () => {
  assert.equal(code(() => parseStatus(Buffer.alloc(70_000, 0x41))), 'too_large');
});

test('flagi wiarygodności', () => {
  const s = parseStatus(Buffer.from('<tsqp><serverinfo uptime="60"/><players online="900" unique="1000" max="500"/></tsqp>'));
  assert.deepEqual(sanityFlags(s).sort(), ['many_players_right_after_start', 'online_gt_max', 'unique_gt_online']);
});

test('kod weryfikacyjny', () => {
  const t = newVerificationToken();
  assert.ok(isValidTokenFormat(t), t);
  const s = parseStatus(Buffer.from(CANARY));
  assert.equal(hasVerificationToken(s, 'otservrank-abcdefghjkmn'), true);
  assert.equal(hasVerificationToken(s, t), false);
  assert.equal(hasVerificationToken(s, 'otservrank-'), false);
  assert.equal(hasVerificationToken(s, 'Runaria'), false);
  // kod w polach, które nie są pod kontrolą config.lua w ten sam sposób, nie liczy się
  const tok = 'otservrank-abcdefghjkmn';
  const other = parseStatus(Buffer.from(`<tsqp><serverinfo url="https://x.com/${tok}" location="${tok}"/><owner name="${tok}"/><players online="1"/><map name="${tok}"/></tsqp>`));
  assert.equal(hasVerificationToken(other, tok), false);
});
