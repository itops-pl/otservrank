// Jeden cykl odpytywania: zweryfikowane serwery, których termin minął, oraz prośby
// o weryfikację (na żądanie właściciela). Zapis stanu i pomiarów do bazy.
// Zależności wstrzykiwane (baza, funkcja sprawdzająca, czas), żeby dało się testować.

import type { CheckResult, CheckDeps } from './check.ts';
import type { TargetPolicy } from './address.ts';
import { hasVerificationToken } from './verify.ts';
import { IpGate, nextDelayMs, runLimited, BASE_INTERVAL_MS } from './schedule.ts';

export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export type CheckFn = (host: string, port: number, policy: TargetPolicy, deps?: CheckDeps) => Promise<CheckResult>;

export interface PollerDeps {
  db: Db;
  check: CheckFn;
  policy: TargetPolicy;
  // Cykliczne odpytywanie: jeden cel (IP:port) raz na ~5 min. Klucz z portem, bo na jednym
  // adresie hostingu może stać wiele zweryfikowanych serwerów.
  gate: IpGate;
  // Weryfikacja na żądanie (cel jeszcze niepotwierdzony): jeden adres IP raz na minutę
  // niezależnie od portu, żeby listy nie dało się użyć do skanowania portów.
  verifyGate: IpGate;
  concurrency: number;
  batch: number;
  log: (event: string, data?: Record<string, unknown>) => void;
}

export interface CycleSummary {
  polled: number;
  ok: number;
  failed: number;
  gated: number;
  verified: number;
  verifyTried: number;
  ipChanged: number;
}

export const VERIFY_MAX_ATTEMPTS = 5;

interface DueServer {
  id: string;
  host: string;
  port: number;
  verification_token: string | null;
  verified_ip: string | null;
  consecutive_failures: number;
}

interface VerifyRow {
  id: string;
  host: string;
  port: number;
  verification_token: string | null;
}

// Przycina do n znaków (punktów kodowych, jak length() w PostgreSQL).
function cut(s: string, n: number): string {
  return Array.from(s).slice(0, n).join('');
}

// Zapis stanu po sprawdzeniu (wspólny dla cyklu i weryfikacji).
async function saveResult(db: Db, serverId: string, res: CheckResult, prevFailures: number, sample: boolean): Promise<void> {
  if (res.ok && res.info) {
    const i = res.info;
    await db.query(
      `INSERT INTO server_state (server_id, last_ip, last_check_at, last_ok_at, next_check_at, consecutive_failures,
         last_error, online, unique_online, max_players, peak, uptime_sec, client_version, software, reported_name, rates, flags)
       VALUES ($1, $2, now(), now(), now() + make_interval(secs => $3), 0, NULL, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       ON CONFLICT (server_id) DO UPDATE SET last_ip = EXCLUDED.last_ip, last_check_at = now(), last_ok_at = now(),
         next_check_at = EXCLUDED.next_check_at, consecutive_failures = 0, last_error = NULL, online = EXCLUDED.online,
         unique_online = EXCLUDED.unique_online, max_players = EXCLUDED.max_players, peak = EXCLUDED.peak,
         uptime_sec = EXCLUDED.uptime_sec, client_version = EXCLUDED.client_version, software = EXCLUDED.software,
         reported_name = EXCLUDED.reported_name, rates = EXCLUDED.rates, flags = EXCLUDED.flags`,
      [
        serverId, res.ip, BASE_INTERVAL_MS / 1000, i.players.online, i.players.unique, i.players.max, i.players.peak,
        i.uptimeSec, i.client, cut([i.software, i.softwareVersion].filter(Boolean).join(' '), 64) || null,
        i.serverName, JSON.stringify(i.rates), res.flags.slice(0, 16),
      ],
    );
    if (sample) {
      await db.query(
        `INSERT INTO samples (server_id, ts, ok, online, unique_online) VALUES ($1, date_trunc('minute', now()), true, $2, $3)
         ON CONFLICT DO NOTHING`,
        [serverId, i.players.online, i.players.unique],
      );
    }
  } else {
    const failures = prevFailures + 1;
    await db.query(
      `INSERT INTO server_state (server_id, last_ip, last_check_at, next_check_at, consecutive_failures, last_error)
       VALUES ($1, $2, now(), now() + make_interval(secs => $3), $4, $5)
       ON CONFLICT (server_id) DO UPDATE SET last_ip = COALESCE(EXCLUDED.last_ip, server_state.last_ip),
         last_check_at = now(), next_check_at = EXCLUDED.next_check_at,
         consecutive_failures = EXCLUDED.consecutive_failures, last_error = EXCLUDED.last_error`,
      [serverId, res.ip, nextDelayMs(failures) / 1000, failures, (res.error ?? 'unknown').slice(0, 64)],
    );
    if (sample) {
      await db.query(
        `INSERT INTO samples (server_id, ts, ok) VALUES ($1, date_trunc('minute', now()), false) ON CONFLICT DO NOTHING`,
        [serverId],
      );
    }
  }
}

async function postpone(db: Db, serverId: string, seconds: number): Promise<void> {
  await db.query(
    `INSERT INTO server_state (server_id, next_check_at) VALUES ($1, now() + make_interval(secs => $2))
     ON CONFLICT (server_id) DO UPDATE SET next_check_at = EXCLUDED.next_check_at`,
    [serverId, seconds],
  );
}

