<script lang="ts">
	import Glowa from '#lib/Glowa.svelte';
	import { KONTAKT, sciezka, slownik } from '#lib/i18n.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lang = $derived(data.lang);
	const p = $derived(slownik(lang).pomoc);
</script>

<Glowa {lang} origin={data.origin} tytul={p.tytul} opis={p.opis} sciezkaBez="/help" />

<div class="tekst">
	<h1>{p.tytul}</h1>

	<h2 id="count">{p.liczymy}</h2>
	<p>{p.liczymy1}</p>
	<p>{p.liczymy2}</p>
	<p>{p.liczymy3}</p>

	<h2 id="add">{p.dodaj}</h2>
	<p>{p.dodaj1}</p>
	<p>{p.dodaj2}</p>
	<p><a class="przycisk" href={sciezka(lang, '/account/add')}>{slownik(lang).dodaj}</a></p>
	<p>{p.dodaj3} <a href={'mailto:' + KONTAKT}>{KONTAKT}</a></p>

	<h2 id="bot">{p.bot}</h2>
	<p>{p.bot1} <a href="/bot">{p.botLink}</a>.</p>

	<h2 id="contact">{p.kontakt}</h2>
	<p><a href={'mailto:' + KONTAKT}>{KONTAKT}</a></p>
</div>
