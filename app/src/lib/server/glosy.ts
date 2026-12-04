// Głosy na serwery: jeden głos na serwer na dobę (UTC) z jednego adresu, do 20 serwerów dziennie.
// Adres zamieniamy na skrót HMAC z tajną solą (OTSR_GLOS_SOL), więc baza nie trzyma adresów wprost
// (to dane pseudonimizowane: kto ma sól, może sprawdzić konkretny adres).
// IPv6 liczymy siecią /56 (zwykle jedno łącze domowe). Do tego pula /32: z jednej takiej sieci serwer
// dostaje najwyżej 50 głosów na dobę (limit w bazie), bo sieci /48 da się dostać za darmo.
import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { zapytaj } from './db.ts';

const SOL = process.env.OTSR_GLOS_SOL ?? '';

export type WynikGlosu = 'ok' | 'juz' | 'limit' | 'pula' | 'brak' | 'siec' | 'adres';

export function glosowanieWlaczone(): boolean {
	return SOL.length >= 32;
}

function rozwinIpv6(ip: string): string[] {
	const [l, r] = ip.split('::');
	if (r === undefined) return ip.split(':');
	const lewa = l ? l.split(':') : [];
	const prawa = r ? r.split(':') : [];
	return [...lewa, ...Array(Math.max(0, 8 - lewa.length - prawa.length)).fill('0'), ...prawa];
}

function zwykly(ip: string | null): { rodzaj: 4 | 6; ip: string } | null {
	if (!ip) return null;
	const v4 = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
	if (v4) ip = v4[1];
	const rodzaj = isIP(ip);
	if (rodzaj === 4) return { rodzaj, ip };
	if (rodzaj !== 6 || ip.includes('.')) return null;
	return { rodzaj, ip: ip.toLowerCase().split('%')[0] };
}

/** Pierwsze grupy adresu IPv6 jako liczby (brakujące grupy to zera). */
function grupyIpv6(ip: string, ile: number): number[] {
	return rozwinIpv6(ip).slice(0, ile).map((h) => parseInt(h || '0', 16));
}

/** Klucz głosującego przed skrótem: IPv4 w całości, IPv6 jako sieć /56. null dla złego adresu. */
export function kluczGlosu(ip: string | null): string | null {
	const a = zwykly(ip);
	if (!a) return null;
	if (a.rodzaj === 4) return a.ip;
	const g = grupyIpv6(a.ip, 4);
	g[3] &= 0xff00;
	return g.map((x) => x.toString(16)).join(':') + '::/56';
}

/** Pula głosującego przed skrótem: sieć IPv6 /32. Dla IPv4 null (tam limitem jest sam adres). */
export function pulaGlosu(ip: string | null): string | null {
	const a = zwykly(ip);
	if (!a || a.rodzaj === 4) return null;
	return grupyIpv6(a.ip, 2).map((x) => x.toString(16)).join(':') + '::/32';
}

export function skrotGlosujacego(ip: string | null): Buffer | null {
	const k = kluczGlosu(ip);
	if (!k || !glosowanieWlaczone()) return null;
	return createHmac('sha256', SOL).update('glos-v1|' + k).digest();
}

function skrotPuli(ip: string | null): Buffer | null {
	const k = pulaGlosu(ip);
	if (!k || !glosowanieWlaczone()) return null;
	return createHmac('sha256', SOL).update('pula-v1|' + k).digest();
}

/** Adres z listy serwerowni i VPN. Przy błędzie bazy traktujemy adres jak zablokowany (głos nie przejdzie). */
export async function adresZablokowany(ip: string): Promise<boolean> {
	const a = zwykly(ip);
	if (!a) return true;
	const w = await zapytaj<{ b: boolean }>(`select app_ip_blocked($1::inet) as b`, [a.ip]);
	return w[0]?.b !== false;
}

export async function oddajGlos(serverId: number, ip: string | null): Promise<WynikGlosu> {
	const skrot = skrotGlosujacego(ip);
	if (!skrot || !ip) return 'adres';
	if (await adresZablokowany(ip)) return 'siec';
	const w = await zapytaj<{ r: string }>(`select app_vote($1, $2, $3) as r`, [serverId, skrot, skrotPuli(ip)]);
	const r = w[0]?.r;
	return r === 'ok' || r === 'juz' || r === 'limit' || r === 'pula' ? r : 'brak';
}

export async function glosowalDzis(serverId: number, ip: string | null): Promise<boolean> {
	const skrot = skrotGlosujacego(ip);
	if (!skrot) return false;
	const w = await zapytaj<{ b: boolean }>(`select app_voted_today($1, $2) as b`, [serverId, skrot]);
	return w[0]?.b === true;
}

/** Głosy serwera: dziś (UTC) i z ostatnich 30 dni (z dzisiejszym). */
export async function glosySerwera(serverId: number): Promise<{ dzis: number; d30: number }> {
	const w = await zapytaj<{ dzis: number; d30: number }>(
		`select coalesce(sum(votes) filter (where day = (now() at time zone 'UTC')::date), 0)::int as dzis,
		        coalesce(sum(votes), 0)::int as d30
		 from vote_counts where server_id = $1 and day > (now() at time zone 'UTC')::date - 30`,
		[serverId]
	);
	return w[0] ?? { dzis: 0, d30: 0 };
}

/** Sekundy do północy UTC, czyli do chwili, gdy można znów zagłosować. */
export function doNastepnegoGlosu(teraz = Date.now()): number {
	const d = new Date(teraz);
	return Math.ceil((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1) - teraz) / 1000);
}