export async function runCycle(d: PollerDeps): Promise<CycleSummary> {
  const sum: CycleSummary = { polled: 0, ok: 0, failed: 0, gated: 0, verified: 0, verifyTried: 0, ipChanged: 0 };
  d.gate.prune();
  d.verifyGate.prune();

  // 1. Zweryfikowane serwery z minionym terminem.
  const due = await d.db.query<DueServer>(
    `SELECT s.id::text AS id, s.host, s.port, s.verification_token, host(s.verified_ip) AS verified_ip,
            COALESCE(st.consecutive_failures, 0) AS consecutive_failures
     FROM servers s LEFT JOIN server_state st ON st.server_id = s.id
     WHERE s.status = 'verified' AND COALESCE(st.next_check_at, '-infinity') <= now()
     ORDER BY st.next_check_at NULLS FIRST
     LIMIT $1`,
    [d.batch],
  );

  await runLimited(due.rows, d.concurrency, async (srv) => {
    // Adres inny niż zweryfikowany (zmiana DNS) traktujemy jak niepotwierdzony cel:
    // limit na sam adres IP (jak przy weryfikacji) i najwyżej jedna próba, potem wpis
    // wraca do oczekujących. Bez tego zweryfikowane wpisy dałoby się przestawić w DNS
    // na cudzy adres i odpytywać nim dowolne porty.
    let moved = false;
    const res = await d.check(srv.host, srv.port, d.policy, {
      preferIp: srv.verified_ip,
      gate: (ip) => {
        if (srv.verified_ip && ip !== srv.verified_ip) {
          moved = true;
          return d.verifyGate.tryAcquire(ip);
        }
        return d.gate.tryAcquire(`${ip}:${srv.port}`);
      },
    });
    try {
      if (moved && res.ip) {
        sum.ipChanged++;
        if (res.ok && res.info && srv.verification_token && hasVerificationToken(res.info, srv.verification_token)) {
          sum.polled++;
          sum.ok++;
          const r = await d.db.query<{ r: string }>('SELECT poller_reverify($1, $2) AS r', [srv.id, res.ip]);
          if (r.rows[0]?.r === 'reverified') await saveResult(d.db, srv.id, res, 0, true);
          d.log('ip_changed', { server: srv.id, wynik: r.rows[0]?.r });
        } else {
          await d.db.query('SELECT poller_ip_changed($1, $2)', [srv.id, res.ip]);
          d.log('ip_changed', { server: srv.id, wynik: 'pending' });
        }
        return;
      }
      if (res.error === 'ip_gated') {
        sum.gated++;
        await postpone(d.db, srv.id, 60);
        return;
      }
      sum.polled++;
      await saveResult(d.db, srv.id, res, srv.consecutive_failures, true);
      if (res.ok) sum.ok++;
      else sum.failed++;
    } catch (e) {
      d.log('db_error', { server: srv.id, error: String((e as Error).message ?? e).slice(0, 200) });
    }
  });

  // 2. Prośby o weryfikację: przeterminowane usuwamy, resztę próbujemy (najwyżej raz na minutę).
  await d.db.query(
    `DELETE FROM verify_requests WHERE attempts >= $1 OR requested_at < now() - interval '1 hour'
       OR server_id NOT IN (SELECT id FROM servers WHERE status = 'pending')`,
    [VERIFY_MAX_ATTEMPTS],
  );
  const reqs = await d.db.query<VerifyRow>(
    `SELECT s.id::text AS id, s.host, s.port, s.verification_token
     FROM verify_requests vr JOIN servers s ON s.id = vr.server_id
     WHERE s.status = 'pending' AND vr.attempts < $1
       AND (vr.last_attempt_at IS NULL OR vr.last_attempt_at < now() - interval '60 seconds')
     ORDER BY vr.last_attempt_at NULLS FIRST, vr.requested_at LIMIT 20`,
    [VERIFY_MAX_ATTEMPTS],
  );
  await runLimited(reqs.rows, Math.min(d.concurrency, 5), async (r) => {
    const res = await d.check(r.host, r.port, d.policy, { gate: (ip) => d.verifyGate.tryAcquire(ip) });
    if (res.error === 'ip_gated') {
      // Bez zużycia próby, ale na koniec kolejki: wiele próśb na jeden adres nie zablokuje innych.
      await d.db.query('UPDATE verify_requests SET last_attempt_at = now() WHERE server_id = $1', [r.id]);
      return;
    }
    sum.verifyTried++;
    let error: string | null = res.error;
    if (res.ok && res.info && res.ip) {
      if (r.verification_token && hasVerificationToken(res.info, r.verification_token)) {
        try {
          const v = await d.db.query<{ ok: boolean }>('SELECT poller_mark_verified($1, $2) AS ok', [r.id, res.ip]);
          if (v.rows[0]?.ok) {
            sum.verified++;
            await d.db.query('DELETE FROM verify_requests WHERE server_id = $1', [r.id]);
            await saveResult(d.db, r.id, res, 0, true);
            d.log('verified', { server: r.id });
            return;
          }
          error = 'not_pending';
        } catch (e) {
          // np. ten sam IP i port ma już zweryfikowany wpis
          error = (e as { code?: string }).code === '23505' ? 'duplicate_ip_port' : 'db_error';
        }
      } else {
        error = 'token_missing';
      }
    }
    await d.db.query(
      `UPDATE verify_requests SET attempts = attempts + 1, last_attempt_at = now(), last_error = $2 WHERE server_id = $1`,
      [r.id, (error ?? 'unknown').slice(0, 64)],
    );
  });

  return sum;
}

// Łączy pomiary porcjami (funkcja w bazie robi jedną porcję), najwyżej maxRounds porcji naraz.
export async function runRollup(db: Db, maxRounds = 20): Promise<number> {
  let total = 0;
  for (let i = 0; i < maxRounds; i++) {
    const r = await db.query<{ n: number }>('SELECT rollup_samples() AS n');
    const n = Number(r.rows[0]?.n ?? 0);
    if (n === 0) break;
    total += n;
  }
  return total;
}
