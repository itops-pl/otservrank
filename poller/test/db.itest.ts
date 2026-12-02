// Test pollera z prawdziwą bazą (uruchamia skrypty/test-pollera-baza.sh w tymczasowych kontenerach).
// Przygotowanie danych jako superużytkownik, sam cykl jako otsr_poller, żeby sprawdzić też uprawnienia.

import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { runCycle, runRollup, type PollerDeps, type CheckFn } from '../src/poller.ts';
import type { CheckResult } from '../src/check.ts';
import type { StatusInfo } from '../src/parse.ts';
import { IpGate } from '../src/schedule.ts';

const admin = new pg.Pool({ connectionString: process.env.PG_ADMIN_URL, max: 2 });
const poller = new pg.Pool({ connectionString: process.env.PG_POLLER_URL, max: 3 });
const TOKEN = 'otservrank-abcdefghjkmn';

function info(over: Partial<StatusInfo> = {}): StatusInfo {
  return {
    serverName: 'Test', reportedIp: null, reportedPort: null, location: null, url: null,
    software: 'TFS', softwareVersion: '1.4', client: '8.60', uptimeSec: 3600, ownerName: null,
    players: { online: 50, unique: 40, max: 500, peak: 120 }, monsters: null, npcs: null,
    rates: { experience: 5, skill: 3, loot: 2, magic: 3, spawn: 1 },
    map: { name: null, author: null, width: null, height: null }, motd: null, ...over,
  };
}

const ok = (ip: string, i: StatusInfo = info()): CheckResult => ({ ok: true, ip, error: null, info: i, flags: [], ms: 5 });
const fail = (ip: string | null, error: string): CheckResult => ({ ok: false, ip, error, info: null, flags: [], ms: 5 });

// Udaje checkServer: wynik wg hosta, ale bramkę (gate) wywołuje jak prawdziwy.
function fakeCheck(results: Record<string, CheckResult>, calls: string[] = []): CheckFn {
  return async (host, _port, _policy, deps) => {
    calls.push(host);
    const r = results[host] ?? fail(null, 'dns_failed');
    if (r.ip && deps?.gate && !deps.gate(r.ip)) return fail(r.ip, 'ip_gated');
    return r;
  };
}

function deps(check: CheckFn, over: Partial<PollerDeps> = {}): PollerDeps {
  return {
    db: { query: (sql, params) => poller.query(sql, params as unknown[]) as never },
    check,
    policy: { selfIps: new Set(['57.129.190.63']), selfAllowedPorts: new Set([7171]) },
    gate: new IpGate(290_000),
    verifyGate: new IpGate(60_000),
    concurrency: 4,
    batch: 50,
    log: () => {},
    ...over,
  };
}

async function addServer(slug: string, host: string, opts: { status?: string; ip?: string; port?: number } = {}): Promise<string> {
  const r = await admin.query(
    `INSERT INTO servers (slug, host, port, name, status, verification_token, verified_ip, verified_at)
     VALUES ($1, $2, $3, $1, $4::server_status, $5, $6::inet, CASE WHEN $4 = 'verified' THEN now() END) RETURNING id::text`,
    [slug, host, opts.port ?? 7171, opts.status ?? 'verified', TOKEN, opts.ip ?? null],
  );
  return r.rows[0].id;
}

before(async () => {
  await admin.query('SELECT 1');
});
after(async () => {
  await admin.end();
  await poller.end();
});
beforeEach(async () => {
  await admin.query('TRUNCATE servers RESTART IDENTITY CASCADE');
});

test('udane sprawdzenie zapisuje stan i pomiar, kolejny termin za 5 min', async () => {
  const id = await addServer('alfa', 'alfa.example.org', { ip: '1.2.3.4' });
  const sum = await runCycle(deps(fakeCheck({ 'alfa.example.org': ok('1.2.3.4') })));
  assert.equal(sum.polled, 1);
  assert.equal(sum.ok, 1);
  const st = (await admin.query('SELECT * FROM server_state WHERE server_id = $1', [id])).rows[0];
  assert.equal(st.online, 50);
  assert.equal(st.unique_online, 40);
  assert.equal(st.software, 'TFS 1.4');
  assert.equal(st.rates.experience, 5);
  const delay = (await admin.query(`SELECT extract(epoch FROM next_check_at - now())::int AS s FROM server_state WHERE server_id = $1`, [id])).rows[0].s;
  assert.ok(delay > 280 && delay <= 300, `opóźnienie ${delay}`);
  const smp = await admin.query('SELECT ok, online FROM samples WHERE server_id = $1', [id]);
  assert.deepEqual(smp.rows, [{ ok: true, online: 50 }]);
  // drugi cykl od razu: termin jeszcze nie minął, nic nie odpytujemy
  const calls: string[] = [];
  await runCycle(deps(fakeCheck({}, calls)));
  assert.deepEqual(calls, []);
});

