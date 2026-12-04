// Panel admina: przegląd wpisów i kont, blokady, link do ustawienia hasła.
import { zapytaj } from './db.ts';

export interface WpisAdmina {
	id: number;
	slug: string;
	name: string;
	host: string;
	port: number;
	status: string;
	wlasciciel: string | null;
	createdAt: number;
	powod: string | null;
}

interface WierszWpisu {
	id: string;
	slug: string;
	name: string;
	host: string;
	port: number;
	status: string;
	email: string | null;
	created_at: Date;
	banned_reason: string | null;
}

const naWpis = (r: WierszWpisu): WpisAdmina => ({
	id: Number(r.id),
	slug: r.slug,
	name: r.name,
	host: r.host,
	port: r.port,
	status: r.status,
	wlasciciel: r.email,
	createdAt: r.created_at.getTime(),
	powod: r.banned_reason
});

const POLA_WPISU = `s.id::text as id, s.slug, s.name, s.host, s.port, s.status::text as status, u.email, s.created_at, s.banned_reason`;

export async function wpisyAdmina(status: string | null): Promise<WpisAdmina[]> {
	const w = await zapytaj<WierszWpisu>(
		`select ${POLA_WPISU} from servers s left join users u on u.id = s.owner_id
		 where ($1::text is null or s.status::text = $1) order by s.created_at desc limit 200`,
		[status]
	);
	return w.map(naWpis);
}

export async function wpisAdmina(id: number): Promise<WpisAdmina | null> {
	const w = await zapytaj<WierszWpisu>(
		`select ${POLA_WPISU} from servers s left join users u on u.id = s.owner_id where s.id = $1`,
		[id]
	);
	return w[0] ? naWpis(w[0]) : null;
}

export async function licznikiWpisow(): Promise<Record<string, number>> {
	const w = await zapytaj<{ status: string; n: number }>(`select status::text as status, count(*)::int as n from servers group by status`);
	return Object.fromEntries(w.map((r) => [r.status, r.n]));
}

export interface KontoAdmina {
	id: number;
	email: string;
	admin: boolean;
	zablokowane: boolean;
	createdAt: number;
	lastLoginAt: number | null;
	wpisy: number;
}

export async function kontaAdmina(szukaj: string): Promise<KontoAdmina[]> {
	const w = await zapytaj<{
		id: string;
		email: string;
		is_admin: boolean;
		blocked: boolean;
		created_at: Date;
		last_login_at: Date | null;
		n: number;
	}>(
		`select u.id::text as id, u.email, u.is_admin, u.blocked, u.created_at, u.last_login_at,
		        (select count(*)::int from servers s where s.owner_id = u.id and s.status <> 'archived') as n
		 from users u where ($1 = '' or position($1 in u.email) > 0) order by u.created_at desc limit 200`,
		[szukaj]
	);
	return w.map((r) => ({
		id: Number(r.id),
		email: r.email,
		admin: r.is_admin,
		zablokowane: r.blocked,
		createdAt: r.created_at.getTime(),
		lastLoginAt: r.last_login_at ? r.last_login_at.getTime() : null,
		wpisy: r.n
	}));
}

export async function zablokujWpis(id: number, powod: string): Promise<boolean> {
	const w = await zapytaj<{ ok: boolean }>(`select admin_server_ban($1, $2) as ok`, [id, powod]);
	return Boolean(w[0]?.ok);
}

export async function odblokujWpis(id: number): Promise<boolean> {
	const w = await zapytaj<{ ok: boolean }>(`select admin_server_unban($1) as ok`, [id]);
	return Boolean(w[0]?.ok);
}

/** Blokada konta. Konta adminów nie da się zablokować z panelu (robi to tylko skrypt na serwerze). */
export async function ustawBlokadeKonta(id: number, zablokowane: boolean): Promise<boolean> {
	const w = await zapytaj<{ id: string }>(
		`update users set blocked = $2 where id = $1 and not is_admin returning id::text as id`,
		[id, zablokowane]
	);
	if (w[0] && zablokowane) {
		await zapytaj(`delete from sessions where user_id = $1`, [id]);
		// Niepotwierdzone wpisy i prośby o sprawdzenie zablokowanego konta znikają od razu.
		await zapytaj(`select admin_user_cleanup($1)`, [id]);
	}
	return Boolean(w[0]);
}

export async function kontoIstnieje(id: number): Promise<{ email: string; admin: boolean } | null> {
	const w = await zapytaj<{ email: string; is_admin: boolean }>(`select email, is_admin from users where id = $1`, [id]);
	return w[0] ? { email: w[0].email, admin: w[0].is_admin } : null;
}

export interface WpisDziennika {
	at: number;
	kind: string;
	email: string | null;
	serverId: number | null;
	detail: string | null;
}

export async function dziennik(): Promise<WpisDziennika[]> {
	const w = await zapytaj<{ at: Date; kind: string; email: string | null; server_id: string | null; detail: string | null }>(
		`select e.at, e.kind, u.email, e.server_id::text as server_id, e.detail
		 from events e left join users u on u.id = e.user_id order by e.id desc limit 60`
	);
	return w.map((r) => ({ at: r.at.getTime(), kind: r.kind, email: r.email, serverId: r.server_id ? Number(r.server_id) : null, detail: r.detail }));
}

export const RODZAJE_FLAG = ['ponad_max', 'unikalni_ponad', 'plaska', 'bez_rytmu', 'skok'] as const;
export type RodzajFlagi = (typeof RODZAJE_FLAG)[number];

export interface Flaga {
	serverId: number;
	name: string;
	slug: string;
	kind: RodzajFlagi;
	detail: string;
	firstSeen: number;
	lastSeen: number;
}

/** Podejrzane liczby graczy, jeszcze nieoznaczone przez admina jako sprawdzone (z ostatnich 2 dni). */
export async function flagiAdmina(): Promise<Flaga[]> {
	const w = await zapytaj<{ server_id: string; name: string; slug: string; kind: RodzajFlagi; detail: string; first_seen: Date; last_seen: Date }>(
		`select f.server_id::text, s.name, s.slug, f.kind, f.detail, f.first_seen, f.last_seen
		 from server_flags f join servers s on s.id = f.server_id
		 where f.checked_at is null and f.last_seen > now() - interval '2 days'
		 order by f.first_seen desc limit 100`
	);
	return w.map((r) => ({
		serverId: Number(r.server_id),
		name: r.name,
		slug: r.slug,
		kind: r.kind,
		detail: r.detail,
		firstSeen: r.first_seen.getTime(),
		lastSeen: r.last_seen.getTime()
	}));
}

export async function oznaczFlage(serverId: number, kind: string): Promise<boolean> {
	if (!(RODZAJE_FLAG as readonly string[]).includes(kind)) return false;
	const w = await zapytaj<{ ok: boolean }>(`select admin_flag_checked($1, $2) as ok`, [serverId, kind]);
	return w[0]?.ok === true;
}

export async function wyzerujGlosy(serverId: number): Promise<void> {
	await zapytaj(`select admin_votes_clear($1)`, [serverId]);
}
