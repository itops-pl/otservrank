<script lang="ts">
	import Glowa from '#lib/Glowa.svelte';
	import PolaWpisu from '#lib/PolaWpisu.svelte';
	import { sciezka } from '#lib/i18n.ts';
	import { slownikKonta } from '#lib/i18n-konto.ts';
	import type { PolaWpisu as Pola } from '#lib/wpis.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const lang = $derived(data.lang);
	const t = $derived(slownikKonta(lang));
	const puste: Pola = { name: '', host: '', port: '7171', website: '', discord: '', country: '', languages: [], pvp: '', map: '', android: false, launch: '', description: '' };
	const pola = $derived(form?.pola ?? puste);
	const bledy = $derived(form?.bledy ?? []);
</script>

<Glowa {lang} origin={data.origin} tytul={t.wpis.dodajTytul} opis={t.wpis.dodajOpis} sciezkaBez="/account/add" noindex />

<p class="sciezka"><a href={sciezka(lang, '/account')}>{t.wpis.wroc}</a> / {t.wpis.dodajTytul}</p>
<div class="sredni">
	<h1>{t.wpis.dodajTytul}</h1>
	<p class="pod-tytulem">{t.wpis.dodajOpis}</p>
	{#if form?.odmowa}<p class="uwaga zla" role="alert">{t.wpis.odmowa[form.odmowa]}</p>{/if}
	{#if bledy.length > 0}<p class="uwaga zla" role="alert">{t.wpis.popraw}</p>{/if}

	<form class="formularz" method="post">
		<section class="karta sekcja">
			<h2>{t.wpis.adres}</h2>
			<div class="dwa adresowe">
				<label class="pole">
					<span>{t.wpis.host}</span>
					<input class="mono" type="text" name="host" maxlength="253" required autocapitalize="off" spellcheck="false" value={pola.host} aria-invalid={bledy.includes('host') ? 'true' : undefined} />
					{#if bledy.includes('host')}<small class="zle">{t.wpis.bledy.host}</small>{:else}<small>{t.wpis.hostPodp}</small>{/if}
				</label>
				<label class="pole">
					<span>{t.wpis.port}</span>
					<input class="mono" type="text" name="port" inputmode="numeric" maxlength="5" required value={pola.port} aria-invalid={bledy.includes('port') ? 'true' : undefined} />
					{#if bledy.includes('port')}<small class="zle">{t.wpis.bledy.port}</small>{:else}<small>{t.wpis.portPodp}</small>{/if}
				</label>
			</div>
			<p class="drobne">{t.wpis.adresStaly}</p>
		</section>

		<section class="karta sekcja">
			<h2>{t.wpis.szczegoly}</h2>
			<p class="drobne">{t.wpis.szczegolyOpis}</p>
			<PolaWpisu {lang} {pola} {bledy} />
		</section>

		<button class="guzik" type="submit">{t.wpis.dodaj}</button>
	</form>
</div>
