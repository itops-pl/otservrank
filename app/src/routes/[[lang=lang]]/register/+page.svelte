<script lang="ts">
	import Glowa from '#lib/Glowa.svelte';
	import { KONTAKT, sciezka } from '#lib/i18n.ts';
	import { slownikKonta } from '#lib/i18n-konto.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const lang = $derived(data.lang);
	const t = $derived(slownikKonta(lang));
</script>

<svelte:head>
	{#if data.otwarta && data.klucz}
		<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>
	{/if}
</svelte:head>

<Glowa {lang} origin={data.origin} tytul={t.rejestracja.tytul} opis={t.rejestracja.opis} sciezkaBez="/register" noindex />

<div class="waski">
	<h1>{t.rejestracja.tytul}</h1>
	{#if !data.otwarta}
		<p class="pod-tytulem">{t.rejestracja.zamknieta} <a href={'mailto:' + KONTAKT}>{KONTAKT}</a></p>
	{:else}
		<p class="pod-tytulem">{t.rejestracja.opis}</p>
		{#if form?.blad}<p class="uwaga zla" role="alert">{t.bledy[form.blad]}</p>{/if}
		<form class="formularz karta" method="post">
			<label class="pole">
				<span>{t.email}</span>
				<input type="email" name="email" autocomplete="username" maxlength="254" required value={form?.email ?? ''} />
			</label>
			<label class="pole">
				<span>{t.haslo}</span>
				<input type="password" name="password" autocomplete="new-password" minlength="10" maxlength="128" required />
				<small>{t.hasloWymogi}</small>
			</label>
			<label class="pole">
				<span>{t.haslo2}</span>
				<input type="password" name="password2" autocomplete="new-password" minlength="10" maxlength="128" required />
			</label>
			<label class="ukryty" aria-hidden="true">
				{t.pulapka}
				<input type="text" name="website" tabindex="-1" autocomplete="off" />
			</label>
			<label class="wybor">
				<input type="checkbox" name="terms" value="1" required />
				<span>{t.rejestracja.akceptuje} <a href={sciezka(lang, '/terms')}>{t.rejestracja.regulamin}</a> {t.rejestracja.iPolityke} <a href={sciezka(lang, '/privacy')}>{t.rejestracja.polityka}</a>.</span>
			</label>
			{#if data.klucz}
				<div class="cf-turnstile" data-sitekey={data.klucz} data-action="register" data-theme="dark" data-language={lang}></div>
			{/if}
			<button class="guzik" type="submit">{t.rejestracja.przycisk}</button>
			<p class="drobne">{t.rejestracja.dane}</p>
		</form>
	{/if}
	<p class="pod-formularzem">
		{t.rejestracja.maszKonto} <a href={sciezka(lang, '/login')}>{t.rejestracja.zaloguj}</a>
	</p>
</div>
