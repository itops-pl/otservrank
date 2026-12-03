// Wpisy serwerów w panelu właściciela: lista, dodawanie, zmiana danych, prośba o sprawdzenie kodu, usuwanie.
// Każde zapytanie ma w warunku identyfikator konta, więc nikt nie dotknie cudzego wpisu.
import { randomInt } from 'node:crypto';
import type { DaneWpisu } from '#lib/wpis.ts';
import { wTransakcji, zapytaj } from './db.ts';
import { slugZNazwy } from './formularz.ts';
import { ileOdKonta, ipDoBazy, zapisz } from './zdarzenia.ts';

export const LIMIT_OCZEKUJACYCH = 5;
export const LIMIT_WPISOW = 20;
const LIMIT_DODAN_NA_DOBE = 10;
const LIMIT_OCZEKUJACYCH_RAZEM = 3000;
const LIMIT_ZAPISOW_W_DZIENNIKU_NA_GODZINE = 20;
/** Klucz blokady w bazie: dodawanie wpisów idzie pojedynczo, więc limity nie przepuszczą równoczesnych zgłoszeń. */
const BLOKADA_DODAWANIA = 4_005_001;
export const LIMIT_SPRAWDZEN_NA_GODZINE = 20;
export const MAKS_PROB = 5;

const ALFABET = 'abcdefghjkmnpqrstuvwxyz23456789'; // jak w pollerze: bez znaków, które łatwo pomylić

export function nowyKod(): string {
	let s = 'otservrank-';
	for (let i = 0; i < 12; i++) s += ALFABET[randomInt(ALFABET.length)];
	return s;
}

export interface WpisKonta {
	id: number;
	slug: string;
	name: string;
	host: string;
	port: number;
	status: 'pending' | 'verified' | 'banned';
	bylZweryfikowany: boolean;
	createdAt: number;
	online: number | null;
	unique: number | null;
	lastOkAt: number | null;
}

interface WierszWpisu {
	id: string;
	slug: string;
	name: string;
	host: string;
	port: number;
	status: 'pending' | 'verified' | 'banned';
	verified_at: Date | null;
	created_at: Date;
	online: number | null;
	unique_online: number | null;
	last_ok_at: Date | null;
}

export async function wpisyKonta(userId: number): Promise<WpisKonta[]> {
	const w = await zapytaj<WierszWpisu>(
		`select s.id::text as id, s.slug, s.name, s.host, s.port, s.status, s.verified_at, s.created_at,
		        st.online, st.unique_online, st.last_ok_at
		 from servers s left join server_state st on st.server_id = s.id
		 where s.owner_id = $1 and s.status in ('pending', 'verified', 'banned')
		 order by s.created_at desc limit 50`,
		[userId]
	);
	return w.map((r) => ({
		id: Number(r.id),
		slug: r.slug,
		name: r.name,
		host: r.host,
		port: r.port,
		status: r.status,
		bylZweryfikowany: r.verified_at !== null,
		createdAt: r.created_at.getTime(),
		online: r.online,
		unique: r.unique_online,
		lastOkAt: r.last_ok_at ? r.last_ok_at.getTime() : null
	}));
}

export interface WpisPelny {
	id: number;
	slug: string;
	host: string;
	port: number;
	status: 'pending' | 'verified' | 'banned';
	kod: string | null;
	powodBlokady: string | null;
	bylZweryfikowany: boolean;
	createdAt: number;
	dane: DaneWpisu;
	/** Stan prośby o sprawdzenie kodu albo null, gdy żadna nie trwa. */
	sprawdzanie: { proby: number; wynik: 'brakKodu' | 'duplikat' | 'brakOdpowiedzi' | null } | null;
}

interface WierszPelny {
	id: string;
	slug: string;
	host: string;
	port: number;
	status: 'pending' | 'verified' | 'banned';
	verification_token: string | null;
	banned_reason: string | null;
	verified_at: Date | null;
	created_at: Date;
	name: string;
	website: string | null;
	discord: string | null;
	country: string | null;
	languages: string[] | null;
	pvp: string | null;
	map: string | null;
	android: boolean;
	launch_at: Date | null;
	description: string | null;
	attempts: number | null;
	last_error: string | null;
}