test('nieudane sprawdzenie zwiększa licznik i odsuwa termin', async () => {
  const id = await addServer('beta', 'beta.example.org', { ip: '1.2.3.5' });
  await admin.query(`INSERT INTO server_state (server_id, consecutive_failures, next_check_at) VALUES ($1, 2, now() - interval '1 s')`, [id]);
  const sum = await runCycle(deps(fakeCheck({ 'beta.example.org': fail('1.2.3.5', 'timeout') })));
  assert.equal(sum.failed, 1);
  const st = (await admin.query(`SELECT consecutive_failures, last_error, extract(epoch FROM next_check_at - now())::int AS s FROM server_state WHERE server_id = $1`, [id])).rows[0];
  assert.equal(st.consecutive_failures, 3);
  assert.equal(st.last_error, 'timeout');
  assert.ok(st.s > 2300 && st.s <= 2400, `opóźnienie ${st.s}`); // 5 min * 2^3 = 40 min
});

test('kilka serwerów na jednym IP i różnych portach: każdy odpytany', async () => {
  await addServer('g1', 'g1.example.org', { ip: '5.5.5.5', port: 7171 });
  await addServer('g2', 'g2.example.org', { ip: '5.5.5.5', port: 7271 });
  const sum = await runCycle(deps(fakeCheck({ 'g1.example.org': ok('5.5.5.5'), 'g2.example.org': ok('5.5.5.5') })));
  assert.equal(sum.ok, 2);
  assert.equal(sum.gated, 0);
});

test('zmiana IP bez tokenu: wpis wraca do oczekujących', async () => {
  const id = await addServer('gamma', 'gamma.example.org', { ip: '1.2.3.6' });
  const sum = await runCycle(deps(fakeCheck({ 'gamma.example.org': ok('9.9.9.9') })));
  assert.equal(sum.ipChanged, 1);
  const s = (await admin.query('SELECT status, host(verified_ip) AS ip FROM servers WHERE id = $1', [id])).rows[0];
  assert.deepEqual(s, { status: 'pending', ip: '1.2.3.6' });
});

test('zmiana IP z tokenem w MOTD: nowy adres przyjęty, wpis zostaje zweryfikowany', async () => {
  const id = await addServer('delta', 'delta.example.org', { ip: '1.2.3.7' });
  await runCycle(deps(fakeCheck({ 'delta.example.org': ok('9.9.9.8', info({ motd: `Witaj ${TOKEN}` })) })));
  const s = (await admin.query('SELECT status, host(verified_ip) AS ip FROM servers WHERE id = $1', [id])).rows[0];
  assert.deepEqual(s, { status: 'verified', ip: '9.9.9.8' });
});

test('zmiana IP i brak odpowiedzi: wpis od razu wraca do oczekujących (bez ponawiania)', async () => {
  const id = await addServer('mv1', 'mv1.example.org', { ip: '1.2.3.11' });
  const sum = await runCycle(deps(fakeCheck({ 'mv1.example.org': fail('8.8.4.4', 'refused') })));
  assert.equal(sum.ipChanged, 1);
  assert.equal((await admin.query('SELECT status FROM servers WHERE id = $1', [id])).rows[0].status, 'pending');
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM samples')).rows[0].n, 0);
});

test('zmiana IP wielu wpisów na jeden adres: najwyżej jedno połączenie, reszta bez łączenia', async () => {
  for (const [slug, port] of [['m1', 7171], ['m2', 7172], ['m3', 7173]] as const) {
    await addServer(slug, `${slug}.example.org`, { ip: '1.2.3.12', port });
  }
  const r = fail('8.8.4.5', 'refused');
  let connects = 0;
  const check: CheckFn = async (host, port, policy, dps) => {
    if (dps?.gate && !dps.gate('8.8.4.5')) return fail('8.8.4.5', 'ip_gated');
    connects++;
    return r;
  };
  const sum = await runCycle(deps(check));
  assert.equal(connects, 1);
  assert.equal(sum.ipChanged, 3);
  assert.equal((await admin.query(`SELECT count(*)::int AS n FROM servers WHERE status = 'pending'`)).rows[0].n, 3);
});

