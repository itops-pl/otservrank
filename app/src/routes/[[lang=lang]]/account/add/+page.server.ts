import { fail, redirect } from '@sveltejs/kit';
import { sciezka } from '#lib/i18n.ts';
import { polaZFormularza, sprawdzAdres, sprawdzWpis } from '#lib/server/formularz.ts';
import { ipGoscia } from '#lib/server/gosc.ts';
import { wymagajKonta } from '#lib/server/sesja.ts';
import { dodajWpis } from '#lib/server/wpisy.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	await wymagajKonta(event);
	return {};
};

export const actions: Actions = {
	default: async (event) => {
		const konto = await wymagajKonta(event);
		const pola = polaZFormularza(await event.request.formData());
		const adres = sprawdzAdres(pola);
		const wpis = sprawdzWpis(pola);
		const bledy = [...adres.bledy, ...wpis.bledy];
		if (bledy.length > 0 || adres.host === null || adres.port === null) return fail(400, { pola, bledy, odmowa: null });
		const w = await dodajWpis(konto.id, adres.host, adres.port, wpis.dane, ipGoscia(event));
		if ('blad' in w) return fail(400, { pola, bledy: [], odmowa: w.blad });
		redirect(303, sciezka(event.locals.lang, `/account/server/${w.id}`));
	}
};
