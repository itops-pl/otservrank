import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPublicIPv4, normalizeHost, resolveTarget, checkPort, policyFromEnv, TargetError, type TargetPolicy } from '../src/address.ts';
import { checkServer } from '../src/check.ts';

const POL: TargetPolicy = { selfIps: new Set(['57.129.190.63']), selfAllowedPorts: new Set([7171]) };

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'ok';
  } catch (e) {
    return (e as TargetError).code;
  }
};

test('adresy prywatne i specjalne są odrzucane', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.17.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254',
    '100.64.0.1', '0.0.0.0', '224.0.0.1', '255.255.255.255', '198.18.0.1', '192.0.2.5']) {
    assert.equal(isPublicIPv4(ip), false, ip);
  }
  for (const ip of ['57.129.190.63', '8.8.8.8', '172.32.0.1', '100.128.0.1', '1.1.1.1']) {
    assert.equal(isPublicIPv4(ip), true, ip);
  }
  assert.equal(isPublicIPv4('::1'), false);
  assert.equal(isPublicIPv4('not-an-ip'), false);
});

test('normalizacja nazwy hosta', () => {
  assert.equal(normalizeHost(' Play.Runaria.PL. '), 'play.runaria.pl');
  assert.equal(normalizeHost('57.129.190.63'), '57.129.190.63');
  for (const bad of ['localhost', 'foo.localhost', 'x.local', 'db.internal', 'a', '', '127.1', '0x7f.1',
    '[::1]', '::1', 'host:7171', 'a..b', '-a.com', 'ex ample.com', 'żółw.pl', 'a.'.repeat(130) + 'com']) {
    assert.throws(() => normalizeHost(bad), TargetError, bad);
  }
});

test('porty', () => {
  assert.doesNotThrow(() => checkPort(7171, '8.8.8.8', POL));
  assert.doesNotThrow(() => checkPort(7172, '8.8.8.8', POL));
  assert.throws(() => checkPort(22, '8.8.8.8', POL));
  assert.throws(() => checkPort(3306, '8.8.8.8', POL));
  assert.throws(() => checkPort(70000, '8.8.8.8', POL));
  assert.throws(() => checkPort(7171.5, '8.8.8.8', POL));
  assert.doesNotThrow(() => checkPort(7171, '57.129.190.63', POL));
  assert.throws(() => checkPort(7172, '57.129.190.63', POL), /denied_self_port/);
});

test('polityka bez adresów hosta blokuje start', async () => {
  assert.throws(() => policyFromEnv({}), /SELF_IPS/);
  assert.throws(() => policyFromEnv({ SELF_IPS: ' , ' }), /SELF_IPS/);
  assert.throws(() => policyFromEnv({ SELF_IPS: 'abc' }), /SELF_IPS/);
  assert.deepEqual([...policyFromEnv({ SELF_IPS: '57.129.190.63, 1.2.3.4' }).selfIps], ['57.129.190.63', '1.2.3.4']);
  const empty: TargetPolicy = { selfIps: new Set(), selfAllowedPorts: new Set([7171]) };
  assert.equal(await code(resolveTarget('8.8.8.8', 7171, empty)), 'policy_unset');
});

test('rozwiązywanie: każdy adres musi być publiczny', async () => {
  const r = (list: string[]) => async () => list;
  assert.equal(await resolveTarget('ok.example.com', 7171, POL, r(['8.8.8.8'])), '8.8.8.8');
  assert.equal(await code(resolveTarget('mix.example.com', 7171, POL, r(['8.8.8.8', '127.0.0.1']))), 'private_address');
  assert.equal(await code(resolveTarget('meta.example.com', 7171, POL, r(['169.254.169.254']))), 'private_address');
  assert.equal(await code(resolveTarget('empty.example.com', 7171, POL, r([]))), 'dns_empty');
  assert.equal(await code(resolveTarget('err.example.com', 7171, POL, async () => { throw new Error('x'); })), 'dns_failed');
  assert.equal(await code(resolveTarget('10.0.0.1', 7171, POL)), 'private_address');
  assert.equal(await code(resolveTarget('8.8.8.8', 22, POL)), 'bad_port');
  assert.equal(await code(resolveTarget('self.example.com', 7172, POL, r(['57.129.190.63']))), 'denied_self_port');
});

test('checkServer: zablokowany adres nigdy nie dociera do połączenia', async () => {
  let called = 0;
  const fetch = async () => {
    called++;
    return Buffer.from('<tsqp><players online="1"/></tsqp>');
  };
  for (const [addr, port] of [['127.0.0.1', 7171], ['169.254.169.254', 7171], ['57.129.190.63', 7172]] as const) {
    const res = await checkServer('evil.example.com', port, POL, { resolver: async () => [addr], fetch });
    assert.equal(res.ok, false);
  }
  assert.equal(called, 0);
  const good = await checkServer('good.example.com', 7171, POL, { resolver: async () => ['8.8.8.8'], fetch });
  assert.equal(good.ok, true);
  assert.equal(called, 1);
});

test('checkServer: zawieszony DNS kończy się limitem całości', async () => {
  const t0 = Date.now();
  const res = await checkServer('hang.example.com', 7171, POL, { resolver: () => new Promise(() => {}), deadlineMs: 300 });
  assert.equal(res.error, 'deadline');
  assert.ok(Date.now() - t0 < 1000);
});

test('resolveTarget: przy kilku adresach trzyma się zweryfikowanego, inaczej pierwszy', async () => {
  const rr = async () => ['8.8.8.8', '9.9.9.9'];
  assert.equal(await resolveTarget('rr.example.com', 7171, POL, rr, '9.9.9.9'), '9.9.9.9');
  assert.equal(await resolveTarget('rr.example.com', 7171, POL, rr, '1.1.1.1'), '8.8.8.8');
  assert.equal(await resolveTarget('rr.example.com', 7171, POL, rr, null), '8.8.8.8');
});

test('checkServer: bramka po rozwiązaniu adresu, przed połączeniem', async () => {
  let called = 0;
  const fetch = async () => { called++; return Buffer.from('<tsqp><serverinfo servername="x"/><players online="1"/></tsqp>'); };
  const seen: string[] = [];
  const res = await checkServer('g.example.com', 7171, POL, {
    resolver: async () => ['8.8.8.8'], fetch, gate: (ip) => { seen.push(ip); return false; },
  });
  assert.equal(res.error, 'ip_gated');
  assert.equal(res.ip, '8.8.8.8');
  assert.deepEqual(seen, ['8.8.8.8']);
  assert.equal(called, 0);
});
