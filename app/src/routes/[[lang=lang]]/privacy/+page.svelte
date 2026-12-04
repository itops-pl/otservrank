<script lang="ts">
	import Glowa from '#lib/Glowa.svelte';
	import PolitykaPl from '#lib/dokumenty/PolitykaPl.svelte';
	import PrivacyEn from '#lib/dokumenty/PrivacyEn.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const pl = $derived(data.lang === 'pl');
</script>

<Glowa
	lang={data.lang}
	origin={data.origin}
	tytul={pl ? 'Polityka prywatności' : 'Privacy policy'}
	opis={pl ? 'Jakie dane zbiera OTServRank, po co i jak długo je przechowuje.' : 'What data OTServRank collects, why, and for how long.'}
	sciezkaBez="/privacy"
/>

<div class="tekst dokument">
	{#if pl}<PolitykaPl />{:else}<PrivacyEn />{/if}
</div>
