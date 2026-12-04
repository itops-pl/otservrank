<script lang="ts">
	import Bok from './Bok.svelte';
	import Glowa from './Glowa.svelte';
	import Kraj from './Kraj.svelte';
	import { exp, liczba, procent, temu, za } from './format.ts';
	import { adresListy, EXP, MAPY, NA_STRONE, PVP, stronicowanie, type Filtry } from './filtry.ts';
	import { kraj } from './format.ts';
	import { sciezka, slownik } from './i18n.ts';
	import type { DaneListy, Opcja } from './server/lista.ts';
	import type { Lang } from './typy.ts';

	let { d, lang, origin }: { d: DaneListy; lang: Lang; origin: string } = $props();

	const t = $derived(slownik(lang));
	const f = $derived(d.filtry);
	const sciezkaBez = $derived(d.tryb === 'ranking' ? '/' : d.tryb === 'nowe' ? '/new' : '/soon');
	const baza = $derived(sciezka(lang, sciezkaBez));
	const adres = (zmiany: Partial<Filtry>) => adresListy(baza, f, zmiany);
	const serwer = (slug: string) => sciezka(lang, '/server/' + slug);

	const tytul = $derived.by(() => {
		if (d.tryb === 'ranking' && f.v) return lang === 'pl' ? `Serwery Open Tibia ${f.v}` : `Open Tibia ${f.v} servers`;
		if (d.tryb === 'ranking' && f.country) {
			return lang === 'pl' ? `Serwery Open Tibia: ${kraj(lang, f.country)}` : `Open Tibia servers: ${kraj(lang, f.country)}`;
		}
		return t.tytul[d.tryb];
	});
	// Adres kanoniczny: bez wyszukiwania i sortowania.
	const kanoniczny = $derived(adresListy('', { ...f, q: null, sort: 'players' }, { p: f.p }));
	const aktywne = $derived(Boolean(f.v || f.pvp || f.country || f.map || f.exp || f.q));
	const od = $derived((d.strona - 1) * NA_STRONE);
	const opoznione = $derived(d.sprawdzono === null || d.teraz - d.sprawdzono > 20 * 60_000);

	type Klucz = 'pvp' | 'country' | 'exp' | 'map';
	const kolejnosc: Record<Klucz, readonly string[] | null> = { pvp: PVP, country: null, exp: EXP, map: MAPY };

	function opcje(k: Klucz): Opcja[] {
		const lista = d.opcje[k];
		const wzor = kolejnosc[k];
		if (!wzor) return lista;
		return [...lista].sort((a, b) => wzor.indexOf(a.wartosc) - wzor.indexOf(b.wartosc));
	}
	function nazwa(k: Klucz, w: string): string {
		if (k === 'pvp') return t.pvp[w] ?? w;
		if (k === 'map') return t.mapa[w] ?? w;
		if (k === 'exp') return t.expZakres[w] ?? w;
		return kraj(lang, w);
	}
	function klasaUptime(u: number | null): string {
		if (u === null) return 'slaby';
		return u >= 0.99 ? 'dobrze' : u < 0.9 ? 'zle' : '';
	}
	const dane = $derived(
		d.tryb === 'ranking' && !aktywne && d.strona === 1
			? {
					'@context': 'https://schema.org',
					'@type': 'WebSite',
					name: 'OTServRank',
					url: origin + sciezka(lang, '/'),
					inLanguage: lang
				}
			: undefined
	);
</script>

<Glowa {lang} {origin} {tytul} opis={t.opis[d.tryb]} {sciezkaBez} zapytanie={kanoniczny} noindex={Boolean(f.q) || f.sort !== 'players'} {dane} />

