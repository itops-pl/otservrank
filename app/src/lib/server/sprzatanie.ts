// Sprzątanie co godzinę: wygasłe sesje i linki, stare zdarzenia, wpisy niepotwierdzone przez 7 dni.
import { zapytaj } from './db.ts';

let uruchomione = false;

async function sprzataj(): Promise<void> {
	try {
		const w = await zapytaj<{ n: number }>(`select app_cleanup() as n`);
		if (w[0]?.n) console.log(`sprzątanie: usunięto wpisów serwerów: ${w[0].n}`);
	} catch (e) {
		console.error('sprzątanie nie powiodło się:', (e as Error).message);
	}
	// Przegląd liczb graczy z ostatniej doby (flagi dla admina).
	try {
		const f = await zapytaj<{ n: number }>(`select app_detect_fakes() as n`);
		if (f[0]?.n) console.log(`podejrzane liczby graczy: ${f[0].n} nowych flag do obejrzenia`);
	} catch (e) {
		console.error('przegląd liczb graczy nie powiódł się:', (e as Error).message);
	}
}

export function uruchomSprzatanie(): void {
	if (uruchomione) return;
	uruchomione = true;
	setTimeout(sprzataj, 60_000).unref();
	setInterval(sprzataj, 3_600_000).unref();
}
