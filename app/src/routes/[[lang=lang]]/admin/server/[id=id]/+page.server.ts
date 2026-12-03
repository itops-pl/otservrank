import { error, fail } from '@sveltejs/kit';
import { odblokujWpis, wpisAdmina, zablokujWpis } from '#lib/server/admin.ts';
import { czystaLinia } from '#lib/server/formularz.ts';
import { ipGoscia } from '#lib/server/gosc.ts';
import { wymagajAdmina } from '#lib/server/sesja.ts';
import { zapisz } from '#lib/server/zdarzenia.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	await wymagajAdmina(event);
	const wpis = await wpisAdmina(Number(event.params.id));
	if (!wpis) error(404, 'Not Found');
	return { wpis };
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

	unban: async (event) => {
		const admin = await wymagajAdmina(event);
		const id = Number(event.params.id);
		if (!(await odblokujWpis(id))) return fail(400, { nieudane: true });
		await zapisz('admin_unban', { userId: admin.id, serverId: id, ip: ipGoscia(event) });
		return { wykonano: true };
	}
};