test('zmiana IP na adres zajęty przez inny zweryfikowany wpis: oczekujący', async () => {
  await addServer('eps1', 'eps1.example.org', { ip: '7.7.7.7' });
  const id = await addServer('eps2', 'eps2.example.org', { ip: '1.2.3.8' });
  await admin.query(`INSERT INTO server_state (server_id, next_check_at) SELECT id, now() + interval '1 h' FROM servers WHERE slug = 'eps1'`);
  await runCycle(deps(fakeCheck({ 'eps2.example.org': ok('7.7.7.7', info({ motd: TOKEN })) })));
  const s = (await admin.query('SELECT status FROM servers WHERE id = $1', [id])).rows[0];
  assert.equal(s.status, 'pending');
});

test('weryfikacja na żądanie: token obecny -> zweryfikowany, prośba usunięta', async () => {
  const id = await addServer('zeta', 'zeta.example.org', { status: 'pending' });
  await admin.query('INSERT INTO verify_requests (server_id) VALUES ($1)', [id]);
  const sum = await runCycle(deps(fakeCheck({ 'zeta.example.org': ok('2.2.2.2', info({ serverName: `Zeta ${TOKEN}` })) })));
  assert.equal(sum.verified, 1);
  const s = (await admin.query('SELECT status, host(verified_ip) AS ip FROM servers WHERE id = $1', [id])).rows[0];
  assert.deepEqual(s, { status: 'verified', ip: '2.2.2.2' });
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM verify_requests')).rows[0].n, 0);
  assert.equal((await admin.query('SELECT online FROM server_state WHERE server_id = $1', [id])).rows[0].online, 50);
});

test('weryfikacja bez tokenu: próba zapisana, następna dopiero po minucie', async () => {
  const id = await addServer('eta', 'eta.example.org', { status: 'pending' });
  await admin.query('INSERT INTO verify_requests (server_id) VALUES ($1)', [id]);
  const check = fakeCheck({ 'eta.example.org': ok('2.2.2.3') });
  await runCycle(deps(check));
  const vr = (await admin.query('SELECT attempts, last_error FROM verify_requests WHERE server_id = $1', [id])).rows[0];
  assert.deepEqual(vr, { attempts: 1, last_error: 'token_missing' });
  const calls: string[] = [];
  await runCycle(deps(fakeCheck({ 'eta.example.org': ok('2.2.2.3') }, calls)));
  assert.deepEqual(calls, []);
  assert.equal((await admin.query('SELECT status FROM servers WHERE id = $1', [id])).rows[0].status, 'pending');
});

test('weryfikacja: ten sam IP:port co zweryfikowany wpis -> odmowa', async () => {
  await addServer('th1', 'th1.example.org', { ip: '3.3.3.3' });
  await admin.query(`INSERT INTO server_state (server_id, next_check_at) SELECT id, now() + interval '1 h' FROM servers`);
  const id = await addServer('th2', 'th2.example.org', { status: 'pending' });
  await admin.query('INSERT INTO verify_requests (server_id) VALUES ($1)', [id]);
  await runCycle(deps(fakeCheck({ 'th2.example.org': ok('3.3.3.3', info({ motd: TOKEN })) })));
  const vr = (await admin.query('SELECT last_error FROM verify_requests WHERE server_id = $1', [id])).rows[0];
  assert.equal(vr.last_error, 'duplicate_ip_port');
  assert.equal((await admin.query('SELECT status FROM servers WHERE id = $1', [id])).rows[0].status, 'pending');
});

test('weryfikacja: jeden adres IP najwyżej raz na minutę, niezależnie od portu', async () => {
  for (const [slug, port] of [['p1', 7171], ['p2', 7172], ['p3', 7173]] as const) {
    const id = await addServer(slug, `${slug}.example.org`, { status: 'pending', port });
    await admin.query('INSERT INTO verify_requests (server_id) VALUES ($1)', [id]);
  }
  const all = { 'p1.example.org': ok('4.4.4.4'), 'p2.example.org': ok('4.4.4.4'), 'p3.example.org': ok('4.4.4.4') };
  const sum = await runCycle(deps(fakeCheck(all)));
  assert.equal(sum.verifyTried, 1);
  const tried = (await admin.query('SELECT count(*)::int AS n FROM verify_requests WHERE attempts > 0')).rows[0].n;
  assert.equal(tried, 1);
});