export async function wpisKonta(id: number, userId: number): Promise<WpisPelny | null> {
	const w = await zapytaj<WierszPelny>(
		`select s.id::text as id, s.slug, s.host, s.port, s.status, s.verification_token, s.banned_reason,
		        s.verified_at, s.created_at, s.name, s.website, s.discord, s.country, s.languages,
		        s.pvp::text as pvp, s.map::text as map, s.android, s.launch_at, s.description,
		        vr.attempts, vr.last_error
		 from servers s left join verify_requests vr on vr.server_id = s.id and vr.requested_at > now() - interval '1 hour'
		 where s.id = $1 and s.owner_id = $2 and s.status in ('pending', 'verified', 'banned')`,
		[id, userId]
	);
	const r = w[0];
	if (!r) return null;
	// Właściciel widzi tylko ogólny wynik: surowe kody błędów połączenia zostają u nas,
	// żeby sprawdzanie nie mogło służyć do badania cudzych adresów i portów.
	let wynik: 'brakKodu' | 'duplikat' | 'brakOdpowiedzi' | null = null;
	if (r.last_error === 'token_missing') wynik = 'brakKodu';
	else if (r.last_error === 'duplicate_ip_port') wynik = 'duplikat';
	else if (r.last_error) wynik = 'brakOdpowiedzi';
	return {
		id: Number(r.id),
		slug: r.slug,
		host: r.host,
		port: r.port,
		status: r.status,
		kod: r.verification_token,
		powodBlokady: r.banned_reason,
		bylZweryfikowany: r.verified_at !== null,
		createdAt: r.created_at.getTime(),
		dane: {
			name: r.name,
			website: r.website,
			discord: r.discord,
			country: r.country,
			languages: r.languages ?? [],
			pvp: r.pvp,
			map: r.map,
			android: r.android,
			launchAt: r.launch_at ? r.launch_at.toISOString() : null,
			description: r.description
		},
		sprawdzanie: r.status === 'pending' && r.attempts !== null ? { proby: r.attempts, wynik } : null
	};
}

export type BladDodania = 'jest' | 'twoj' | 'limitOczekujacych' | 'limit' | 'limitDzienny' | 'limitHosta';

interface Stan {
	oczekujace: number;
	razem: number;
	moj: boolean;
	zajety: boolean;
	wszystkie_oczekujace: number;
	dzis: number;
}

