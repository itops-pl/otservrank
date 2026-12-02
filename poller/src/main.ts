// Proces pollera: cykl co 30 s, łączenie pomiarów co godzinę, sygnał życia dla Dockera.
// Konfiguracja ze zmiennych środowiska (PGHOST, PGUSER, PGPASSWORD, PGDATABASE, SELF_IPS).

import { writeFileSync } from 'node:fs';
import pg from 'pg';
import { policyFromEnv } from './address.ts';
import { checkServer } from './check.ts';
import { IpGate, BASE_INTERVAL_MS } from './schedule.ts';
import { runCycle, runRollup, type Db } from './poller.ts';

const CYCLE_MS = 30_000;
const ROLLUP_MS = 60 * 60_000;
const HEARTBEAT = process.env.HEARTBEAT_FILE ?? '/tmp/heartbeat';

function log(event: string, data: Record<string, unknown> = {}): void {
  process.stdout.write(JSON.stringify({ t: new Date().toISOString(), event, ...data }) + '\n');
}

const policy = policyFromEnv(); // bez SELF_IPS proces nie wystartuje
const pool = new pg.Pool({
  max: 3,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30_000,
  application_name: 'otservrank-poller',
});
pool.on('error', (e) => log('pool_error', { error: e.message }));
const db: Db = { query: (sql, params) => pool.query(sql, params as unknown[]) as never };

const deps = {
  db,
  check: checkServer,
  policy,
  gate: new IpGate(BASE_INTERVAL_MS - 10_000),
  verifyGate: new IpGate(60_000),
  concurrency: Number(process.env.CONCURRENCY ?? 20),
  batch: Number(process.env.BATCH ?? 200),
  log,
};

let stopping = false;
let lastRollup = 0;
let timer: NodeJS.Timeout | undefined;

async function tick(): Promise<void> {
  const t0 = Date.now();
  try {
    const sum = await runCycle(deps);
    if (Date.now() - lastRollup > ROLLUP_MS) {
      const n = await runRollup(db);
      lastRollup = Date.now();
      if (n > 0) log('rollup', { rows: n });
    }
    writeFileSync(HEARTBEAT, String(Date.now()));
    if (sum.polled || sum.verifyTried || sum.gated) log('cycle', { ...sum, ms: Date.now() - t0 });
  } catch (e) {
    log('cycle_error', { error: String((e as Error).message ?? e).slice(0, 300) });
  }
  if (!stopping) timer = setTimeout(tick, Math.max(1000, CYCLE_MS - (Date.now() - t0)));
}

async function stop(sig: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  clearTimeout(timer);
  log('stop', { signal: sig });
  await pool.end().catch(() => {});
  process.exit(0);
}
process.on('SIGTERM', () => void stop('SIGTERM'));
process.on('SIGINT', () => void stop('SIGINT'));

log('start', { selfIps: [...policy.selfIps], concurrency: deps.concurrency, batch: deps.batch });
void tick();