test('weryfikacja: prośby zablokowane limitem idą na koniec kolejki', async () => {
  for (const slug of ['q1', 'q2']) {
    const id = await addServer(slug, `${slug}.example.org`, { status: 'pending', port: slug === 'q1' ? 7171 : 7172 });
    await admin.query('INSERT INTO verify_requests (server_id) VALUES ($1)', [id]);
  }
  await runCycle(deps(fakeCheck({ 'q1.example.org': ok('4.4.4.5'), 'q2.example.org': ok('4.4.4.5') })));
  const rows = (await admin.query('SELECT attempts, last_attempt_at IS NOT NULL AS tried FROM verify_requests ORDER BY server_id')).rows;
  assert.deepEqual(rows.map((x) => x.tried), [true, true]);
  assert.equal(rows.reduce((a, x) => a + x.attempts, 0), 1);
});

test('stare i wyczerpane prośby są usuwane', async () => {
  const a = await addServer('old', 'old.example.org', { status: 'pending' });
  const b = await addServer('used', 'used.example.org', { status: 'pending' });
  await admin.query(`INSERT INTO verify_requests (server_id, requested_at) VALUES ($1, now() - interval '2 hours')`, [a]);
  await admin.query(`INSERT INTO verify_requests (server_id, attempts) VALUES ($1, 5)`, [b]);
  const calls: string[] = [];
  await runCycle(deps(fakeCheck({}, calls)));
  assert.deepEqual(calls, []);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM verify_requests')).rows[0].n, 0);
});

test('łączenie pomiarów: surowe starsze niż 7 dni -> godzinowe, godzinowe starsze niż 90 dni -> dzienne', async () => {
  const id = await addServer('roll', 'roll.example.org', { ip: '1.2.3.9' });
  await admin.query(
    `INSERT INTO samples (server_id, ts, ok, online, unique_online) VALUES
       ($1, date_trunc('hour', now() - interval '8 days'), true, 10, 8),
       ($1, date_trunc('hour', now() - interval '8 days') + interval '5 min', true, 30, 20),
       ($1, date_trunc('hour', now() - interval '8 days') + interval '10 min', false, NULL, NULL),
       ($1, now() - interval '1 day', true, 99, 90)`,
    [id],
  );
  await admin.query(
    `INSERT INTO samples_hourly (server_id, hour, online_avg, online_max, unique_avg, unique_max, uptime_ratio) VALUES
       ($1, '2020-01-01 10:00Z', 10, 20, 5, 10, 1), ($1, '2020-01-01 11:00Z', 30, 40, 15, 20, 0.5)`,
    [id],
  );
  const n = await runRollup({ query: (sql, params) => poller.query(sql, params as unknown[]) as never });
  assert.equal(n, 5);
  const h = (await admin.query(`SELECT online_avg, online_max, round(uptime_ratio::numeric, 2)::float AS up FROM samples_hourly WHERE hour > '2021-01-01'`)).rows;
  assert.deepEqual(h, [{ online_avg: 20, online_max: 30, up: 0.67 }]);
  const d = (await admin.query('SELECT day::text, online_avg, online_max, uptime_ratio FROM samples_daily')).rows;
  assert.deepEqual(d, [{ day: '2020-01-01', online_avg: 20, online_max: 40, uptime_ratio: 0.75 }]);
  assert.equal((await admin.query('SELECT count(*)::int AS n FROM samples')).rows[0].n, 1);
  // zaległość wielu dni łączona porcjami po 6 h, w kilku wywołaniach
  await admin.query(
    `INSERT INTO samples (server_id, ts, ok, online) SELECT $1, g, true, 1
     FROM generate_series(date_trunc('hour', now() - interval '10 days'), now() - interval '8 days', interval '5 min') g`,
    [id],
  );
  await runRollup({ query: (sql, params) => poller.query(sql, params as unknown[]) as never });
  assert.equal((await admin.query(`SELECT count(*)::int AS n FROM samples WHERE ts < now() - interval '7 days'`)).rows[0].n, 0);
});

test('poller nie może zmieniać danych właściciela ani czytać innych kolumn', async () => {
  await addServer('sec', 'sec.example.org', { ip: '1.2.3.10' });
  await assert.rejects(poller.query(`UPDATE servers SET status = 'verified'`), /permission denied/);
  await assert.rejects(poller.query('SELECT description FROM servers'), /permission denied/);
  await assert.rejects(poller.query('DELETE FROM samples'), /permission denied/);
  await assert.rejects(poller.query('INSERT INTO verify_requests (server_id) SELECT id FROM servers'), /permission denied/);
});
