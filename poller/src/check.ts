// Jedno pełne sprawdzenie serwera: walidacja adresu -> zapytanie -> odczyt.
// Całość ma własny, twardy limit czasu (DNS + połączenie + odpowiedź).

import { resolveTarget, type TargetPolicy, type Resolver, systemResolver } from './address.ts';
import { fetchStatusRaw, DEFAULT_FETCH, type FetchOptions } from './status.ts';
import { parseStatus, sanityFlags, type StatusInfo } from './parse.ts';

export interface CheckResult {
  ok: boolean;
  ip: string | null;
  error: string | null;
  info: StatusInfo | null;
  flags: string[];
  ms: number;
}

export const CHECK_DEADLINE_MS = 8000;

export interface CheckDeps {
  fetchOpts?: FetchOptions;
  resolver?: Resolver;
  fetch?: typeof fetchStatusRaw;
  deadlineMs?: number;
  preferIp?: string | null;
  // Wywoływane po rozwiązaniu adresu, przed połączeniem; false = pomiń (limit na adres IP).
  gate?: (ip: string) => boolean;
}

function errorCode(e: unknown): string {
  return e && typeof e === 'object' && 'code' in e ? String((e as { code: unknown }).code) : 'unknown';
}

export async function checkServer(host: string, port: number, policy: TargetPolicy, deps: CheckDeps = {}): Promise<CheckResult> {
  const t0 = Date.now();
  const fetchFn = deps.fetch ?? fetchStatusRaw;
  let ip: string | null = null;
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('deadline'), { code: 'deadline' })), deps.deadlineMs ?? CHECK_DEADLINE_MS);
  });
  const work = (async () => {
    ip = await resolveTarget(host, port, policy, deps.resolver ?? systemResolver, deps.preferIp);
    if (deps.gate && !deps.gate(ip)) throw Object.assign(new Error('ip_gated'), { code: 'ip_gated' });
    const raw = await fetchFn(ip, port, deps.fetchOpts ?? DEFAULT_FETCH);
    return parseStatus(raw);
  })();
  work.catch(() => {}); // po przekroczeniu limitu wynik i tak ignorujemy
  try {
    const info = await Promise.race([work, deadline]);
    return { ok: true, ip, error: null, info, flags: sanityFlags(info), ms: Date.now() - t0 };
  } catch (e) {
    return { ok: false, ip, error: errorCode(e), info: null, flags: [], ms: Date.now() - t0 };
  } finally {
    clearTimeout(timer);
  }
}
