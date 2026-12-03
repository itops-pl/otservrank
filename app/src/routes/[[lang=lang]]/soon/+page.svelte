<script lang="ts">
	import Lista from '#lib/Lista.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<Lista d={data} lang={data.lang} origin={data.origin} />
