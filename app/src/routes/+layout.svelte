<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { KONTAKT, sciezka, slownik, wInnymJezyku } from '#lib/i18n.ts';
	import { slownikKonta } from '#lib/i18n-konto.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const lang = $derived(data.lang);
	const t = $derived(slownik(lang));
	const bez = $derived(wInnymJezyku(page.url.pathname, 'en'));
	const q = $derived((page.url.searchParams.get('q') ?? '').slice(0, 64));
	const menu = $derived([
		{ href: '/', opis: t.menu.ranking, tu: bez === '/' || bez.startsWith('/server/') },
		{ href: '/new', opis: t.menu.nowe, tu: bez === '/new' },
		{ href: '/soon', opis: t.menu.wkrotce, tu: bez === '/soon' },
		{ href: '/countries', opis: t.menu.kraje, tu: bez === '/countries' },
		{ href: '/help', opis: t.menu.pomoc, tu: bez === '/help' }
	]);
</script>

<header class="pasek">
	<div class="pasek-srodek">
		<a class="logo" href={sciezka(lang, '/')} aria-label="OTServRank">
			<img src="/static/logo.svg?v=h4" width="173" height="40" alt="OTServRank" />
		</a>
		<nav class="menu" aria-label={t.menuOpis}>
			{#each menu as m (m.href)}
				<a href={sciezka(lang, m.href)} aria-current={m.tu ? 'page' : undefined}>{m.opis}</a>
			{/each}
		</nav>
		<form class="szukaj" role="search" method="get" action={sciezka(lang, '/')}>
			<label class="ukryty" for="szukaj">{t.szukaj}</label>
			<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
				<circle cx="7" cy="7" r="5" fill="none" stroke="#8d949e" stroke-width="1.6" />
				<path d="M11 11l3.5 3.5" stroke="#8d949e" stroke-width="1.6" />
			</svg>
			<input id="szukaj" type="search" name="q" maxlength="64" value={q} placeholder={t.szukajPodpowiedz} />
		</form>
		<div class="prawa">
			<span class="jezyk">
				<a href={wInnymJezyku(page.url.pathname, 'pl') + page.url.search} hreflang="pl" lang="pl" aria-current={lang === 'pl' ? 'true' : undefined}>PL</a>
				<span>/</span>
				<a href={wInnymJezyku(page.url.pathname, 'en') + page.url.search} hreflang="en" lang="en" aria-current={lang === 'en' ? 'true' : undefined}>EN</a>
			</span>
			<a class="konto" href={sciezka(lang, '/account')} aria-current={bez === '/account' || bez.startsWith('/account/') || bez === '/login' || bez === '/register' ? 'page' : undefined}>{slownikKonta(lang).konto}</a>
			<a class="przycisk" href={sciezka(lang, '/account/add')}>{t.dodaj}</a>
		</div>
	</div>
</header>

<main class="srodek">
	{@render children()}
</main>

<footer class="stopka">
	<div class="stopka-srodek">
		<img class="przygaszone" src="/static/logo.svg?v=h4" width="95" height="22" alt="OTServRank" />
		<span>{t.stopka}</span>
		<span class="prawo">
			<a href={sciezka(lang, '/help')}>{t.menu.pomoc}</a>
			<a href="/bot">{t.stopkaBot}</a>
			<a href={'mailto:' + KONTAKT}>{t.stopkaKontakt}</a>
			<a href={sciezka(lang, '/terms')}>{t.stopkaRegulamin}</a>
			<a href={sciezka(lang, '/privacy')}>{t.stopkaPrywatnosc}</a>
		</span>
	</div>
</footer>
