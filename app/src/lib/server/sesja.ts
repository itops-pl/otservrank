// Sesje logowania. W ciasteczku jest losowy identyfikator, w bazie tylko jego skrót SHA-256,
// więc odczyt bazy (np. z kopii zapasowej) nie daje nikomu gotowej sesji.
import { createHash, randomBytes } from 'node:crypto';
import { error, redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { sciezka } from '#lib/i18n.ts';
import { zapytaj } from './db.ts';

/** Przedrostek __Host- wymusza w przeglądarce: tylko HTTPS, tylko ta domena, ścieżka „/”. */
export const CIASTKO = '__Host-otsr';
const DNI = 30;
const MAKS_DNI = 180;
const ODSWIEZ_PO = 10 * 60_000;

export interface Konto {
	id: number;
	email: string;
	admin: boolean;
}

const skrot = (id: string): Buffer => createHash('sha256').update(id).digest();

function ustawCiastko(event: RequestEvent, wartosc: string): void {
	event.cookies.set(CIASTKO, wartosc, {
		path: '/',
		httpOnly: true,
		secure: true,
		sameSite: 'lax',
		maxAge: DNI * 86_400
	});
}

/** Zakłada nową sesję (zawsze nowy identyfikator, także gdy gość miał już jakąś). */
export async function zalozSesje(event: RequestEvent, userId: number): Promise<void> {
	const id = randomBytes(32).toString('base64url');
	await zapytaj(`insert into sessions (id_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3))`, [
		skrot(id),
		userId,
		DNI
	]);
	// Najwyżej 10 sesji na konto: najstarsze wypadają.
	await zapytaj(
		`delete from sessions where user_id = $1 and id_hash not in
		   (select id_hash from sessions where user_id = $1 order by created_at desc limit 10)`,
		[userId]
	);
	await zapytaj(`update users set last_login_at = now() where id = $1`, [userId]);
	ustawCiastko(event, id);
	event.locals.konto = undefined;
}

export async function zakonczSesje(event: RequestEvent): Promise<void> {
	const id = event.cookies.get(CIASTKO);
	if (id && id.length <= 64) await zapytaj(`delete from sessions where id_hash = $1`, [skrot(id)]);
	event.cookies.delete(CIASTKO, { path: '/', httpOnly: true, secure: true, sameSite: 'lax' });
	event.locals.konto = null;
}

/** Usuwa wszystkie sesje konta (zmiana hasła, blokada). */
export async function zakonczWszystkieSesje(userId: number): Promise<void> {
	await zapytaj(`delete from sessions where user_id = $1`, [userId]);
}

interface WierszSesji {
	id: string;
	email: string;
	is_admin: boolean;
	stara: boolean;
}

/** Zalogowane konto albo null. Wynik jest pamiętany na czas jednego żądania. */
export async function ktoZalogowany(event: RequestEvent): Promise<Konto | null> {
	if (event.locals.konto !== undefined) return event.locals.konto;
	const id = event.cookies.get(CIASTKO);
	if (!id || !/^[A-Za-z0-9_-]{43}$/.test(id)) return (event.locals.konto = null);
	const h = skrot(id);
	const w = await zapytaj<WierszSesji>(
		`select u.id::text as id, u.email, u.is_admin, s.last_seen_at < now() - make_interval(secs => $2) as stara
		 from sessions s join users u on u.id = s.user_id
		 where s.id_hash = $1 and s.expires_at > now() and not u.blocked`,
		[h, ODSWIEZ_PO / 1000]
	);
	const s = w[0];
	if (!s) return (event.locals.konto = null);
	if (s.stara) {
		// Sesja używana przedłuża się sama, ale nie dłużej niż 180 dni od zalogowania.
		await zapytaj(
			`update sessions set last_seen_at = now(),
			   expires_at = least(now() + make_interval(days => $2), created_at + make_interval(days => $3))
			 where id_hash = $1`,
			[h, DNI, MAKS_DNI]
		);
		ustawCiastko(event, id);
	}
	return (event.locals.konto = { id: Number(s.id), email: s.email, admin: s.is_admin });
}

/** Dozwolone cele powrotu po zalogowaniu: tylko strony konta na tej samej domenie. */
export function bezpiecznyPowrot(cel: string | null | undefined): string | null {
	if (!cel || cel.length > 120) return null;
	return /^\/(?:pl\/)?(?:account|admin)(?:\/[a-z0-9-]+)*$/.test(cel) ? cel : null;
}

/** Strony konta: gość bez sesji trafia na logowanie i po nim wraca tam, skąd przyszedł. */
export async function wymagajKonta(event: RequestEvent): Promise<Konto> {
	const k = await ktoZalogowany(event);
	if (k) return k;
	const powrot = bezpiecznyPowrot(event.url.pathname);
	const cel = sciezka(event.locals.lang, '/login') + (powrot ? '?next=' + encodeURIComponent(powrot) : '');
	redirect(303, cel);
}

/** Strony admina: dla wszystkich innych wyglądają, jakby ich nie było. */
export async function wymagajAdmina(event: RequestEvent): Promise<Konto> {
	const k = await ktoZalogowany(event);
	if (!k || !k.admin) error(404, 'Not Found');
	return k;
}
