<script lang="ts">
	import Glowa from '#lib/Glowa.svelte';
	import { sciezka, slownik } from '#lib/i18n.ts';
	import { liczba } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const lang = $derived(data.lang);
	const t = $derived(slownik(lang).glos);
	const s = $derived(data.s);
	const godzin = $derived(Math.max(1, Math.ceil(data.zaIle / 3600)));
	const link = $derived(data.origin + sciezka('en', `/server/${s.slug}/vote`));
</script>

<svelte:head>
	{#if data.wlaczone && !data.juz}
		<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
	{/if}
</svelte:head>

<Glowa {lang} origin={data.origin} tytul={t.tytul(s.name)} opis={t.opis(s.name)} sciezkaBez={`/server/${s.slug}/vote`} noindex />

<div class="waski glos">
	<p class="sciezka"><a href={sciezka(lang, `/server/${s.slug}`)}>{s.name}</a> <span aria-hidden="true">/</span> {t.krotko}</p>
	<h1>{t.tytul(s.name)}</h1>

	<div class="liczby dwie">
		<div class="karta liczba"><div class="et">{t.dzis}</div><div class="w num">{liczba(data.glosy.dzis)}</div></div>
		<div class="karta liczba"><div class="et">{t.d30}</div><div class="w num">{liczba(data.glosy.d30)}</div></div>
	</div>

	{#if data.ok === 'glos' || data.juz}
		<p class="uwaga dobra" role="status">{t.dziekujemy} {t.kolejny(godzin)}</p>
	{:else if !data.wlaczone}
		<p class="uwaga">{t.wkrotce}</p>
	{:else}
		{#if form?.blad}<p class="uwaga zla" role="alert">{t.bledy[form.blad]}</p>{/if}
		<form class="formularz karta" method="post">
			<div class="cf-turnstile" data-sitekey={data.klucz} data-action="vote" data-theme="dark" data-language={lang}></div>
			<noscript><p class="drobne">{t.bezJs}</p></noscript>
			<button class="guzik" type="submit">{t.przycisk}</button>
		</form>
	{/if}

	<p class="drobne">{t.zasady} <a href={sciezka(lang, '/terms')}>{t.regulamin}</a>.</p>
	<p class="drobne">{t.dlaWlasciciela} <span class="mono">{link}</span></p>
</div>
