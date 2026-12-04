import { createHash, randomBytes } from 'node:crypto';
import { zapytaj } from './db.ts';
import { hasloPasuje, skrotHasla, udawajSprawdzenie } from './haslo.ts';
import { ipDoBazy } from './zdarzenia.ts';

/** Adres e-mail małymi literami albo null, gdy nie wygląda na adres. */
export function normalizujEmail(wejscie: unknown): string | null {
	if (typeof wejscie !== 'string') return null;
	const e = wejscie.trim().toLowerCase();
	if (e.length < 6 || e.length > 254) return null;
	if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(e)) return null;
	return e;
}

export type BladHasla = 'hasloKrotkie' | 'hasloDlugie' | 'hasloEmail';

export function sprawdzHaslo(haslo: unknown, email: string): BladHasla | null {
	if (typeof haslo !== 'string') return 'hasloKrotkie';
	const dl = Array.from(haslo).length;
	if (dl < 10) return 'hasloKrotkie';
	if (dl > 128 || haslo.length > 256) return 'hasloDlugie';
	const h = haslo.toLowerCase();
	if (h === email || h === email.split('@')[0]) return 'hasloEmail';
	return null;
}

/** Zakłada konto. Zwraca identyfikator albo 'zajety', gdy taki adres już jest. */
export async function zalozKonto(email: string, haslo: string, ip: string | null): Promise<number | 'zajety'> {
	const skrot = await skrotHasla(haslo);
	const w = await zapytaj<{ id: string }>(
		`insert into users (email, password_hash, created_ip, terms_accepted_at) values ($1, $2, $3, now())
		 on conflict (email) do nothing returning id::text as id`,
		[email, skrot, ipDoBazy(ip)]
	);
	return w[0] ? Number(w[0].id) : 'zajety';
}

/** Sprawdza e-mail i hasło. Zwraca identyfikator konta albo null (bez zdradzania, co było nie tak). */
export async function sprawdzLogowanie(email: string, haslo: string): Promise<number | null> {
	const w = await zapytaj<{ id: string; password_hash: string | null; blocked: boolean }>(
		`select id::text as id, password_hash, blocked from users where email = $1`,
		[email]
	);
	const u = w[0];
	if (!u || !u.password_hash) {
		await udawajSprawdzenie(haslo);
		return null;
	}
	const ok = await hasloPasuje(haslo, u.password_hash);
	return ok && !u.blocked ? Number(u.id) : null;
}

export async function hasloKontaPasuje(userId: number, haslo: string): Promise<boolean> {
	const w = await zapytaj<{ password_hash: string | null }>(`select password_hash from users where id = $1`, [userId]);
	const zapisany = w[0]?.password_hash;
	if (!zapisany) return false;
	return hasloPasuje(haslo, zapisany);
}

export async function ustawHaslo(userId: number, haslo: string): Promise<void> {
	const skrot = await skrotHasla(haslo);
	await zapytaj(`update users set password_hash = $2 where id = $1`, [userId, skrot]);
	await zapytaj(`delete from password_tokens where user_id = $1`, [userId]);
}

const skrotTokenu = (t: string): Buffer => createHash('sha256').update(t).digest();

/** Jednorazowy link do ustawienia hasła, ważny 24 godziny. Zwraca sam znacznik (do adresu). */
export async function nowyLinkHasla(userId: number): Promise<string> {
	const t = randomBytes(32).toString('base64url');
	await zapytaj(`delete from password_tokens where user_id = $1`, [userId]);
	await zapytaj(`insert into password_tokens (token_hash, user_id, expires_at) values ($1, $2, now() + interval '24 hours')`, [
		skrotTokenu(t),
		userId
	]);
	return t;
}

/** Czy link jest jeszcze ważny (bez zużywania go). */
export async function linkHaslaWazny(token: string): Promise<{ id: number; email: string } | null> {
	const w = await zapytaj<{ id: string; email: string }>(
		`select u.id::text as id, u.email from password_tokens t join users u on u.id = t.user_id
		 where t.token_hash = $1 and t.used_at is null and t.expires_at > now() and not u.blocked`,
		[skrotTokenu(token)]
	);
	return w[0] ? { id: Number(w[0].id), email: w[0].email } : null;
}

/**
 * Ustawia hasło linkiem. Link działa tylko raz: zużycie linku i zapis hasła to jedno polecenie,
 * więc drugie użycie tego samego linku nic nie zmienia i zwraca null.
 */
export async function ustawHasloLinkiem(token: string, haslo: string): Promise<number | null> {
	const skrot = await skrotHasla(haslo);
	const w = await zapytaj<{ id: string }>(
		`with t as (
		   update password_tokens set used_at = now()
		   where token_hash = $1 and used_at is null and expires_at > now() returning user_id
		 )
		 update users u set password_hash = $2 from t where u.id = t.user_id and not u.blocked returning u.id::text as id`,
		[skrotTokenu(token), skrot]
	);
	return w[0] ? Number(w[0].id) : null;
}
