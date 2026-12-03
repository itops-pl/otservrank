import { migawkaAlbo503 } from '#lib/server/lista.ts';
import { UKRYJ_PO } from '#lib/server/migawka.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const m = await migawkaAlbo503();
	const teraz = Date.now();
	const kraje = new Map<string, { serwery: number; gracze: number }>();
	for (const s of m.serwery) {
		if (!s.country) continue;
		if (!s.isOnline && (s.lastOkAt === null || teraz - s.lastOkAt >= UKRYJ_PO)) continue;
		const e = kraje.get(s.country) ?? { serwery: 0, gracze: 0 };
		e.serwery++;
		e.gracze += s.players;
		kraje.set(s.country, e);
	}
	return {
		kraje: [...kraje.entries()]
			.map(([kod, e]) => ({ kod, ...e }))
			.sort((a, b) => b.gracze - a.gracze || b.serwery - a.serwery || a.kod.localeCompare(b.kod))
	};
};
