<script lang="ts">
	import Glowa from '#lib/Glowa.svelte';
	import { KONTAKT, sciezka } from '#lib/i18n.ts';
	import { slownikKonta } from '#lib/i18n-konto.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const lang = $derived(data.lang);
	const t = $derived(slownikKonta(lang));
</script>

<Glowa {lang} origin={data.origin} tytul={t.logowanie.tytul} opis={t.logowanie.tytul} sciezkaBez="/login" noindex />

<div class="waski">
	<h1>{t.logowanie.tytul}</h1>
	{#if form?.blad}<p class="uwaga zla" role="alert">{t.bledy[form.blad]}</p>{/if}
	<form class="formularz karta" method="post">
		{#if data.next}<input type="hidden" name="next" value={data.next} />{/if}
		<label class="pole">
			<span>{t.email}</span>
			<input type="email" name="email" autocomplete="username" maxlength="254" required value={form?.email ?? ''} />
		</label>
		<label class="pole">
			<span>{t.haslo}</span>
			<input type="password" name="password" autocomplete="current-password" maxlength="256" required />
		</label>
		<button class="guzik" type="submit">{t.logowanie.przycisk}</button>
	</form>
	<p class="pod-formularzem">
		{t.logowanie.brakKonta} <a href={sciezka(lang, '/register')}>{t.logowanie.zaloz}</a>
	</p>
	<p class="pod-formularzem slaby">{t.logowanie.zapomniane} <a href={'mailto:' + KONTAKT}>{KONTAKT}</a></p>
</div>
