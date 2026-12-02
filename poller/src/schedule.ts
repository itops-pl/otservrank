// Limity odpytywania: jeden adres IP najwyżej raz na okno, ograniczona
// równoległość, coraz rzadsze sprawdzanie serwerów offline.

export const BASE_INTERVAL_MS = 5 * 60_000;
export const MAX_BACKOFF_MS = 6 * 60 * 60_000;

// Pilnuje, żeby ten sam adres IP (np. kilka wpisów na jednym hoście)
// nie był odpytywany częściej niż raz na minIntervalMs.
export class IpGate {
  private last = new Map<string, number>();
  minIntervalMs: number;
  constructor(minIntervalMs: number = BASE_INTERVAL_MS) {
    this.minIntervalMs = minIntervalMs;
  }
  tryAcquire(ip: string, now: number = Date.now()): boolean {
    const t = this.last.get(ip);
    if (t !== undefined && now - t < this.minIntervalMs) return false;
    this.last.set(ip, now);
    return true;
  }
  prune(now: number = Date.now()): void {
    for (const [ip, t] of this.last) if (now - t >= this.minIntervalMs) this.last.delete(ip);
  }
  get size(): number {
    return this.last.size;
  }
}

// Odstęp do następnego zapytania po kolejnych nieudanych próbach:
// 5 min, 10, 20, 40, 80, 160, 320 min, dalej najwyżej 6 h.
export function nextDelayMs(consecutiveFailures: number): number {
  if (consecutiveFailures <= 0) return BASE_INTERVAL_MS;
  const exp = Math.min(consecutiveFailures, 10);
  return Math.min(BASE_INTERVAL_MS * 2 ** exp, MAX_BACKOFF_MS);
}

// Wykonuje zadania z limitem równoległości. Błędy zadań nie przerywają reszty.
export async function runLimited<T>(items: T[], concurrency: number, fn: (item: T) => Promise<void>): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(concurrency, items.length)) }, async () => {
    while (i < items.length) {
      const item = items[i++];
      try {
        await fn(item);
      } catch {
        // błąd pojedynczego serwera obsługuje fn; tu tylko nie przerywamy pętli
      }
    }
  });
  await Promise.all(workers);
}
