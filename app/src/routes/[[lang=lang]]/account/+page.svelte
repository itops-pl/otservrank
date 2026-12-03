<script lang="ts">
	import Glowa from '#lib/Glowa.svelte';
	import { data as dataTekst, liczba } from '#lib/format.ts';
	import { sciezka, slownik } from '#lib/i18n.ts';
	import { slownikKonta } from '#lib/i18n-konto.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const lang = $derived(data.lang);
	const t = $derived(slownikKonta(lang));
	const s = $derived(slownik(lang));
</script>

<Glowa {lang} origin={data.origin} tytul={t.panel.tytul} opis={t.panel.tytul} sciezkaBez="/account" noindex />

<div class="tytul">
	<h1>{t.panel.tytul}</h1>
	<span class="stan">{t.panel.zalogowany} <b>{data.konto.email}</b></span>
</div>

{#if data.ok === 'haslo'}<p class="uwaga dobra" role="status">{t.panel.hasloZmienione}</p>{/if}
{#if data.ok === 'usunieto'}<p class="uwaga dobra" role="status">{t.wpis.usun.usunieto}</p>{/if}

<div class="uklad">
	<div class="glowna">
		<div class="karta tabela">
			<table>
				<thead>
					<tr>
						<th>{t.panel.kol.serwer}</th>
						<th class="k-stan">{t.panel.kol.stan}</th>
						<th class="k-liczba">{t.panel.kol.gracze}</th>
						<th class="k-kiedy">{t.panel.kol.dodany}</th>
					</tr>
				</thead>
				<tbody>
					{#each data.wpisy as w (w.id)}
						<tr class="r">
							<td>
								<div class="nazwa"><a class="n" href={sciezka(lang, `/account/server/${w.id}`)}>{w.name}</a></div>
								<div class="pod mono">{w.host}{w.port === 7171 ? '' : ':' + w.port}</div>
							</td>
							<td class="k-stan">
								<span class="pill {w.status === 'verified' ? 'on' : w.status === 'banned' ? 'off' : 'czeka'}">
									{w.status === 'pending' && w.bylZweryfikowany ? t.panel.stracil : t.panel.stan[w.status]}
								</span>
							</td>
							<td class="k-liczba num">
								{#if w.status === 'verified' && w.lastOkAt !== null && data.teraz - w.lastOkAt < 20 * 60_000}
									{liczba(w.unique ?? w.online ?? 0)}
								{:else if w.status === 'verified'}
									<span class="offline">{s.offline}</span>
								{:else}
									<span class="slaby">–</span>
								{/if}
							</td>
							<td class="k-kiedy num">{dataTekst(lang, w.createdAt)}</td>
						</tr>
					{:else}
						<tr><td class="pusto" colspan="4">{t.panel.brak}</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
		<p class="pod-tabela">
			<a class="guzik" href={sciezka(lang, '/account/add')}>{t.panel.dodaj}</a>
			<span class="przypis">{t.panel.limity(data.limity.oczekujace, data.limity.razem)}</span>
		</p>
	</div>

	<aside class="bok">
		<section class="karta">
			<h2>{t.panel.zmienHaslo}</h2>
			{#if form?.blad}<p class="uwaga zla" role="alert">{t.bledy[form.blad]}</p>{/if}
			<form class="formularz" method="post" action="?/password">
				<input class="ukryty" type="email" name="email" autocomplete="username" value={data.konto.email} readonly tabindex="-1" aria-hidden="true" />
				<label class="pole">
					<span>{t.panel.obecne}</span>
					<input type="password" name="current" autocomplete="current-password" maxlength="256" required />
				</label>
				<label class="pole">
					<span>{t.panel.nowe}</span>
					<input type="password" name="password" autocomplete="new-password" minlength="10" maxlength="128" required />
					<small>{t.hasloWymogi}</small>
				</label>
				<label class="pole">
					<span>{t.haslo2}</span>
					<input type="password" name="password2" autocomplete="new-password" minlength="10" maxlength="128" required />
				</label>
				<button class="guzik drugi" type="submit">{t.panel.zapisz}</button>
			</form>
		</section>
		<section class="karta">
			<form method="post" action="?/logout">
				<button class="guzik drugi" type="submit">{t.panel.wyloguj}</button>
			</form>
			{#if data.konto.admin}<p class="odstep"><a href={sciezka(lang, '/admin')}>{t.panel.admin}</a></p>{/if}
		</section>
	</aside>
</div>
