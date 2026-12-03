<script lang="ts">
	import { slownikKonta } from '#lib/i18n-konto.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const t = $derived(slownikKonta(data.lang));
</script>

<svelte:head>
	<title>{t.link.tytul} | OTServRank</title>
	<meta name="robots" content="noindex" />
	<meta name="referrer" content="no-referrer" />
</svelte:head>

<div class="waski">
	<h1>{t.link.tytul}</h1>
	{#if data.email === null || form?.blad === 'link'}
		<p class="uwaga zla" role="alert">{t.link.niewazny}</p>
	{:else}
		<p class="pod-tytulem">{t.link.opis(data.email)}</p>
		{#if form?.blad}<p class="uwaga zla" role="alert">{t.bledy[form.blad]}</p>{/if}
		<form class="formularz karta" method="post">
			<input class="ukryty" type="email" name="email" autocomplete="username" value={data.email} readonly tabindex="-1" aria-hidden="true" />
			<label class="pole">
				<span>{t.panel.nowe}</span>
				<input type="password" name="password" autocomplete="new-password" minlength="10" maxlength="128" required />
				<small>{t.hasloWymogi}</small>
			</label>
			<label class="pole">
				<span>{t.haslo2}</span>
				<input type="password" name="password2" autocomplete="new-password" minlength="10" maxlength="128" required />
			</label>
			<button class="guzik" type="submit">{t.link.przycisk}</button>
		</form>
	{/if}
</div>
