import { defineParams } from '@sveltejs/kit/params';

// Dopuszczalne wartości parametrów ścieżki. Wszystko inne kończy się stroną 404.
export const params = defineParams({
	lang: (p) => (p === 'pl' ? p : undefined),
	slug: (p) => (p.length <= 64 && /^[a-z0-9](-?[a-z0-9])*$/.test(p) ? p : undefined),
	id: (p) => (/^[1-9][0-9]{0,11}$/.test(p) ? p : undefined),
	token: (p) => (/^[A-Za-z0-9_-]{43}$/.test(p) ? p : undefined)
});
