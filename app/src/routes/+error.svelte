<script lang="ts">
	import { page } from '$app/state';
	import { sciezka, slownik } from '#lib/i18n.ts';

	const lang = $derived(page.url.pathname === '/pl' || page.url.pathname.startsWith('/pl/') ? 'pl' : 'en');
	const t = $derived(slownik(lang));
</script>

<svelte:head>
	<title>{page.status} | OTServRank</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="tekst">
	<h1>{page.status === 404 ? t.blad[404] : t.blad.inne}</h1>
	<p class="pod num">{page.status}</p>
	<p><a href={sciezka(lang, '/')}>{t.blad.powrot}</a></p>
</div>
