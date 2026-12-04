import { zapytaj } from './db.ts';
import { grupaWersji } from '../wersje.ts';
import type { Serwer } from '../typy.ts';

// Migawka: wszystkie zweryfikowane serwery z bieżącym stanem, trzymane w pamięci procesu.
// Strony filtrują i sortują tę listę u siebie, więc baza dostaje jedno zapytanie na 30 sekund
// niezależnie od ruchu. Statystyki z pomiarów (dostępność, zmiana dobowa) odświeżają się co 10 minut.

const WAZNOSC_LISTY = 30_000;
const WAZNOSC_STATYSTYK = 10 * 60_000;
/** Serwer uznajemy za dostępny, gdy ostatnia udana odpowiedź jest świeższa niż 20 minut. */
const ONLINE_OKNO = 20 * 60_000;
/** Serwery nieodpowiadające dłużej niż 30 dni znikają z list (ich strona zostaje). */
export const UKRYJ_PO = 30 * 86_400_000;

export interface Migawka {
	o: number;
	serwery: Serwer[];
	poSlug: Map<string, Serwer>;
	/** Czas ostatniego sprawdzenia któregokolwiek serwera (praca sprawdzarki). */
	sprawdzono: number | null;
	onlineIle: number;
	graczyRazem: number;
}

interface WierszListy {
	id: string;
	slug: string;
	name: string;
	host: string;
	port: number;
	country: string | null;
	languages: string[];
	pvp: string | null;
	map: string | null;
	android: boolean;
	launch_at: Date | null;
	verified_at: Date | null;
	created_at: Date;
	online: number | null;
	unique_online: number | null;
	max_players: number | null;
	peak: number | null;
	uptime_sec: string | null;
	client_version: string | null;
	software: string | null;
	rates: unknown;
	last_ok_at: Date | null;
	last_check_at: Date | null;
	consecutive_failures: number | null;
}

// Uwaga: bez kolumn verification_token, verified_ip, banned_reason i description.
const SQL_LISTA = `
select s.id, s.slug, s.name, s.host, s.port, s.country, s.languages, s.pvp, s.map, s.android,
       s.launch_at, s.verified_at, s.created_at,
       st.online, st.unique_online, st.max_players, st.peak, st.uptime_sec, st.client_version,
       st.software, st.rates, st.last_ok_at, st.last_check_at, st.consecutive_failures
from servers s
left join server_state st on st.server_id = s.id
where s.status = 'verified'
order by s.id
limit 5000`;

const SQL_UPTIME = `
select server_id::text as id, avg(ok::int)::float8 as u
from samples
where ts > now() - interval '7 days'
group by server_id`;

const SQL_ZMIANA = `
select distinct on (server_id) server_id::text as id, coalesce(unique_online, online) as v
from samples
where ok and ts between now() - interval '24 hours 30 minutes' and now() - interval '23 hours 30 minutes'
order by server_id, ts desc`;

const SQL_GLOSY = `
select server_id::text as id, sum(votes)::int as v
from vote_counts
where day > (now() at time zone 'UTC')::date - 30
group by server_id`;

interface Statystyki {
	o: number;
	uptime: Map<number, number>;
	dobaTemu: Map<number, number>;
	glosy: Map<number, number>;
}

let migawka: Migawka | null = null;
let statystyki: Statystyki | null = null;
let wToku: Promise<Migawka> | null = null;
let statWToku: Promise<void> | null = null;
/** Czas ostatniej próby (także nieudanej), żeby przy kłopotach z bazą nie ponawiać bez przerwy. */
let statProba = 0;
let listaBlad = 0;
const PRZERWA_PO_BLEDZIE = 5_000;

/** Usuwa znaki sterujące i niewidoczne znaki kierunku pisma z tekstów od serwerów i właścicieli. */
function czysc(s: string): string {
	return s.replace(/[\p{Cc}\p{Cf}]/gu, '').trim();
}

function stawki(x: unknown): Record<string, number> {
	const w: Record<string, number> = {};
	if (x && typeof x === 'object' && !Array.isArray(x)) {
		for (const k of ['experience', 'skill', 'magic', 'loot', 'spawn']) {
			const v = (x as Record<string, unknown>)[k];
			if (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1_000_000) w[k] = v;
		}
	}
	return w;
}

async function odswiezStatystyki(): Promise<void> {
	const [u, z, g] = await Promise.all([
		zapytaj<{ id: string; u: number }>(SQL_UPTIME),
		zapytaj<{ id: string; v: number | null }>(SQL_ZMIANA),
		zapytaj<{ id: string; v: number }>(SQL_GLOSY)
	]);
	statystyki = {
		o: Date.now(),
		uptime: new Map(u.map((r) => [Number(r.id), r.u])),
		dobaTemu: new Map(z.filter((r) => r.v !== null).map((r) => [Number(r.id), r.v as number])),
		glosy: new Map(g.map((r) => [Number(r.id), r.v]))
	};
}

