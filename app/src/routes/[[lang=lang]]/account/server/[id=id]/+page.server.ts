import { error, fail, redirect } from '@sveltejs/kit';
import { sciezka } from '#lib/i18n.ts';
import { polaZFormularza, sprawdzWpis } from '#lib/server/formularz.ts';
import { ipGoscia, komunikat } from '#lib/server/gosc.ts';
import { wymagajKonta } from '#lib/server/sesja.ts';
import { MAKS_PROB, poprosOSprawdzenie, usunWpis, wpisKonta, zapiszWpis } from '#lib/server/wpisy.ts';
import type { PolaWpisu } from '#lib/wpis.ts';
import type { Actions, PageServerLoad } from './$types';

const DNI_WAZNOSCI = 7;

export const load: PageServerLoad = async (event) => {
	const konto = await wymagajKonta(event);
	const wpis = await wpisKonta(Number(event.params.id), konto.id);
	// Cudzy wpis wygląda dokładnie tak samo jak nieistniejący.
	if (!wpis) error(404, 'Not Found');
	const d = wpis.dane;
	const pola: PolaWpisu = {
		name: d.name,
		host: wpis.host,
		port: String(wpis.port),
		website: d.website ?? '',
		discord: d.discord ?? '',
		country: d.country ?? '',
		languages: d.languages,
		pvp: d.pvp ?? '',
		map: d.map ?? '',
		android: d.android,
		launch: d.launchAt ? d.launchAt.slice(0, 16) : '',
		description: d.description ?? ''
	};
	return {
		wpis: {
			id: wpis.id,
			slug: wpis.slug,
			host: wpis.host,
			port: wpis.port,
			status: wpis.status,
			kod: wpis.status === 'pending' ? wpis.kod : null,
			powodBlokady: wpis.powodBlokady,
			bylZweryfikowany: wpis.bylZweryfikowany,
			nazwa: d.name,
			sprawdzanie: wpis.sprawdzanie,
			wygasa: wpis.status === 'pending' && !wpis.bylZweryfikowany ? wpis.createdAt + DNI_WAZNOSCI * 86_400_000 : null
		},
		pola,
		maksProb: MAKS_PROB,
		ok: komunikat(event.url, ['zapisano'] as const)
	};
};

export const actions: Actions = {
	check: async (event) => {
		const konto = await wymagajKonta(event);
		const id = Number(event.params.id);
		const w = await poprosOSprawdzenie(id, konto.id, ipGoscia(event));
		if (w === 'limit') return fail(429, { limit: true });
		if (w === 'brak') error(404, 'Not Found');
		redirect(303, sciezka(event.locals.lang, `/account/server/${id}`));
	},

	save: async (event) => {
		const konto = await wymagajKonta(event);
		const id = Number(event.params.id);
		const pola = polaZFormularza(await event.request.formData());
		const wynik = sprawdzWpis(pola);
		if (wynik.bledy.length > 0) return fail(400, { pola, bledy: wynik.bledy });
		if (!(await zapiszWpis(id, konto.id, wynik.dane, ipGoscia(event)))) error(404, 'Not Found');
		redirect(303, sciezka(event.locals.lang, `/account/server/${id}`) + '?ok=zapisano');
	},

	remove: async (event) => {
		const konto = await wymagajKonta(event);
		const f = await event.request.formData();
		if (f.get('confirm') !== 'on') return fail(400, { bezZgody: true });
		if (!(await usunWpis(Number(event.params.id), konto.id, ipGoscia(event)))) error(404, 'Not Found');
		redirect(303, sciezka(event.locals.lang, '/account') + '?ok=usunieto');
	}
};