export async function dodajWpis(
	userId: number,
	host: string,
	port: number,
	d: DaneWpisu,
	ip: string | null
): Promise<{ id: number } | { blad: BladDodania }> {
	const podstawa = slugZNazwy(d.name);
	const kandydaci = [podstawa, ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${podstawa}-${n}`)];
	for (let i = 0; i < 4; i++) kandydaci.push(`${podstawa}-${randomInt(1000, 99999)}`);

	try {
		// Sprawdzenie limitów i wstawienie wpisu to jedna transakcja pod blokadą: równoczesne zgłoszenia
		// (także z wielu kont) czekają w kolejce, więc każde widzi wpisy dodane przez poprzednie.
		return await wTransakcji(async (q) => {
			await q(`select pg_advisory_xact_lock($1)`, [BLOKADA_DODAWANIA]);
			const st = (
				await q<Stan>(
					`select
					   (select count(*)::int from servers where owner_id = $1 and status = 'pending') as oczekujace,
					   (select count(*)::int from servers where owner_id = $1 and status in ('pending', 'verified', 'banned')) as razem,
					   exists(select 1 from servers where owner_id = $1 and host = $2 and port = $3 and status in ('pending', 'verified')) as moj,
					   exists(select 1 from servers where host = $2 and port = $3 and status in ('verified', 'banned')) as zajety,
					   (select count(*)::int from servers where status = 'pending') as wszystkie_oczekujace,
					   (select count(*)::int from events where kind = 'server_add' and user_id = $1 and at > now() - interval '24 hours') as dzis`,
					[userId, host, port]
				)
			)[0];
			if (st.moj) return { blad: 'twoj' as const };
			if (st.zajety) return { blad: 'jest' as const };
			if (st.oczekujace >= LIMIT_OCZEKUJACYCH) return { blad: 'limitOczekujacych' as const };
			if (st.razem >= LIMIT_WPISOW) return { blad: 'limit' as const };
			if (st.wszystkie_oczekujace >= LIMIT_OCZEKUJACYCH_RAZEM) return { blad: 'limitHosta' as const };
			if (st.dzis >= LIMIT_DODAN_NA_DOBE) return { blad: 'limitDzienny' as const };

			for (const slug of kandydaci) {
				const w = await q<{ id: string }>(
					`insert into servers (slug, host, port, name, description, website, discord, country, languages, pvp, map,
					                      android, launch_at, owner_id, verification_token)
					 values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::pvp_type, $11::map_type, $12, $13, $14, $15)
					 on conflict (slug) do nothing returning id::text as id`,
					[slug, host, port, d.name, d.description, d.website, d.discord, d.country, d.languages, d.pvp, d.map, d.android, d.launchAt, userId, nowyKod()]
				);
				if (w[0]) {
					const id = Number(w[0].id);
					// Wpis do dziennika w tej samej transakcji: od niego liczy się limit dzienny.
					await q(`insert into events (kind, user_id, server_id, ip, detail) values ('server_add', $1, $2, $3, $4)`, [
						userId,
						id,
						ipDoBazy(ip),
						`${host}:${port}`
					]);
					return { id };
				}
			}
			throw new Error('nie udało się dobrać adresu strony serwera');
		});
	} catch (e) {
		if ((e as { code?: string }).code === '23505') return { blad: 'twoj' };
		throw e;
	}
}

export async function zapiszWpis(id: number, userId: number, d: DaneWpisu, ip: string | null): Promise<boolean> {
	const w = await zapytaj<{ id: string }>(
		`update servers set name = $3, description = $4, website = $5, discord = $6, country = $7, languages = $8,
		        pvp = $9::pvp_type, map = $10::map_type, android = $11, launch_at = $12
		 where id = $1 and owner_id = $2 and status in ('pending', 'verified') returning id::text as id`,
		[id, userId, d.name, d.description, d.website, d.discord, d.country, d.languages, d.pvp, d.map, d.android, d.launchAt]
	);
	// Częste zapisy nie zapełniają dziennika: po 20 w godzinie kolejne nie są już odnotowywane.
	if (w[0] && (await ileOdKonta('server_edit', userId, 1)) < LIMIT_ZAPISOW_W_DZIENNIKU_NA_GODZINE) {
		await zapisz('server_edit', { userId, serverId: id, ip });
	}
	return Boolean(w[0]);
}

/** Prośba o sprawdzenie kodu. 'limit', gdy konto prosiło zbyt często. */
export async function poprosOSprawdzenie(id: number, userId: number, ip: string | null): Promise<'ok' | 'limit' | 'brak'> {
	if ((await ileOdKonta('verify_request', userId, 1)) >= LIMIT_SPRAWDZEN_NA_GODZINE) return 'limit';
	const w = await zapytaj<{ ok: boolean }>(`select app_verify_request($1, $2) as ok`, [id, userId]);
	if (!w[0]?.ok) return 'brak';
	await zapisz('verify_request', { userId, serverId: id, ip });
	return 'ok';
}

export async function usunWpis(id: number, userId: number, ip: string | null): Promise<boolean> {
	const w = await zapytaj<{ ok: boolean }>(`select app_server_remove($1, $2) as ok`, [id, userId]);
	if (w[0]?.ok) await zapisz('server_remove', { userId, serverId: id, ip });
	return Boolean(w[0]?.ok);
}