<div class="tytul">
	<h1>{tytul}</h1>
	<span class="stan num">
		<span class="kropka"></span><b>{liczba(d.onlineIle)}</b> {t.serwerowOnline(d.onlineIle)} · <b>{liczba(d.graczyRazem)}</b> {t.graczy(d.graczyRazem)}
	</span>
	<span class="akt num">
		{#if d.sprawdzono !== null}{t.aktualizacja} {temu(lang, d.teraz - d.sprawdzono)}{/if}{#if opoznione}{d.sprawdzono !== null ? ' · ' : ''}<span class="zle">{t.daneOpoznione}</span>{/if}
	</span>
</div>

<div class="uklad">
	<div class="glowna">
		<div class="zakladki">
			<a class="zak" href={adres({ v: null })} aria-current={f.v === null ? 'true' : undefined}>{t.wszystkie}</a>
			{#each d.wersje as w (w.wartosc)}
				<a class="zak num" href={adres({ v: w.wartosc })} aria-current={f.v === w.wartosc ? 'true' : undefined}>{w.wartosc}</a>
			{/each}
			<span class="filtry">
				{#each ['pvp', 'country', 'exp', 'map'] as const as k (k)}
					{#if d.opcje[k].length}
						<details class={['filtr', f[k] ? 'aktywny' : '']}>
							<summary class="ctl">{t.filtry[k]}{f[k] ? ': ' + nazwa(k, f[k] as string) : ''} <span aria-hidden="true">▾</span></summary>
							<div class="lista">
								<a href={adres({ [k]: null })} aria-current={f[k] === null ? 'true' : undefined}><span>{t.dowolny}</span></a>
								{#each opcje(k) as o (o.wartosc)}
									<a href={adres({ [k]: o.wartosc })} aria-current={f[k] === o.wartosc ? 'true' : undefined}><span>{nazwa(k, o.wartosc)}</span><span class="num slaby">{o.ile}</span></a>
								{/each}
							</div>
						</details>
					{/if}
				{/each}
			</span>
		</div>

		{#if f.q}
			<p class="wyniki">{t.wynikiDla} <b>{f.q}</b> · <a href={adres({ q: null })}>{t.wyczysc}</a></p>
		{:else if aktywne}
			<p class="wyniki"><a href={baza}>{t.wyczysc}</a></p>
		{/if}

		<div class="karta tabela">
			<table>
				<thead>
					<tr>
						<th scope="col" class="k-nr">#</th>
						<th scope="col">{t.kol.serwer}</th>
						<th scope="col" class="k-gr">
							{#if d.tryb === 'ranking'}<a href={adres({ sort: 'players' })} class={f.sort === 'players' ? 'sort' : 'n'}>{t.kol.gracze}{f.sort === 'players' ? ' ↓' : ''}</a>{:else}{t.kol.gracze}{/if}
						</th>
						{#if d.tryb === 'ranking'}
							<th scope="col" class="k-up"><a href={adres({ sort: 'uptime' })} class={f.sort === 'uptime' ? 'sort' : 'n'} title={t.uptimeOpis}>{t.kol.uptime}{f.sort === 'uptime' ? ' ↓' : ''}</a></th>
							<th scope="col" class="k-gl"><a href={adres({ sort: 'votes' })} class={f.sort === 'votes' ? 'sort' : 'n'} title={t.glosyOpis}>{t.kol.glosy}{f.sort === 'votes' ? ' ↓' : ''}</a></th>
						{:else if d.tryb === 'nowe'}
							<th scope="col" class="k-kiedy">{t.kol.dodany}</th>
						{:else}
							<th scope="col" class="k-kiedy">{t.kol.start}</th>
						{/if}
						<th scope="col" class="k-exp">{t.kol.exp}</th>
						<th scope="col" class="k-typ">{t.kol.typ}</th>
						<th scope="col" class="k-wer">{t.kol.wersja}</th>
					</tr>
				</thead>
				<tbody>
					{#each d.wiersze as w, i (w.s.id)}
						{@const s = w.s}
						<tr class={['r', s.isOnline ? '' : 'off']}>
							<td class={['k-nr', 'num', w.nr !== null && w.nr <= 3 ? 'top' : '']}>{w.nr ?? (d.tryb === 'ranking' ? '–' : od + i + 1)}</td>
							<td>
								<div class="nazwa"><a class="n" href={serwer(s.slug)}>{s.name}</a></div>
								<div class="pod"><Kraj kod={s.country} {lang} /> <span class="mono">{s.host}{s.port !== 7171 ? ':' + s.port : ''}</span></div>
							</td>
							<td class="k-gr num gracze">
								{#if s.isOnline}
									<div><b title={s.bezUnikalnych ? t.bezUnikalnych : undefined}>{s.bezUnikalnych ? '~' : ''}{liczba(s.players)}</b>{#if s.max}<small>/ {liczba(s.max)}</small>{/if}</div>
									<svg class="wyp" viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true"><rect width={s.max ? Math.min(100, Math.round((s.players / s.max) * 100)) : 0} height="3" /></svg>
								{:else}
									<div class="offline">{t.offline}</div>
									<div class="pod">{s.lastOkAt !== null ? temu(lang, d.teraz - s.lastOkAt) : t.nigdy}</div>
								{/if}
							</td>
							{#if d.tryb === 'ranking'}
								<td class={['k-up', 'num', klasaUptime(s.uptime7d)]}>{procent(s.uptime7d, lang)}</td>
								<td class="k-gl num">{s.votes30d ? liczba(s.votes30d) : '–'}</td>
							{:else if d.tryb === 'nowe'}
								<td class="k-kiedy num">{temu(lang, d.teraz - s.verifiedAt)}</td>
							{:else}
								<td class="k-kiedy num">{za((s.launchAt ?? 0) - d.teraz)}</td>
							{/if}
							<td class="k-exp num">{exp(s.exp, lang)}</td>
							<td class="k-typ">{#if s.pvp}<span class="tag">{t.pvp[s.pvp] ?? s.pvp}</span>{:else}<span class="slaby">–</span>{/if}</td>
							<td class="k-wer num">{s.version ?? '–'}</td>
						</tr>
					{:else}
						<tr><td colspan={d.tryb === 'ranking' ? 8 : 7} class="pusto">{#if f.q}{t.brak.szukaj} <b>{f.q}</b>.{:else if aktywne}{t.brak.ranking}{:else}{t.brak[d.tryb]}{/if}</td></tr>
					{/each}
				</tbody>
			</table>
		</div>

		{#if d.razem > 0}
			<nav class="strony num" aria-label={t.strony}>
				{#if d.stron > 1}
					{#if d.strona > 1}<a href={adres({ p: d.strona - 1 })} rel="prev" aria-label={t.poprzednia}>‹</a>{/if}
					{#each stronicowanie(d.strona, d.stron) as n, i (i)}
						{#if n === 0}<span class="kropki">…</span>{:else}<a href={adres({ p: n })} aria-current={n === d.strona ? 'page' : undefined}>{n}</a>{/if}
					{/each}
					{#if d.strona < d.stron}<a href={adres({ p: d.strona + 1 })} rel="next" aria-label={t.nastepna}>›</a>{/if}
				{/if}
				<span class="ile">{liczba(od + 1)}–{liczba(od + d.wiersze.length)} {t.z} {liczba(d.razem)}</span>
			</nav>
		{/if}
		<p class="przypis">{t.stopkaListy} <a href={sciezka(lang, '/help') + '#count'}>{t.jakLiczymy}</a>.</p>
	</div>

	<Bok {d} {lang} />
</div>
