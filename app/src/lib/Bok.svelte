<script lang="ts">
	import Kraj from './Kraj.svelte';
	import { exp, temu, za } from './format.ts';
	import { adresListy, type Filtry } from './filtry.ts';
	import { sciezka, slownik } from './i18n.ts';
	import type { DaneListy } from './server/lista.ts';
	import type { Lang } from './typy.ts';

	let { d, lang }: { d: DaneListy; lang: Lang } = $props();

	const t = $derived(slownik(lang));
	const bok = $derived(d.bok);
	const czyste: Filtry = { v: null, pvp: null, country: null, map: null, exp: null, q: null, sort: 'players', p: 1 };
	const najwiecej = $derived(Math.max(1, ...bok.wersje.map((w) => w.ile)));
	const serwer = (slug: string) => sciezka(lang, '/server/' + slug);
</script>

<aside class="bok">
	{#if bok.wkrotce.length}
		<section class="karta">
			<h2>
				<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="#f0a030" stroke-width="1.6" /><path d="M8 4.5V8l2.4 1.6" fill="none" stroke="#f0a030" stroke-width="1.6" /></svg>
				{t.bok.wkrotce}
			</h2>
			{#each bok.wkrotce as s (s.id)}
				<div class="li">
					<span class="obetnij"><Kraj kod={s.country} {lang} /> <a class="n" href={serwer(s.slug)}>{s.name}</a> <span class="slaby">{s.version ?? ''}{s.exp !== null ? ' · ' + exp(s.exp, lang) : ''}</span></span>
					<span class="num">{za((s.launchAt ?? 0) - d.teraz)}</span>
				</div>
			{/each}
		</section>
	{/if}

	{#if bok.zmiany.length}
		<section class="karta">
			<h2>
				<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 11.5l4-4 3 3 6-6M10.5 4.5h4v4" fill="none" stroke="#f0a030" stroke-width="1.6" /></svg>
				{t.bok.wzrost}
			</h2>
			{#each bok.zmiany as s (s.id)}
				<div class="li">
					<a class="n obetnij" href={serwer(s.slug)}>{s.name}</a>
					<span class={['num', (s.delta24h ?? 0) > 0 ? 'dobrze' : 'zle']}>{(s.delta24h ?? 0) > 0 ? '+' : '−'}{Math.abs(s.delta24h ?? 0)}</span>
				</div>
			{/each}
		</section>
	{/if}

	{#if bok.dodane.length}
		<section class="karta">
			<h2>
				<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v11M2.5 8h11" stroke="#f0a030" stroke-width="1.8" /></svg>
				{t.bok.dodane}
			</h2>
			{#each bok.dodane as s (s.id)}
				<div class="li">
					<a class="n obetnij" href={serwer(s.slug)}>{s.name}</a>
					<span class="slaby">{temu(lang, d.teraz - s.verifiedAt)}</span>
				</div>
			{/each}
		</section>
	{/if}

	{#if bok.wersje.length}
		<section class="karta">
			<h2>
				<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 14V9M8 14V5M13 14V2" stroke="#f0a030" stroke-width="2.4" /></svg>
				{t.bok.wersje}
			</h2>
			{#each bok.wersje as w (w.wartosc)}
				<div class="wer num">
					<a href={adresListy(sciezka(lang, '/'), czyste, { v: w.wartosc })}>{w.wartosc}</a>
					<svg class="slupek" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><rect width={Math.max(2, Math.round((w.ile / najwiecej) * 100))} height="6" /></svg>
					<span class="slaby">{w.ile}</span>
				</div>
			{/each}
		</section>
	{/if}

	<section class="karta">
		<h2>{t.bok.masz}</h2>
		<p>{t.bok.maszTekst}</p>
		<p><a href={sciezka(lang, '/account/add')}>{t.bok.maszDodaj}</a> · <a href={sciezka(lang, '/help') + '#add'}>{t.wczesnaWiecej}</a></p>
	</section>
</aside>
