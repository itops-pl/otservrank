<script lang="ts">
	import { jezyk, kraj } from './format.ts';
	import { slownik } from './i18n.ts';
	import { slownikKonta } from './i18n-konto.ts';
	import type { Lang } from './typy.ts';
	import { JEZYKI, KRAJE, MAKS_OPIS, TYPY_MAPY, TYPY_PVP } from './wpis.ts';
	import type { BladPola, PolaWpisu } from './wpis.ts';

	interface Props {
		lang: Lang;
		pola: PolaWpisu;
		bledy: BladPola[];
	}
	let { lang, pola, bledy }: Props = $props();

	const t = $derived(slownikKonta(lang).wpis);
	const s = $derived(slownik(lang));
	const kraje = $derived(
		KRAJE.map((k) => ({ k, n: kraj(lang, k) })).sort((a, b) => a.n.localeCompare(b.n, lang))
	);
	const zly = (b: BladPola) => bledy.includes(b);
</script>

<label class="pole">
	<span>{t.nazwa}</span>
	<input type="text" name="name" maxlength="64" required value={pola.name} aria-invalid={zly('nazwa') ? 'true' : undefined} />
	{#if zly('nazwa')}<small class="zle">{t.bledy.nazwa}</small>{/if}
</label>

<div class="dwa">
	<label class="pole">
		<span>{t.typ}</span>
		<select name="pvp">
			<option value="">{t.nieWybrano}</option>
			{#each TYPY_PVP as p (p)}<option value={p} selected={pola.pvp === p}>{s.pvp[p]}</option>{/each}
		</select>
	</label>
	<label class="pole">
		<span>{t.mapa}</span>
		<select name="map">
			<option value="">{t.nieWybrano}</option>
			{#each TYPY_MAPY as m (m)}<option value={m} selected={pola.map === m}>{s.mapa[m]}</option>{/each}
		</select>
	</label>
</div>

<div class="dwa">
	<label class="pole">
		<span>{t.kraj}</span>
		<select name="country" aria-invalid={zly('kraj') ? 'true' : undefined}>
			<option value="">{t.nieWybrano}</option>
			{#each kraje as k (k.k)}<option value={k.k} selected={pola.country === k.k}>{k.n}</option>{/each}
		</select>
		{#if zly('kraj')}<small class="zle">{t.bledy.kraj}</small>{/if}
	</label>
	<label class="pole">
		<span>{t.start}</span>
		<input type="datetime-local" name="launch" value={pola.launch} aria-invalid={zly('start') ? 'true' : undefined} />
		{#if zly('start')}<small class="zle">{t.bledy.start}</small>{:else}<small>{t.startPodp}</small>{/if}
	</label>
</div>

<fieldset class="pole">
	<legend>{t.jezyki}</legend>
	<div class="wybory">
		{#each JEZYKI as j (j)}
			<label><input type="checkbox" name="languages" value={j} checked={pola.languages.includes(j)} /> {jezyk(lang, j)}</label>
		{/each}
	</div>
</fieldset>

<div class="dwa">
	<label class="pole">
		<span>{t.strona}</span>
		<input type="url" name="website" maxlength="200" placeholder="https://" value={pola.website} aria-invalid={zly('strona') ? 'true' : undefined} />
		{#if zly('strona')}<small class="zle">{t.bledy.strona}</small>{:else}<small>{t.stronaPodp}</small>{/if}
	</label>
	<label class="pole">
		<span>{t.discord}</span>
		<input type="url" name="discord" maxlength="64" placeholder="https://discord.gg/" value={pola.discord} aria-invalid={zly('discord') ? 'true' : undefined} />
		{#if zly('discord')}<small class="zle">{t.bledy.discord}</small>{:else}<small>{t.discordPodp}</small>{/if}
	</label>
</div>

<label class="wybor"><input type="checkbox" name="android" checked={pola.android} /> {t.android}</label>

<label class="pole">
	<span>{t.opis}</span>
	<textarea name="description" rows="7" maxlength={MAKS_OPIS} aria-invalid={zly('opis') ? 'true' : undefined}>{pola.description}</textarea>
	{#if zly('opis')}<small class="zle">{t.bledy.opis}</small>{:else}<small>{t.opisPodp}</small>{/if}
</label>
