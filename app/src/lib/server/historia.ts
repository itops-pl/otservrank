import { zapytaj } from './db.ts';
import { KROK, przedzialy } from '../wykres.ts';
import type { Punkt, Zakres } from '../typy.ts';

// Historia pomiarów jednego serwera do wykresu. Wyniki trzymane w pamięci przez minutę
// (rok: przez 10 minut), najwyżej 400 wpisów, więc odświeżanie strony nie mnoży zapytań.

interface Wiersz {
	t: number;
	v: number | null;
	u: number;
}

const V = 'coalesce(unique_online, online)';

const SQL: Record<Zakres, string> = {
	'24h': `
select (extract(epoch from ts) * 1000)::float8 as t,
       case when ok then ${V}::float8 end as v, ok::int::float8 as u
from samples where server_id = $1 and ts > now() - interval '24 hours' order by ts`,
	'7d': `
select (extract(epoch from date_trunc('hour', ts)) * 1000)::float8 as t,
       (avg(${V}) filter (where ok))::float8 as v, avg(ok::int)::float8 as u
from samples where server_id = $1 and ts > now() - interval '7 days' group by 1 order by 1`,
	'30d': `
select t, v, u from (
  select (extract(epoch from hour) * 1000)::float8 as t,
         coalesce(unique_avg, online_avg)::float8 as v, coalesce(uptime_ratio, 0)::float8 as u
  from samples_hourly where server_id = $1 and hour > now() - interval '30 days'
  union all
  select (extract(epoch from date_trunc('hour', ts)) * 1000)::float8,
         (avg(${V}) filter (where ok))::float8, avg(ok::int)::float8
  from samples where server_id = $1 and ts > now() - interval '30 days' group by 1
) x order by t`,
	'1y': `
select t, v, u from (
  select (extract(epoch from day::timestamp at time zone 'UTC') * 1000)::float8 as t,
         coalesce(unique_avg, online_avg)::float8 as v, coalesce(uptime_ratio, 0)::float8 as u
  from samples_daily where server_id = $1 and day > (now() - interval '365 days')::date
  union all
  select (extract(epoch from date_trunc('day', hour at time zone 'UTC') at time zone 'UTC') * 1000)::float8,
         avg(coalesce(unique_avg, online_avg))::float8, avg(coalesce(uptime_ratio, 0))::float8
  from samples_hourly where server_id = $1 group by 1
  union all
  select (extract(epoch from date_trunc('day', ts at time zone 'UTC') at time zone 'UTC') * 1000)::float8,
         (avg(${V}) filter (where ok))::float8, avg(ok::int)::float8
  from samples where server_id = $1 group by 1
) x order by t`
};

export interface Historia {
	punkty: Punkt[];
	srednia: number | null;
	min: number | null;
	max: number | null;
	/** Część udanych pomiarów w całym okresie; null, gdy nie ma pomiarów. */
	dostepnosc: number | null;
}

const pamiec = new Map<string, { o: number; h: Historia }>();
const MAKS_WPISOW = 400;

// Najwyżej dwa zapytania o historię naraz (pula ma cztery połączenia, dwa zostają dla listy),
// a o ten sam serwer i zakres pyta tylko jedno: reszta czeka na jego wynik.
const wToku = new Map<string, Promise<unknown>>();
let czynne = 0;
const kolejka: (() => void)[] = [];
const MAKS_CZEKAJACYCH = 50;

async function zLimitem<T>(klucz: string, praca: () => Promise<T>): Promise<T> {
	const jest = wToku.get(klucz);
	if (jest) return jest as Promise<T>;
	const p = (async () => {
		if (czynne >= 2) {
			if (kolejka.length >= MAKS_CZEKAJACYCH) throw new Error('za dużo zapytań o historię');
			await new Promise<void>((dalej) => kolejka.push(dalej));
		}
		czynne++;
		try {
			return await praca();
		} finally {
			czynne--;
			kolejka.shift()?.();
		}
	})();
	wToku.set(klucz, p);
	try {
		return await p;
	} finally {
		wToku.delete(klucz);
	}
}

export async function dajHistorie(id: number, zakres: Zakres): Promise<Historia> {
	const klucz = `${id}:${zakres}`;
	const waznosc = zakres === '1y' ? 600_000 : 60_000;
	const jest = pamiec.get(klucz);
	if (jest && Date.now() - jest.o < waznosc) return jest.h;

	const wiersze = await zLimitem(klucz, () => zapytaj<Wiersz>(SQL[zakres], [id]));
	let punkty: Punkt[] = wiersze.map((w) => ({ t: w.t, v: w.v, u: w.u }));
	// 30 dni i rok: scalenie źródeł (tabele godzinowe, dzienne i świeże pomiary) w równe przedziały.
	if (zakres === '30d' || zakres === '1y') punkty = przedzialy(punkty, KROK[zakres]);

	const wartosci = punkty.filter((p) => p.v !== null).map((p) => p.v as number);
	const h: Historia = {
		punkty,
		srednia: wartosci.length ? wartosci.reduce((a, b) => a + b, 0) / wartosci.length : null,
		min: wartosci.length ? Math.min(...wartosci) : null,
		max: wartosci.length ? Math.max(...wartosci) : null,
		dostepnosc: punkty.length ? punkty.reduce((a, p) => a + p.u, 0) / punkty.length : null
	};
	if (pamiec.size >= MAKS_WPISOW) {
		// Najstarszy wpis wypada (Map trzyma kolejność dodawania).
		const pierwszy = pamiec.keys().next().value;
		if (pierwszy !== undefined) pamiec.delete(pierwszy);
	}
	pamiec.delete(klucz);
	pamiec.set(klucz, { o: Date.now(), h });
	return h;
}

interface Opis {
	description: string | null;
	website: string | null;
	discord: string | null;
}

const opisy = new Map<number, { o: number; d: Opis }>();

/** Dane właściciela pokazywane tylko na stronie serwera (opis i linki). */
export async function dajOpis(id: number): Promise<Opis> {
	const jest = opisy.get(id);
	if (jest && Date.now() - jest.o < 60_000) return jest.d;
	const w = await zLimitem(`opis:${id}`, () =>
		zapytaj<Opis>(`select description, website, discord from servers where id = $1 and status = 'verified'`, [id])
	);
	const d = w[0] ?? { description: null, website: null, discord: null };
	if (opisy.size >= MAKS_WPISOW) {
		const pierwszy = opisy.keys().next().value;
		if (pierwszy !== undefined) opisy.delete(pierwszy);
	}
	opisy.delete(id);
	opisy.set(id, { o: Date.now(), d });
	return d;
}
