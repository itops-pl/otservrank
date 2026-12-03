<script lang="ts">
	import Glowa from '#lib/Glowa.svelte';
	import Kraj from '#lib/Kraj.svelte';
	import { kraj, liczba } from '#lib/format.ts';
	import { sciezka, slownik } from '#lib/i18n.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const lang = $derived(data.lang);
	const t = $derived(slownik(lang));
</script>

<Glowa {lang} origin={data.origin} tytul={t.kraje.tytul} opis={t.kraje.opis} sciezkaBez="/countries" />

<div class="tytul"><h1>{t.kraje.tytul}</h1></div>

<div class="karta tabela waska">
	<table>
		<thead>
			<tr>
				<th scope="col">{t.serwer.kraj}</th>
				<th scope="col" class="k-liczba">{t.kraje.serwery}</th>
				<th scope="col" class="k-liczba">{t.kol.gracze}</th>
			</tr>
		</thead>
		<tbody>
			{#each data.kraje as k (k.kod)}
				<tr class="r">
					<td><Kraj kod={k.kod} {lang} /> <a class="n" href={sciezka(lang, '/') + '?country=' + k.kod}>{kraj(lang, k.kod)}</a></td>
					<td class="k-liczba num">{liczba(k.serwery)}</td>
					<td class="k-liczba num">{liczba(k.gracze)}</td>
				</tr>
			{:else}
				<tr><td colspan="3" class="pusto">{t.kraje.brak}</td></tr>
			{/each}
		</tbody>
	</table>
</div>
