<script lang="ts">
	import { FIRMA, daneFirmyGotowe } from '#lib/firma.ts';
	import type { Lang } from '#lib/typy.ts';

	let { lang }: { lang: Lang } = $props();
	const pl = $derived(lang === 'pl');
</script>

{#if daneFirmyGotowe()}
	<p class="firma">
		{FIRMA.nazwa}<br />
		{FIRMA.adres}<br />
		NIP {FIRMA.nip}{#if FIRMA.regon}, REGON {FIRMA.regon}{/if}{#if FIRMA.krs}, KRS {FIRMA.krs}{/if}
	</p>
{:else}
	<p class="firma uwaga">
		{pl
			? 'Pełne dane usługodawcy (nazwa, adres, NIP) uzupełnimy tutaj przed oficjalnym startem serwisu.'
			: 'The full details of the service provider (name, address, tax number) will be added here before the official launch.'}
	</p>
{/if}
