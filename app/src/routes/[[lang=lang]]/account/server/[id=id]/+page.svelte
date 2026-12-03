<script lang="ts">
	import Glowa from '#lib/Glowa.svelte';
	import PolaWpisu from '#lib/PolaWpisu.svelte';
	import { data as dataTekst } from '#lib/format.ts';
	import { KONTAKT, sciezka } from '#lib/i18n.ts';
	import { slownikKonta } from '#lib/i18n-konto.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const lang = $derived(data.lang);
	const t = $derived(slownikKonta(lang));
	const w = $derived(data.wpis);
	const p = $derived(t.wpis.potwierdz);
	const pola = $derived(form && 'pola' in form && form.pola ? { ...form.pola, host: data.pola.host, port: data.pola.port } : data.pola);
	const bledy = $derived(form && 'bledy' in form && form.bledy ? form.bledy : []);
	const trwa = $derived(w.sprawdzanie !== null && w.sprawdzanie.proby < data.maksProb);
	const wyczerpane = $derived(w.sprawdzanie !== null && w.sprawdzanie.proby >= data.maksProb);
	const tuAdres = $derived(sciezka(lang, `/account/server/${w.id}`));
</script>

<Glowa {lang} origin={data.origin} tytul={w.nazwa} opis={w.nazwa} sciezkaBez={`/account/server/${w.id}`} noindex />
<svelte:head>
	{#if trwa}<meta http-equiv="refresh" content={`10;url=${tuAdres}`} />{/if}
</svelte:head>

<p class="sciezka"><a href={sciezka(lang, '/account')}>{t.wpis.wroc}</a> / {w.nazwa}</p>
<div class="glowa">
	<h1>{w.nazwa}</h1>
	<span class="pill {w.status === 'verified' ? 'on' : w.status === 'banned' ? 'off' : 'czeka'}">
		{w.status === 'pending' && w.bylZweryfikowany ? t.panel.stracil : t.panel.stan[w.status]}
	</span>
	<span class="adres mono">{w.host}{w.port === 7171 ? '' : ':' + w.port}</span>
</div>

<div class="sredni">
	{#if data.ok === 'zapisano'}<p class="uwaga dobra" role="status">{t.wpis.zapisano}</p>{/if}

	{#if w.status === 'verified'}
		<p class="uwaga dobra">
			{t.wpis.naLiscie} <a href={sciezka(lang, `/server/${w.slug}`)}>{t.wpis.publiczna}</a>
		</p>
	{:else if w.status === 'banned'}
		<div class="uwaga zla">
			<p>{t.wpis.zablokowany}</p>
			{#if w.powodBlokady}<p>{t.wpis.powod} {w.powodBlokady}</p>{/if}
			<p>{t.wpis.zablokowanyKontakt} <a href={'mailto:' + KONTAKT}>{KONTAKT}</a></p>
		</div>
	{:else}
		<section class="karta sekcja">
			<h2>{p.tytul}</h2>
			{#if w.bylZweryfikowany}<p>{p.ponownie}</p>{/if}
			<ol class="kroki">
				<li>
					{p.krok1}
					<code class="kod">{w.kod}</code>
				</li>
				<li>{p.krok2}</li>
				<li>{p.krok3}</li>
			</ol>
			{#if form && 'limit' in form && form.limit}<p class="uwaga zla" role="alert">{p.limit}</p>{/if}
			{#if trwa}
				<p class="uwaga" role="status">{p.trwa}</p>
			{/if}
			{#if w.sprawdzanie && w.sprawdzanie.wynik}
				<p class="uwaga zla" role="status">
					{p.wynik[w.sprawdzanie.wynik]}
					{p.proba(w.sprawdzanie.proby, data.maksProb)}
					{#if wyczerpane}{p.wyczerpane}{/if}
				</p>
			{/if}
			{#if !trwa}
				<form method="post" action="?/check">
					<button class="guzik" type="submit">{p.sprawdz}</button>
				</form>
			{/if}
			<p class="drobne">{p.potem}</p>
			{#if w.wygasa !== null}<p class="drobne">{p.wygasa(dataTekst(lang, w.wygasa))}</p>{/if}
		</section>
	{/if}

	{#if w.status !== 'banned'}
		<form class="formularz" method="post" action="?/save">
			<section class="karta sekcja">
				<h2>{t.wpis.szczegoly}</h2>
				<p class="drobne">{t.wpis.szczegolyOpis}</p>
				{#if bledy.length > 0}<p class="uwaga zla" role="alert">{t.wpis.popraw}</p>{/if}
				<PolaWpisu {lang} {pola} {bledy} />
				<button class="guzik" type="submit">{t.wpis.zapisz}</button>
			</section>
		</form>

		<section class="karta sekcja">
			<h2>{t.wpis.usun.tytul}</h2>
			<p class="drobne">{t.wpis.usun.opis}</p>
			<form class="w-linii" method="post" action="?/remove">
				<label class="wybor"><input type="checkbox" name="confirm" required /> {t.wpis.usun.zgoda}</label>
				<button class="guzik grozny" type="submit">{t.wpis.usun.przycisk}</button>
			</form>
		</section>
	{/if}
</div>
