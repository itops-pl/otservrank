/**
 * Dane strukturalne schema.org jako znacznik gotowy do wstawienia w <head>.
 * Znaki, które mogłyby zamknąć znacznik albo zacząć nowy, są zamieniane na zapis \uXXXX,
 * więc tekst pochodzący od właścicieli serwerów nie może wyjść poza dane JSON.
 */
export function jsonld(o: unknown): string {
	const s = JSON.stringify(o)
		.replace(/</g, '\\u003c')
		.replace(/>/g, '\\u003e')
		.replace(/&/g, '\\u0026')
		.replace(/\u2028/g, '\\u2028')
		.replace(/\u2029/g, '\\u2029');
	return '<script type="application/ld+json">' + s + '</' + 'script>';
}