async function odswiez(): Promise<Migawka> {
	const teraz = Date.now();
	if ((!statystyki || teraz - statystyki.o > WAZNOSC_STATYSTYK) && teraz - statProba > (statystyki ? WAZNOSC_STATYSTYK : 60_000)) {
		statProba = teraz;
		statWToku ??= odswiezStatystyki()
			.catch((e) => console.error('migawka: statystyki nie odświeżone:', (e as Error).message))
			.finally(() => {
				statWToku = null;
			});
		// Pierwsze wczytanie czeka na statystyki, kolejne korzystają ze starych do czasu odświeżenia.
		if (!statystyki && statWToku) await statWToku;
	}
	const wiersze = await zapytaj<WierszListy>(SQL_LISTA);
	const st = statystyki;
	let ostatnie = 0;
	const serwery: Serwer[] = wiersze.map((r) => {
		const id = Number(r.id);
		const lastOkAt = r.last_ok_at ? r.last_ok_at.getTime() : null;
		const lastCheck = r.last_check_at ? r.last_check_at.getTime() : null;
		if (lastCheck !== null && lastCheck > ostatnie) ostatnie = lastCheck;
		const isOnline = lastOkAt !== null && (r.consecutive_failures ?? 0) === 0 && teraz - lastOkAt < ONLINE_OKNO;
		const players = isOnline ? (r.unique_online ?? r.online ?? 0) : 0;
		const rates = stawki(r.rates);
		const przed = st?.dobaTemu.get(id);
		return {
			id,
			slug: r.slug,
			name: czysc(r.name) || r.slug,
			host: r.host,
			port: r.port,
			country: r.country,
			languages: (r.languages ?? []).filter((j) => /^[a-z]{2,3}$/.test(j)).slice(0, 8),
			pvp: r.pvp,
			map: r.map,
			android: r.android,
			launchAt: r.launch_at ? r.launch_at.getTime() : null,
			verifiedAt: (r.verified_at ?? r.created_at).getTime(),
			online: r.online,
			unique: r.unique_online,
			players,
			bezUnikalnych: isOnline && r.unique_online === null,
			max: r.max_players,
			peak: r.peak,
			uptimeSec: r.uptime_sec === null ? null : Number(r.uptime_sec),
			version: r.client_version ? czysc(r.client_version).slice(0, 12) || null : null,
			versionGroup: grupaWersji(r.client_version),
			software: r.software ? czysc(r.software) || null : null,
			exp: rates.experience ?? null,
			rates,
			lastOkAt,
			isOnline,
			uptime7d: st?.uptime.get(id) ?? null,
			votes30d: st?.glosy.get(id) ?? 0,
			delta24h: isOnline && przed !== undefined ? players - przed : null,
			rank: null
		};
	});
	// Ranking ogólny: tylko serwery online, według graczy; przy remisie wyższy rekord, potem nazwa.
	const online = serwery.filter((s) => s.isOnline).sort(porownajGraczy);
	online.forEach((s, i) => (s.rank = i + 1));
	migawka = {
		o: teraz,
		serwery,
		poSlug: new Map(serwery.map((s) => [s.slug, s])),
		sprawdzono: ostatnie > 0 ? ostatnie : null,
		onlineIle: online.length,
		graczyRazem: online.reduce((a, s) => a + s.players, 0)
	};
	return migawka;
}

export function porownajGraczy(a: Serwer, b: Serwer): number {
	return b.players - a.players || (b.peak ?? 0) - (a.peak ?? 0) || a.name.localeCompare(b.name) || a.id - b.id;
}

/** Zwraca migawkę. Gdy jest przeterminowana, oddaje starą i odświeża w tle (jedno odświeżanie naraz). */
export async function dajMigawke(): Promise<Migawka> {
	const teraz = Date.now();
	if (migawka && teraz - migawka.o < WAZNOSC_LISTY) return migawka;
	// Po nieudanym odświeżeniu krótka przerwa: strony dostają starą listę albo błąd 503.
	if (!wToku && teraz - listaBlad < PRZERWA_PO_BLEDZIE) {
		if (migawka) return migawka;
		throw new Error('baza niedostępna');
	}
	if (!wToku) {
		wToku = odswiez();
		wToku
			.catch((e) => {
				listaBlad = Date.now();
				console.error('migawka: lista nie odświeżona:', (e as Error).message);
			})
			.finally(() => {
				wToku = null;
			});
	}
	return migawka ?? wToku;
}
