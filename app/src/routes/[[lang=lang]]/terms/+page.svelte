<script lang="ts">
	import Glowa from '#lib/Glowa.svelte';
	import RegulaminPl from '#lib/dokumenty/RegulaminPl.svelte';
	import TermsEn from '#lib/dokumenty/TermsEn.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const pl = $derived(data.lang === 'pl');
</script>

<Glowa
	lang={data.lang}
	origin={data.origin}
	tytul={pl ? 'Regulamin' : 'Terms of service'}
	opis={pl ? 'Zasady korzystania z listy serwerów OTServRank.' : 'Rules for using the OTServRank server list.'}
	sciezkaBez="/terms"
/>

<div class="tekst dokument">
	{#if pl}<RegulaminPl />{:else}<TermsEn />{/if}
</div>
