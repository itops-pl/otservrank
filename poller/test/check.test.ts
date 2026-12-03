import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkServer } from '../src/check.ts';
import type { TargetPolicy } from '../src/address.ts';

const POL: TargetPolicy = { selfIps: new Set(['57.129.190.63']), selfAllowedPorts: new Set([7171]) };
const DOC = Buffer.from('<?xml version="1.0"?><tsqp version="1.0"><players online="3" max="500"/></tsqp>');

const fetchSeq = (answers: Buffer[]) => {
  let calls = 0;
  const fetch = async () => answers[Math.min(calls++, answers.length - 1)];
  return { fetch, calls: () => calls };
};

test('pusta odpowiedź (limit statusu) jest ponawiana raz', async () => {
  const f = fetchSeq([Buffer.alloc(0), DOC]);
  const res = await checkServer('8.8.8.8', 7171, POL, { fetch: f.fetch, emptyRetryDelayMs: 1 });
  assert.equal(res.ok, true);
  assert.equal(res.info?.players.online, 3);
  assert.equal(f.calls(), 2);
});

test('dwie puste odpowiedzi = błąd empty, bez kolejnych prób', async () => {
  const f = fetchSeq([Buffer.alloc(0)]);
  const res = await checkServer('8.8.8.8', 7171, POL, { fetch: f.fetch, emptyRetryDelayMs: 1 });
  assert.equal(res.ok, false);
  assert.equal(res.error, 'empty');
  assert.equal(f.calls(), 2);
});

test('poprawna odpowiedź za pierwszym razem = jedno zapytanie', async () => {
  const f = fetchSeq([DOC]);
  const res = await checkServer('8.8.8.8', 7171, POL, { fetch: f.fetch, emptyRetryDelayMs: 1 });
  assert.equal(res.ok, true);
  assert.equal(f.calls(), 1);
});

test('ponowienie mieści się w limicie czasu sprawdzenia', async () => {
  const f = fetchSeq([Buffer.alloc(0), DOC]);
  const res = await checkServer('8.8.8.8', 7171, POL, { fetch: f.fetch, emptyRetryDelayMs: 50, deadlineMs: 20 });
  assert.equal(res.ok, false);
  assert.equal(res.error, 'deadline');
});
