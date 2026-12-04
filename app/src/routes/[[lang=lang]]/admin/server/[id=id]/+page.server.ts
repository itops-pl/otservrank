import { error, fail } from '@sveltejs/kit';
import { odblokujWpis, wpisAdmina, wyzerujGlosy, zablokujWpis } from '#lib/server/admin.ts';
import { glosySerwera } from '#lib/server/glosy.ts';
import { czystaLinia } from '#lib/server/formularz.ts';
import { ipGoscia } from '#lib/server/gosc.ts';
import { wymagajAdmina } from '#lib/server/sesja.ts';
import { zapisz } from '#lib/server/zdarzenia.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	await wymagajAdmina(event);
	const wpis = await wpisAdmina(Number(event.params.id));
	if (!wpis) error(404, 'Not Found');
	return { wpis, glosy: await glosySerwera(wpis.id) };
};

export const actions: Actions = {
	ban: async (event) => {
		const admin = await wymagajAdmina(event);
		const id = Number(event.params.id);
		const f = await event.request.formData();
		const powod = czystaLinia(String(f.get('reason') ?? '').slice(0, 500));
		if (!(await zablokujWpis(id, powod))) return fail(400, { nieudane: true });
		await zapisz('admin_ban', { userId: admin.id, serverId: id, ip: ipGoscia(event), detail: powod });
		return { wykonano: true };
	},

	clearvotes: async (event) => {
		const admin = await wymagajAdmina(event);
		const id = Number(event.params.id);
		const f = await event.request.formData();
		if (f.get('confirm') !== '1' || !(await wpisAdmina(id))) return fail(400, { nieudane: true });
		await wyzerujGlosy(id);
		await zapisz('admin_votes_clear', { userId: admin.id, serverId: id, ip: ipGoscia(event) });
		return { wykonano: true };
	},

	unban: async (event) => {
		const admin = await wymagajAdmina(event);
		const id = Number(event.params.id);
		if (!(await odblokujWpis(id))) return fail(400, { nieudane: true });
		await zapisz('admin_unban', { userId: admin.id, serverId: id, ip: ipGoscia(event) });
		return { wykonano: true };
	}
};
