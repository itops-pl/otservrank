<script lang="ts">
	import { data as dataTekst } from '#lib/format.ts';
	import { sciezka } from '#lib/i18n.ts';
	import { slownikKonta } from '#lib/i18n-konto.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const lang = $derived(data.lang);
	const a = $derived(slownikKonta(lang).admin);
	const w = $derived(data.wpis);
</script>

<svelte:head>
	<title>{w.name} | {a.tytul} | OTServRank</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<p class="sciezka"><a href={sciezka(lang, '/admin')}>{a.tytul}</a> / {w.name}</p>
<div class="glowa">
	<h1>{w.name}</h1>
	<span class="pill {w.status === 'verified' ? 'on' : w.status === 'banned' ? 'off' : 'czeka'}">{w.status}</span>
	<span class="adres mono">{w.host}:{w.port}</span>
</div>

<div class="sredni">
	{#if form && 'wykonano' in form}<p class="uwaga dobra" role="status">{a.wykonano}</p>{/if}
	{#if form && 'nieudane' in form}<p class="uwaga zla" role="alert">{a.nieudane}</p>{/if}

	<section class="karta sekcja">
		<table class="dane">
			<tbody>
				<tr><th>{a.kol.wlasciciel}</th><td>{w.wlasciciel ?? a.bezWlasciciela}</td></tr>
				<tr><th>{a.kol.dodany}</th><td class="num">{dataTekst(lang, w.createdAt)}</td></tr>
				{#if w.powod}<tr><th>{a.powod}</th><td>{w.powod}</td></tr>{/if}
				{#if w.status === 'verified'}
					<tr><th>/server/{w.slug}</th><td><a href={sciezka(lang, `/server/${w.slug}`)}>{w.slug}</a></td></tr>
				{/if}
			</tbody>
		</table>
	</section>

	<section class="karta sekcja">
		<h2>{a.glosy}</h2>
		<p>{a.glosyOpis(data.glosy.dzis, data.glosy.d30)}</p>
		{#if data.glosy.d30 > 0}
			<form class="formularz" method="post" action="?/clearvotes">
				<label class="wybor"><input type="checkbox" name="confirm" value="1" required /> <span>{a.zerujPotwierdz}</span></label>
				<button class="guzik grozny" type="submit">{a.zerujGlosy}</button>
			</form>
		{/if}
	</section>

	{#if w.status === 'pending' || w.status === 'verified'}
		<section class="karta sekcja">
			<h2>{a.zablokujWpis}</h2>
			<form class="formularz" method="post" action="?/ban">
				<label class="pole">
					<span>{a.powod}</span>
					<input type="text" name="reason" maxlength="500" required />
				</label>
				<button class="guzik grozny" type="submit">{a.zablokuj}</button>
			</form>
		</section>
	{:else if w.status === 'banned'}
		<section class="karta sekcja">
			<h2>{a.odblokujWpis}</h2>
			<form method="post" action="?/unban">
				<button class="guzik drugi" type="submit">{a.odblokuj}</button>
			</form>
		</section>
	{/if}
</div>
