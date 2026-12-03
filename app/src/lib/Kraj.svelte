<script lang="ts">
	import { kraj } from './format.ts';
	import type { Lang } from './typy.ts';

	let { kod, lang }: { kod: string | null; lang: Lang } = $props();
</script>

{#if kod}<abbr class="kraj" title={kraj(lang, kod)}>{kod}</abbr>{/if}
