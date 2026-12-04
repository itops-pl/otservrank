import { fail } from '@sveltejs/kit';
import { sciezka } from '#lib/i18n.ts';
import { dziennik, flagiAdmina, kontaAdmina, kontoIstnieje, licznikiWpisow, oznaczFlage, ustawBlokadeKonta, wpisyAdmina } from '#lib/server/admin.ts';
import { ipGoscia } from '#lib/server/gosc.ts';
import { nowyLinkHasla } from '#lib/server/konta.ts';
import { wymagajAdmina } from '#lib/server/sesja.ts';
import { zapisz } from '#lib/server/zdarzenia.ts';
import type { Actions, PageServerLoad } from './$types';

const STANY = ['pending', 'verified', 'banned', 'archived'];

export const load: PageServerLoad = async (event) => {
	await wymagajAdmina(event);
	const s = event.url.searchParams.get('s');
	const stan = s && STANY.includes(s) ? s : null;
	const q = (event.url.searchParams.get('q') ?? '').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().toLowerCase().slice(0, 64);
	const [wpisy, liczniki, konta, zdarzenia, flagi] = await Promise.all([wpisyAdmina(stan), licznikiWpisow(), kontaAdmina(q), dziennik(), flagiAdmina()]);
	return { stan, q, stany: STANY, wpisy, liczniki, konta, zdarzenia, flagi };
};

const idKonta = (f: FormData): number | null => {
	const w = f.get('id');
	return typeof w === 'string' && /^[1-9][0-9]{0,11}$/.test(w) ? Number(w) : null;
};

export const actions: Actions = {
	// Flaga podejrzanych liczb obejrzana przez admina: znika z listy, dopóki nie wróci po przerwie.
	flag: async (event) => {
		const admin = await wymagajAdmina(event);
		const f = await event.request.formData();
		const id = idKonta(f);
		const kind = String(f.get('kind') ?? '');
		if (id === null || !(await oznaczFlage(id, kind))) return fail(400, { nieudane: true });
		await zapisz('admin_flag', { userId: admin.id, serverId: id, ip: ipGoscia(event), detail: kind });
		return { wykonano: true };
	},

	block: async (event) => {
		const admin = await wymagajAdmina(event);
		const id = idKonta(await event.request.formData());
		if (id === null || id === admin.id || !(await ustawBlokadeKonta(id, true))) return fail(400, { nieudane: true });
		await zapisz('admin_block', { userId: admin.id, ip: ipGoscia(event), detail: `konto ${id}` });
		return { wykonano: true };
	},

	unblock: async (event) => {
		const admin = await wymagajAdmina(event);
		const id = idKonta(await event.request.formData());
		if (id === null || !(await ustawBlokadeKonta(id, false))) return fail(400, { nieudane: true });
		await zapisz('admin_unblock', { userId: admin.id, ip: ipGoscia(event), detail: `konto ${id}` });
		return { wykonano: true };
	},

	// Link do ustawienia hasła. Pokazujemy go raz, tylko w odpowiedzi na to żądanie.
	// Dla kont adminów linki wystawia wyłącznie skrypt na serwerze.
	link: async (event) => {
		const admin = await wymagajAdmina(event);
		const id = idKonta(await event.request.formData());
		const k = id === null ? null : await kontoIstnieje(id);
		if (id === null || !k || k.admin) return fail(400, { nieudane: true });
		const token = await nowyLinkHasla(id);
		await zapisz('admin_link', { userId: admin.id, ip: ipGoscia(event), detail: `konto ${id}` });
		const origin = (process.env.ORIGIN ?? 'https://otservrank.com').replace(/\/$/, '');
		return { link: origin + sciezka(event.locals.lang, `/account/password/${token}`), linkDla: k.email };
	}
};
