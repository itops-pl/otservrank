<script lang="ts">
	import { sciezka } from './i18n.ts';
	import { jsonld } from './jsonld.ts';
	import type { Lang } from './typy.ts';

	interface Props {
		lang: Lang;
		origin: string;
		tytul: string;
		opis: string;
		/** Ścieżka bez przedrostka języka, np. „/” albo „/server/runaria”. */
		sciezkaBez: string;
		/** Parametry wchodzące do adresu kanonicznego, np. „?v=8.60”. */
		zapytanie?: string;
		noindex?: boolean;
		dane?: unknown;
	}
	let { lang, origin, tytul, opis, sciezkaBez, zapytanie = '', noindex = false, dane }: Props = $props();

	const adres = (l: Lang) => origin + sciezka(l, sciezkaBez) + zapytanie;
</script>

<svelte:head>
	<title>{tytul} | OTServRank</title>
	<meta name="description" content={opis} />
	{#if noindex}<meta name="robots" content="noindex" />{/if}
	<link rel="canonical" href={adres(lang)} />
	<link rel="alternate" hreflang="en" href={adres('en')} />
	<link rel="alternate" hreflang="pl" href={adres('pl')} />
	<link rel="alternate" hreflang="x-default" href={adres('en')} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content="OTServRank" />
	<meta property="og:title" content={tytul} />
	<meta property="og:description" content={opis} />
	<meta property="og:url" content={adres(lang)} />
	<meta property="og:locale" content={lang === 'pl' ? 'pl_PL' : 'en_US'} />
	{#if dane}{@html jsonld(dane)}{/if}
</svelte:head>
