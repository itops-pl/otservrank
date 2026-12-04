<script lang="ts">
	import Glowa from '#lib/Glowa.svelte';
	import { data as dataTekst, exp, jezyk, kraj, liczba, procent, temu, trwanie, za } from '#lib/format.ts';
	import { sciezka, slownik } from '#lib/i18n.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const lang = $derived(data.lang);
	const t = $derived(slownik(lang));
	const s = $derived(data.s);
	const w = $derived(data.wykres);
	const st = $derived(data.statystyki);
	const adres = $derived(s.host + (s.port !== 7171 ? ':' + s.port : ''));
	const sciezkaBez = $derived('/server/' + s.slug);
	const liczbaAlbo = (n: number | null) => (n === null ? '–' : liczba(n));
	const stawki = $derived(Object.entries(s.rates).filter(([k]) => k in t.serwer.stawka));
	// Linki właściciela: tylko https (pilnuje tego też baza), zawsze z rel dla treści od użytkowników.
	const bezpieczny = (u: string | null) => (u && /^https:\/\//.test(u) ? u : null);
	const strona = $derived(bezpieczny(data.strona));
	const discord = $derived(bezpieczny(data.discord));
	const podpis = $derived(
		[
			st.srednia !== null && st.min !== null && st.max !== null
				? t.serwer.sredniaMinMax(liczba(st.srednia), liczba(st.min), liczba(st.max)) + '.'
				: '',
			st.dostepnosc !== null ? procent(st.dostepnosc, lang) + ' ' + t.serwer.dostepnosc + '.' : '',
			t.serwer.czasUTC
		]
			.filter(Boolean)
			.join(' ')
	);
	const dane = $derived({
		'@context': 'https://schema.org',
		'@type': 'GameServer',
		name: s.name,
		url: data.origin + sciezka(lang, sciezkaBez),
		serverStatus: s.isOnline ? 'https://schema.org/Online' : 'https://schema.org/OfflineTemporarily',
		playersOnline: s.isOnline ? s.players : 0,
		game: { '@type': 'VideoGame', name: 'Open Tibia' }
	});
</script>

<Glowa {lang} origin={data.origin} tytul={t.serwer.tytul(s.name)} opis={t.serwer.meta(s.name, adres)} {sciezkaBez} noindex={data.zakres !== '24h'} {dane} />

<p class="sciezka"><a href={sciezka(lang, '/')}>{t.serwer.powrot}</a> <span aria-hidden="true">/</span> {s.name}</p>

<div class="glowa">
	<h1>{s.name}</h1>
	{#if s.isOnline}<span class="pill on">{t.serwer.online}</span>{:else}<span class="pill off">{t.offline}</span>{/if}
	<span class="mono adres">{adres}</span>
	{#if s.country}<span class="slaby">{kraj(lang, s.country)}</span>{/if}
</div>
{#if !s.isOnline}
	<p class="pod">{s.lastOkAt !== null ? t.ostatnio + ' ' + temu(lang, data.teraz - s.lastOkAt) : t.nigdy}</p>
{/if}

<div class="liczby">
	<div class="karta liczba">
		<div class="et">{t.serwer.graczeTeraz}</div>
		<div class="w num" title={s.bezUnikalnych ? t.bezUnikalnych : undefined}>{s.isOnline ? (s.bezUnikalnych ? '~' : '') + liczba(s.players) : '–'}{#if s.isOnline && s.max}<small>/ {liczba(s.max)}</small>{/if}</div>
	</div>
	<div class="karta liczba">
		<div class="et">{t.serwer.miejsce}</div>
		<div class="w num">{s.rank !== null ? '#' + s.rank : '–'}{#if s.rank !== null}<small>/ {liczba(data.serwerowOnline)}</small>{/if}</div>
	</div>
	<div class="karta liczba">
		<div class="et">{t.serwer.uptime7}</div>
		<div class="w num">{procent(s.uptime7d, lang)}</div>
	</div>
	<div class="karta liczba">
		<div class="et">{t.serwer.rekord}</div>
		<div class="w num">{liczbaAlbo(s.peak)}</div>
		<div class="dop">{t.serwer.rekordOpis}</div>
	</div>
	<div class="karta liczba">
		<div class="et">{t.serwer.glosy}</div>
		<div class="w num">{liczba(s.votes30d)}</div>
		<div class="dop"><a href={sciezka(lang, sciezkaBez + '/vote')}>{t.serwer.glosuj}</a></div>
	</div>
</div>

<div class="uklad">
	<div class="glowna">
		<section class="karta wykres-karta">
			<div class="wykres-glowa">
				<h2>{t.serwer.wykres}</h2>
				<span class="zakresy">
					{#each data.zakresy as z (z)}
						<a class="zak" href={sciezka(lang, sciezkaBez) + (z === '24h' ? '' : '?r=' + z)} aria-current={z === data.zakres ? 'true' : undefined}>{t.serwer.zakres[z]}</a>
					{/each}
				</span>
			</div>
			{#if w.pusty && w.przerwy.length === 0}
				<p class="pusto">{t.serwer.brakDanych}</p>
			{:else}
				<svg class="wykres" viewBox="0 0 {w.w} {w.h}" role="img" aria-label={t.serwer.wykresOpis}>
					{#each w.osY as o (o.y)}
						<line class="siatka" x1={w.x0} x2={w.x1} y1={o.y} y2={o.y} />
						<text class="os" x={w.x0 - 6} y={o.y + 4} text-anchor="end">{o.opis}</text>
					{/each}
					{#each w.osX as o (o.x)}
						<line class="siatka pion" x1={o.x} x2={o.x} y1={w.y0} y2={w.y1} />
						<text class="os" x={o.x} y={w.h - 8} text-anchor="middle">{o.opis}</text>
					{/each}
					{#each w.pola as p, i (i)}<path class="pole" d={p} />{/each}
					{#each w.linie as p, i (i)}<path class="linia" d={p} />{/each}
					{#each w.przerwy as p, i (i)}<rect class="przerwa" x={p.x} y={w.y1 + 1} width={p.w} height="3" />{/each}
				</svg>
				<p class="przypis">{podpis}</p>
			{/if}
		</section>

		{#if data.opis}
			<section class="karta">
				<h2 class="naglowek-karty">{t.serwer.opis}</h2>
				<div class="opis">{data.opis}</div>
			</section>
		{/if}
	</div>

	<aside class="bok">
		<section class="karta">
			<h2>{t.serwer.szczegoly}</h2>
			<table class="dane">
				<tbody>
					<tr><th scope="row">{t.serwer.adres}</th><td class="mono">{adres}</td></tr>
					{#if s.version}<tr><th scope="row">{t.serwer.wersja}</th><td class="num">{s.version}</td></tr>{/if}
					{#if s.software}<tr><th scope="row">{t.serwer.silnik}</th><td>{s.software}</td></tr>{/if}
					{#each stawki as [k, v] (k)}
						<tr><th scope="row">{t.serwer.stawka[k]}</th><td class="num">{exp(v, lang)}</td></tr>
					{/each}
					{#if s.pvp}<tr><th scope="row">{t.serwer.typ}</th><td>{t.pvp[s.pvp] ?? s.pvp}</td></tr>{/if}
					{#if s.map}<tr><th scope="row">{t.serwer.mapa}</th><td>{t.mapa[s.map] ?? s.map}</td></tr>{/if}
					{#if s.country}<tr><th scope="row">{t.serwer.kraj}</th><td>{kraj(lang, s.country)}</td></tr>{/if}
					{#if s.languages.length}<tr><th scope="row">{t.serwer.jezyki}</th><td>{s.languages.map((j) => jezyk(lang, j)).join(', ')}</td></tr>{/if}
					{#if s.android}<tr><th scope="row">{t.serwer.android}</th><td>{t.serwer.tak}</td></tr>{/if}
					{#if s.isOnline && s.uptimeSec !== null}<tr><th scope="row">{t.serwer.dziala}</th><td class="num">{trwanie(s.uptimeSec)}</td></tr>{/if}
					{#if s.launchAt !== null && s.launchAt > data.teraz}<tr><th scope="row">{t.serwer.start}</th><td class="num">{za(s.launchAt - data.teraz)}</td></tr>{/if}
					<tr><th scope="row">{t.serwer.dodany}</th><td class="num">{dataTekst(lang, s.verifiedAt)}</td></tr>
				</tbody>
			</table>
		</section>

		{#if strona || discord}
			<section class="karta">
				<h2>{t.serwer.strona}</h2>
				{#if strona}<div class="li"><a class="obetnij" href={strona} rel="nofollow ugc noopener noreferrer">{strona.replace(/^https:\/\//, '')}</a></div>{/if}
				{#if discord}<div class="li"><a class="obetnij" href={discord} rel="nofollow ugc noopener noreferrer">{t.serwer.discord}</a></div>{/if}
				<p class="przypis">{t.serwer.zewnetrzny}</p>
			</section>
		{/if}
	</aside>
</div>
