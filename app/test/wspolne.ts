// Wspólne sprawdzenia dla testów żywej strony.
import assert from 'node:assert/strict';

/** Nazwy atrybutów wszystkich znaczników (wartości w cudzysłowach są pomijane, a nie przeszukiwane). */
export function atrybuty(html: string): string[] {
	const nazwy: string[] = [];
	const znacznik = /<[a-zA-Z][^\s/>]*((?:\s+[^\s=>"'\/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/g;
	const atrybut = /\s+([^\s=>"'\/]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/g;
	for (const m of html.matchAll(znacznik)) for (const a of m[1].matchAll(atrybut)) nazwy.push(a[1].toLowerCase());
	return nazwy;
}

/** Żadnych skryptów poza danymi schema.org, żadnych stylów w treści, żadnych obsług zdarzeń. */
export function czysty(html: string, gdzie: string) {
	const skrypty = html.match(/<script\b[^>]*>/gi) ?? [];
	// Jedyny dozwolony skrypt zewnętrzny: widżet Cloudflare Turnstile (rejestracja, głosowanie).
	const TURNSTILE = /^<script src="https:\/\/challenges\.cloudflare\.com\/turnstile\/v0\/api\.js" async(="")? defer(="")?>$/;
	for (const s of skrypty) assert.ok(s === '<script type="application/ld+json">' || TURNSTILE.test(s), `${gdzie}: niedozwolony skrypt ${s}`);
	assert.ok(!/<style\b/i.test(html), `${gdzie}: znacznik style`);
	assert.ok(!/<(iframe|object|embed|base|form\s[^>]*action="(?![\/?]))/i.test(html), `${gdzie}: niedozwolony znacznik`);
	const nazwy = atrybuty(html);
	assert.ok(nazwy.length > 20, `${gdzie}: nie udało się odczytać atrybutów`);
	for (const n of nazwy) {
		assert.ok(n !== 'style' && n !== 'srcdoc', `${gdzie}: atrybut ${n}`);
		assert.ok(!n.startsWith('on'), `${gdzie}: atrybut zdarzenia ${n}`);
	}
	for (const m of html.matchAll(/\s(?:href|src|action)="([^"]*)"/g)) {
		assert.ok(!/^\s*(javascript|data|vbscript):/i.test(m[1]), `${gdzie}: adres ${m[1].slice(0, 40)}`);
	}
}
