import { isIP } from 'node:net';
import { zapytaj } from './db.ts';

export interface Zdarzenie {
	userId?: number | null;
	serverId?: number | null;
	ip?: string | null;
	detail?: string | null;
}

/** Klucz do liczników w pamięci: IPv4 w całości, IPv6 jako sieć /64. */
export function kluczIp(ip: string | null | undefined): string {
	if (!ip || !isIP(ip)) return 'brak';
	if (isIP(ip) === 4) return ip;
	const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
	if (v4) return v4[1];
	const pelny = ip.includes('::')
		? (() => {
				const [l, r] = ip.split('::');
				const lewa = l ? l.split(':') : [];
				const prawa = r ? r.split(':') : [];
				return [...lewa, ...Array(Math.max(0, 8 - lewa.length - prawa.length)).fill('0'), ...prawa];
			})()
		: ip.split(':');
	return pelny.slice(0, 4).map((h) => h.replace(/^0+(?=.)/, '').toLowerCase()).join(':') + '::/64';
}

export function ipDoBazy(ip: string | null | undefined): string | null {
	return ip && isIP(ip) ? ip : null;
}

/** Dopisuje zdarzenie do dziennika. Błąd zapisu nie przerywa działania, trafia do dziennika kontenera. */
export async function zapisz(rodzaj: string, z: Zdarzenie = {}): Promise<void> {
	try {
		await zapytaj(`insert into events (kind, user_id, server_id, ip, detail) values ($1, $2, $3, $4, $5)`, [
			rodzaj,
			z.userId ?? null,
			z.serverId ?? null,
			ipDoBazy(z.ip),
			z.detail ? z.detail.slice(0, 300) : null
		]);
	} catch (e) {
		console.error(`zdarzenie ${rodzaj} nie zapisane:`, (e as Error).message);
	}
}

export async function ileOdKonta(rodzaj: string, userId: number, godzin: number): Promise<number> {
	const w = await zapytaj<{ n: number }>(
		`select count(*)::int as n from events where kind = $1 and user_id = $2 and at > now() - make_interval(hours => $3)`,
		[rodzaj, userId, godzin]
	);
	return w[0]?.n ?? 0;
}

export async function ileZAdresu(rodzaj: string, ip: string | null, godzin: number): Promise<number> {
	const adres = ipDoBazy(ip);
	if (!adres) return 0;
	const w = await zapytaj<{ n: number }>(
		// Adresy IPv6 liczymy całą siecią /64: jeden gość ma ich do dyspozycji bardzo wiele.
		`select count(*)::int as n from events
		 where kind = $1 and at > now() - make_interval(hours => $3) and ip is not null
		   and network(set_masklen(ip, case family(ip) when 6 then 64 else 32 end))
		     = network(set_masklen($2::inet, case family($2::inet) when 6 then 64 else 32 end))`,
		[rodzaj, adres, godzin]
	);
	return w[0]?.n ?? 0;
}
