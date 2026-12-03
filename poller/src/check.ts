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

// Pusta odpowiedź (połączenie zamknięte bez danych) to często limit zapytań o status po stronie serwera:
// Canary/TFS odrzucają drugie zapytanie z tego samego adresu w ciągu statusTimeout (domyślnie 5 s).
// Przy zbiegu z innym odpytującym (np. monitoringiem za tym samym NAT) ponawiamy raz, po 6 s.
export const EMPTY_RETRY_DELAY_MS = 6000;
// 8 s na zwykłe sprawdzenie + 6 s przerwy przed ponowieniem po pustej odpowiedzi.
export const CHECK_DEADLINE_MS = 8000 + EMPTY_RETRY_DELAY_MS;

export interface CheckDeps {
  fetchOpts?: FetchOptions;
  resolver?: Resolver;
  fetch?: typeof fetchStatusRaw;
  deadlineMs?: number;
  preferIp?: string | null;
  // Wywoływane po rozwiązaniu adresu, przed połączeniem; false = pomiń (limit na adres IP).
  gate?: (ip: string) => boolean;
  emptyRetryDelayMs?: number;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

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
    let raw = await fetchFn(ip, port, deps.fetchOpts ?? DEFAULT_FETCH);
    if (raw.length === 0) {
      await sleep(deps.emptyRetryDelayMs ?? EMPTY_RETRY_DELAY_MS);
      raw = await fetchFn(ip, port, deps.fetchOpts ?? DEFAULT_FETCH);
    }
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
