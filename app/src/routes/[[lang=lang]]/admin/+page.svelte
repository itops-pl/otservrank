<script lang="ts">
	import { data as dataTekst } from '#lib/format.ts';
	import { sciezka } from '#lib/i18n.ts';
	import { slownikKonta } from '#lib/i18n-konto.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const lang = $derived(data.lang);
	const t = $derived(slownikKonta(lang));
	const a = $derived(t.admin);
	const tu = $derived(sciezka(lang, '/admin'));
	const godzina = (ms: number) => new Date(ms).toISOString().slice(0, 16).replace('T', ' ');
</script>

<svelte:head>
	<title>{a.tytul} | OTServRank</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="tytul"><h1>{a.tytul}</h1></div>

{#if form && 'wykonano' in form}<p class="uwaga dobra" role="status">{a.wykonano}</p>{/if}
{#if form && 'nieudane' in form}<p class="uwaga zla" role="alert">{a.nieudane}</p>{/if}
{#if form && 'link' in form && form.link}
	<div class="uwaga" role="status">
		<p>{a.linkGotowy(form.linkDla ?? '')}</p>
		<p><code class="kod">{form.link}</code></p>
	</div>
{/if}

{#if data.flagi.length}
	<section class="blok">
		<h2 class="naglowek-bloku">{a.flagi}</h2>
		<p class="drobne">{a.flagiOpis}</p>
		<div class="karta tabela">
			<table>
				<thead>
					<tr><th>{a.kol.serwer}</th><th>{a.kol.co}</th><th>{a.kol.szczegoly}</th><th class="k-kiedy">{a.kol.kiedy}</th><th></th></tr>
				</thead>
				<tbody>
					{#each data.flagi as f (f.serverId + f.kind)}
						<tr class="r">
							<td><a class="n" href={sciezka(lang, `/admin/server/${f.serverId}`)}>{f.name}</a> <a class="slaby" href={sciezka(lang, `/server/${f.slug}`)}>↗</a></td>
							<td>{a.rodzajFlagi[f.kind]}</td>
							<td class="drobne">{f.detail}</td>
							<td class="k-kiedy num">{godzina(f.firstSeen)}</td>
							<td>
								<form method="post" action="?/flag">
									<input type="hidden" name="id" value={f.serverId} />
									<input type="hidden" name="kind" value={f.kind} />
									<button class="guzik drugi maly" type="submit">{a.sprawdzone}</button>
								</form>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>
{/if}

<section class="blok">
	<h2 class="naglowek-bloku">{a.wpisy}</h2>
	<div class="zakladki">
		<a class="zak" href={tu} aria-current={data.stan === null ? 'page' : undefined}>{a.wszystkie}</a>
		{#each data.stany as s (s)}
			<a class="zak" href={`${tu}?s=${s}`} aria-current={data.stan === s ? 'page' : undefined}>{s} {data.liczniki[s] ?? 0}</a>
		{/each}
	</div>
	<div class="karta tabela">
		<table>
			<thead>
				<tr><th>{a.kol.serwer}</th><th>{a.kol.wlasciciel}</th><th class="k-stan">{a.kol.stan}</th><th class="k-kiedy">{a.kol.dodany}</th></tr>
			</thead>
			<tbody>
				{#each data.wpisy as w (w.id)}
					<tr class="r">
						<td>
							<div class="nazwa"><a class="n" href={sciezka(lang, `/admin/server/${w.id}`)}>{w.name}</a></div>
							<div class="pod mono">{w.host}:{w.port}</div>
						</td>
						<td>{w.wlasciciel ?? a.bezWlasciciela}</td>
						<td class="k-stan"><span class="pill {w.status === 'verified' ? 'on' : w.status === 'banned' ? 'off' : 'czeka'}">{w.status}</span></td>
						<td class="k-kiedy num">{dataTekst(lang, w.createdAt)}</td>
					</tr>
				{:else}
					<tr><td class="pusto" colspan="4">{a.brak}</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>

<section class="blok">
	<h2 class="naglowek-bloku">{a.konta}</h2>
	<form class="w-linii" method="get" action={tu}>
		<label class="ukryty" for="q-konta">{a.szukaj}</label>
		<input id="q-konta" class="pole-w-linii" type="search" name="q" maxlength="64" value={data.q} placeholder={a.szukaj} />
	</form>
	<div class="karta tabela">
		<table>
			<thead>
				<tr><th class="k-nr">#</th><th>{a.kol.email}</th><th class="k-liczba">{a.kol.wpisy}</th><th class="k-kiedy">{a.kol.dodany}</th><th class="k-kiedy">{a.kol.logowanie}</th><th class="k-akcje"></th></tr>
			</thead>
			<tbody>
				{#each data.konta as k (k.id)}
					<tr class="r">
						<td class="k-nr num">{k.id}</td>
						<td>
							{k.email}
							{#if k.admin}<span class="tag">{a.adminem}</span>{/if}
							{#if k.zablokowane}<span class="tag zle">{a.zablokowane}</span>{/if}
						</td>
						<td class="k-liczba num">{k.wpisy}</td>
						<td class="k-kiedy num">{dataTekst(lang, k.createdAt)}</td>
						<td class="k-kiedy num">{k.lastLoginAt ? dataTekst(lang, k.lastLoginAt) : '–'}</td>
						<td class="k-akcje">
							{#if !k.admin}
								<form class="w-linii" method="post">
									<input type="hidden" name="id" value={k.id} />
									<button class="guzik maly drugi" type="submit" formaction="?/link">{a.link}</button>
									{#if k.zablokowane}
										<button class="guzik maly drugi" type="submit" formaction="?/unblock">{a.odblokuj}</button>
									{:else}
										<button class="guzik maly grozny" type="submit" formaction="?/block">{a.zablokuj}</button>
									{/if}
								</form>
							{/if}
						</td>
					</tr>
				{:else}
					<tr><td class="pusto" colspan="6">{a.brak}</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>

<section class="blok">
	<h2 class="naglowek-bloku">{a.dziennik}</h2>
	<div class="karta tabela">
		<table>
			<thead>
				<tr><th class="k-czas">{a.kol.kiedy}</th><th class="k-co">{a.kol.co}</th><th>{a.kol.kto}</th><th>{a.kol.szczegoly}</th></tr>
			</thead>
			<tbody>
				{#each data.zdarzenia as z, i (i)}
					<tr>
						<td class="k-czas num">{godzina(z.at)}</td>
						<td class="k-co mono">{z.kind}</td>
						<td>{z.email ?? '–'}</td>
						<td>{z.serverId ? `#${z.serverId} ` : ''}{z.detail ?? ''}</td>
					</tr>
				{:else}
					<tr><td class="pusto" colspan="4">{a.brak}</td></tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>
