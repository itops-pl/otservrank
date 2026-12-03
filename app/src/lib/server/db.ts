import pg from 'pg';

// Połączenie z bazą jako rola otsr_app (tylko odczyt tego, co potrzebne stronie).
// Parametry z otoczenia: PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD (plik /etc/otservrank/app.env).
let pula: pg.Pool | null = null;

function daj(): pg.Pool {
	if (!pula) {
		pula = new pg.Pool({
			max: 4,
			idleTimeoutMillis: 30_000,
			connectionTimeoutMillis: 3_000,
			// Zawieszone połączenie nie może zablokować odświeżania na zawsze.
			query_timeout: 8_000,
			keepAlive: true,
			application_name: 'otservrank-app'
		});
		// Błąd bezczynnego połączenia nie może zatrzymać procesu.
		pula.on('error', (e) => console.error('baza: błąd połączenia w puli:', e.message));
	}
	return pula;
}

/** Zapytanie z parametrami. Tekst zapytania jest zawsze stały, wartości idą osobno. */
export async function zapytaj<T extends pg.QueryResultRow>(sql: string, parametry: unknown[] = []): Promise<T[]> {
	const w = await daj().query<T>(sql, parametry);
	return w.rows;
}
