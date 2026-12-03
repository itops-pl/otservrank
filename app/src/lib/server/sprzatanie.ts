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
}

export function uruchomSprzatanie(): void {
	if (uruchomione) return;
	uruchomione = true;
	setTimeout(sprzataj, 60_000).unref();
	setInterval(sprzataj, 3_600_000).unref();
}
