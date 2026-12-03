import { defineParams } from '@sveltejs/kit/params';

// Dopuszczalne wartości parametrów ścieżki. Wszystko inne kończy się stroną 404.
export const params = defineParams({
	lang: (p) => (p === 'pl' ? p : undefined),
	slug: (p) => (p.length <= 64 && /^[a-z0-9](-?[a-z0-9])*$/.test(p) ? p : undefined)
});
