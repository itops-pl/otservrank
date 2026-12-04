// Test kont na żywej aplikacji z próbną bazą (uruchamia go skrypty/test-strony.sh).
// FAZA=1: rejestracja, logowanie, dodawanie i zmiana wpisów, dostęp do cudzych wpisów.
// Między fazami skrypt udaje pollera (zatwierdza wpis w bazie) i nadaje jednemu kontu prawa admina.
// FAZA=2: wpis zweryfikowany, panel admina, blokady, link do hasła.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { czysty } from './wspolne.ts';

const BAZA = process.env.BAZA ?? 'http://127.0.0.1:3000';
const FAZA = process.env.FAZA ?? '1';
const ORIGIN = 'https://otservrank.com';
const WYJSCIE = process.env.WYJSCIE ?? '';

const A = 'a-etap4@otservrank-test.net';
const B = 'b-etap4@otservrank-test.net';
const ADMIN = 'admin-etap4@otservrank-test.net';
const HASLO = 'haslo-testowe-etap4';
const HASLO_ADMINA = 'haslo-admina-etap4';
const NOWE_HASLO = 'nowe-haslo-po-linku';
const HOST1 = 'proba1.otservrank-test.net';

type Pola = Record<string, string | string[]>;

/** Gość z własnym adresem IP i własnymi ciasteczkami. */
class Gosc {
	ciastko = '';
	readonly ip: string;
	constructor(ip: string) {
		this.ip = ip;
	}

	async daj(sciezka: string, init: RequestInit = {}) {
		const naglowki = new Headers(init.headers);
		naglowki.set('x-real-ip', this.ip);
		// Jak przeglądarka: prosimy o stronę HTML (bez tego SvelteKit odpowiada na formularz danymi JSON).
		if (!naglowki.has('accept')) naglowki.set('accept', 'text/html,application/xhtml+xml');
		if (this.ciastko) naglowki.set('cookie', this.ciastko);
		const r = await fetch(BAZA + sciezka, { redirect: 'manual', ...init, headers: naglowki });
		for (const c of r.headers.getSetCookie()) {
			const [para] = c.split(';');
			const wartosc = para.slice(para.indexOf('=') + 1);
			this.ciastko = wartosc === '' || /max-age=0/i.test(c) ? '' : para;
		}
		return { r, t: await r.text(), cel: r.headers.get('location') ?? '' };
	}

	wyslij(sciezka: string, pola: Pola, origin: string | null = ORIGIN) {
		// Rejestracja: akceptacja regulaminu i token udawanego Turnstile, chyba że test podaje własne.
		if (/^(?:\/pl)?\/register$/.test(sciezka)) pola = { terms: '1', 'cf-turnstile-response': 'dobry-register', ...pola };
		const body = new URLSearchParams();
		for (const [k, w] of Object.entries(pola)) for (const x of Array.isArray(w) ? w : [w]) body.append(k, x);
		const headers: Record<string, string> = { 'content-type': 'application/x-www-form-urlencoded' };
		if (origin) headers.origin = origin;
		return this.daj(sciezka, { method: 'POST', body, headers });
	}

	async zaloguj(email: string, haslo: string) {
		const w = await this.wyslij('/login', { email, password: haslo });
		assert.equal(w.r.status, 303, `logowanie ${email}: ${w.r.status}`);
		return w;
	}
}

// Fazy uruchamiają się osobno, ale aplikacja pamięta limity między nimi: każda faza ma własną pulę adresów.
let nrIp = FAZA === '2' ? 150 : 10;
const nowyGosc = () => new Gosc(`198.51.100.${nrIp++}`);

const wpis = (nazwa: string, host: string, inne: Pola = {}): Pola => ({ name: nazwa, host, port: '7171', ...inne });
const idZAdresu = (cel: string) => Number(/\/account\/server\/(\d+)$/.exec(cel)?.[1]);

if (FAZA === '1') {
	test('strony logowania i rejestracji, dostęp bez konta', async () => {
		const g = nowyGosc();
		for (const s of ['/login', '/pl/login', '/register', '/pl/register']) {
			const { r, t } = await g.daj(s);
			assert.equal(r.status, 200, s);
			assert.equal(r.headers.get('cache-control'), 'no-store', s);
			assert.equal(r.headers.get('x-robots-tag'), 'noindex', s);
			czysty(t, s);
		}
		assert.match((await g.daj('/pl/login')).t, /<h1[^>]*>Logowanie<\/h1>/);
		assert.equal((await g.daj('/account')).cel, '/login?next=%2Faccount');
		assert.equal((await g.daj('/pl/account/add')).cel, '/pl/login?next=%2Fpl%2Faccount%2Fadd');
		assert.equal((await g.daj('/account/server/1')).r.status, 303);
		assert.equal((await g.daj('/admin')).r.status, 404);
		assert.equal((await g.daj('/pl/admin/server/1')).r.status, 404);
		assert.equal((await g.daj('/account/server/abc')).r.status, 404);
		assert.equal((await g.daj('/account/server/0')).r.status, 404);
		const link = await g.daj('/account/password/' + 'A'.repeat(43));
		assert.equal(link.r.status, 200);
		assert.match(link.t, /no longer valid/);
		assert.equal((await g.daj('/account/password/za-krotki')).r.status, 404);
		assert.equal((await g.wyslij('/account/add', wpis('Bez konta', HOST1))).r.status, 303, 'dodawanie bez konta');
		assert.equal((await g.wyslij('/admin?/block', { id: '1' })).r.status, 404, 'admin bez konta');
	});

	test('rejestracja', async () => {
		const g = nowyGosc();
		const dobre = { email: A, password: HASLO, password2: HASLO, website: '' };
		assert.equal((await g.wyslij('/register', dobre, null)).r.status, 403, 'bez nagłówka Origin');
		assert.equal((await g.wyslij('/register', dobre, 'https://zly.example')).r.status, 403, 'z obcej strony');

		const krotkie = await g.wyslij('/register', { ...dobre, password: 'krotkie', password2: 'krotkie' });
		assert.equal(krotkie.r.status, 400);
		assert.match(krotkie.t, /at least 10 characters/);
		assert.match(krotkie.t, new RegExp(`value="${A}"`), 'adres wraca do formularza');
		assert.ok(!krotkie.t.includes('krotkie"'), 'hasło nie wraca do formularza');
		assert.equal((await g.wyslij('/register', { ...dobre, password2: HASLO + 'x' })).r.status, 400);
		assert.equal((await g.wyslij('/register', { ...dobre, email: 'to-nie-adres' })).r.status, 400);
		assert.equal((await g.wyslij('/register', { ...dobre, password: A, password2: A })).r.status, 400);
		assert.equal((await g.wyslij('/register', { ...dobre, website: 'https://spam.example' })).r.status, 400, 'pole-pułapka');
		assert.equal((await nowyGosc().wyslij('/login', { email: A, password: HASLO })).r.status, 400, 'po odrzuceniach konta nie ma');

		const ok = await g.wyslij('/register', dobre);
		assert.equal(ok.r.status, 303);
		assert.equal(ok.cel, '/account');
		const c = ok.r.headers.getSetCookie().join('\n');
		assert.match(c, /^__Host-otsr=[A-Za-z0-9_-]{43};/);
		for (const cecha of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=2592000']) assert.match(c, new RegExp(cecha, 'i'), cecha);
		assert.ok(!/domain=/i.test(c), 'ciasteczko bez Domain');

		const konto = await g.daj('/account');
		assert.equal(konto.r.status, 200);
		assert.equal(konto.r.headers.get('cache-control'), 'no-store');
		assert.match(konto.t, new RegExp(A));
		assert.ok(!konto.t.includes('Admin panel'));
		czysty(konto.t, '/account');
		assert.equal((await g.daj('/login')).cel, '/account', 'zalogowany nie ogląda logowania');
		for (const s of ['/%61ccount', '/%70l/account', '/ACCOUNT', '/account/', '/%61dmin', '/pl/%61ccount/add']) {
			const w = await g.daj(s);
			assert.ok(!/public/.test(w.r.headers.get('cache-control') ?? ''), `${s}: ${w.r.status} ${w.r.headers.get('cache-control')}`);
			if (w.r.status === 200) assert.equal(w.r.headers.get('cache-control'), 'no-store', s);
		}

		const drugi = await nowyGosc().wyslij('/register', dobre);
		assert.equal(drugi.r.status, 400);
		assert.match(drugi.t, /already exists/);
		assert.equal((await nowyGosc().wyslij('/pl/register', { email: B, password: HASLO, password2: HASLO })).cel, '/pl/account');
		assert.equal((await nowyGosc().wyslij('/register', { email: ADMIN, password: HASLO_ADMINA, password2: HASLO_ADMINA })).r.status, 303);
	});

	test('limit kont z jednego adresu', async () => {
		const ip = '198.51.100.200';
		for (let i = 1; i <= 5; i++) {
			const w = await new Gosc(ip).wyslij('/register', { email: `masowe${i}@otservrank-test.net`, password: HASLO, password2: HASLO });
			assert.equal(w.r.status, 303, `konto ${i}`);
		}
		const szoste = await new Gosc(ip).wyslij('/register', { email: 'masowe6@otservrank-test.net', password: HASLO, password2: HASLO });
		assert.equal(szoste.r.status, 429);
		assert.match(szoste.t, /Too many accounts/);
	});

	test('logowanie, powrót po logowaniu, wylogowanie', async () => {
		const g = nowyGosc();
		const zle = await g.wyslij('/login', { email: A, password: 'zupelnie-inne-haslo' });
		assert.equal(zle.r.status, 400);
		assert.match(zle.t, /Wrong e-mail address or password/);
		const obcy = await g.wyslij('/login', { email: 'nikt@otservrank-test.net', password: HASLO });
		assert.equal(obcy.r.status, 400);
		assert.match(obcy.t, /Wrong e-mail address or password/);
		assert.equal(g.ciastko, '', 'nieudane logowanie nie daje sesji');

		await g.zaloguj(A.toUpperCase(), HASLO);
		const pierwsze = g.ciastko;
		assert.equal((await g.daj('/account')).r.status, 200);

		const wyl = await g.wyslij('/account?/logout', {});
		assert.equal(wyl.cel, '/login');
		assert.equal(g.ciastko, '');
		g.ciastko = pierwsze;
		assert.equal((await g.daj('/account')).r.status, 303, 'stara sesja po wylogowaniu nie działa');
		g.ciastko = '';

		assert.equal((await g.wyslij('/login', { email: A, password: HASLO, next: '/account/add' })).cel, '/account/add');
		assert.notEqual(g.ciastko, pierwsze, 'każde logowanie daje nowy identyfikator sesji');
		for (const next of ['//zly.example', 'https://zly.example/account', '/account/../../x', '/\\zly.example', '/account?x=//zly.example', '/help']) {
			const w = await nowyGosc().wyslij('/login', { email: A, password: HASLO, next });
			assert.equal(w.cel, '/account', `next=${next}`);
		}
		const zNext = await nowyGosc().daj('/login?next=' + encodeURIComponent('"><script>alert(1)</script>'));
		assert.ok(!zNext.t.includes('<script>alert'));
		czysty(zNext.t, 'login z next');
	});

	test('blokada po wielu złych hasłach', async () => {
		const g = nowyGosc();
		for (let i = 0; i < 8; i++) assert.equal((await g.wyslij('/login', { email: B, password: `zle-haslo-numer-${i}` })).r.status, 400, `próba ${i}`);
		const zablokowane = await g.wyslij('/login', { email: B, password: HASLO });
		assert.equal(zablokowane.r.status, 429, 'dziewiąta próba z tego adresu, nawet z dobrym hasłem');
		assert.match(zablokowane.t, /Too many attempts/);
		await nowyGosc().zaloguj(B, HASLO);
	});

	test('dodawanie serwera, kod i sprawdzanie', async () => {
		const a = nowyGosc();
		await a.zaloguj(A, HASLO);
		const form = await a.daj('/account/add');
		assert.equal(form.r.status, 200);
		assert.match(form.t, /name="host"/);
		czysty(form.t, '/account/add');

		const zlyHost = await a.wyslij('/account/add', wpis('Serwer w sieci prywatnej', '10.0.0.5'));
		assert.equal(zlyHost.r.status, 400);
		assert.match(zlyHost.t, /public host name or IPv4 address/);
		assert.match(zlyHost.t, /value="Serwer w sieci prywatnej"/, 'dane wracają do formularza');
		for (const host of ['localhost', '127.0.0.1', 'otservrank-db:5432', 'http://a.pl', '169.254.169.254', '[::1]']) {
			assert.equal((await a.wyslij('/account/add', wpis('Zły adres', host))).r.status, 400, host);
		}
		for (const port of ['22', '5432', '3000', '0', '70000', 'abc']) {
			assert.equal((await a.wyslij('/account/add', { ...wpis('Zły port', HOST1), port })).r.status, 400, `port ${port}`);
		}

		const dodany = await a.wyslij(
			'/account/add',
			wpis('<img src=x onerror=alert(1)> Etap4', ' Proba1.OTServRank-Test.net ', {
				country: 'PL', languages: ['pl', 'en'], pvp: 'pvp', map: 'real', android: 'on',
				website: 'https://otservrank-test.net/start', discord: 'https://discord.gg/etap4',
				description: 'Opis <script>alert(1)</script>\nDruga linia'
			})
		);
		assert.equal(dodany.r.status, 303);
		const id = idZAdresu(dodany.cel);
		assert.ok(id > 0, dodany.cel);
		const adres = `/account/server/${id}`;

		const strona = await a.daj(adres);
		assert.equal(strona.r.status, 200);
		assert.equal(strona.r.headers.get('cache-control'), 'no-store');
		assert.match(strona.t, /<code class="kod">otservrank-[a-hjkmnp-z2-9]{12}<\/code>/);
		assert.match(strona.t, /not confirmed/);
		assert.match(strona.t, /proba1\.otservrank-test\.net/);
		assert.match(strona.t, /Check now/);
		assert.ok(!strona.t.includes('http-equiv="refresh"'));
		assert.ok(!strona.t.includes('<img src=x'), 'nazwa wychodzi jako tekst');
		assert.ok(!strona.t.includes('<script>alert'), 'opis wychodzi jako tekst');
		czysty(strona.t, adres);

		const jeszczeRaz = await a.wyslij('/account/add', wpis('Ten sam', HOST1));
		assert.equal(jeszczeRaz.r.status, 400);
		assert.match(jeszczeRaz.t, /already added this server/);

		// Cudzy wpis: drugie konto nie widzi go i nie może nic z nim zrobić.
		const b = nowyGosc();
		await b.zaloguj(B, HASLO);
		assert.equal((await b.daj(adres)).r.status, 404);
		assert.equal((await b.daj('/pl' + adres)).r.status, 404);
		assert.equal((await b.wyslij(adres + '?/save', wpis('Przejęty', HOST1))).r.status, 404);
		assert.equal((await b.wyslij(adres + '?/check', {})).r.status, 404);
		assert.equal((await b.wyslij(adres + '?/remove', { confirm: 'on' })).r.status, 404);
		assert.ok(!(await b.daj('/account')).t.includes('Etap4'));
		// To samo konto B może zgłosić ten sam adres (wpis oczekujący niczego nie rezerwuje).
		const bDodal = await b.wyslij('/account/add', wpis('Wpis konta B', HOST1));
		assert.equal(bDodal.r.status, 303);
		assert.notEqual(idZAdresu(bDodal.cel), id);
		assert.ok(!(await a.daj('/account')).t.includes('Wpis konta B'));

		const poKlik = await a.wyslij(adres + '?/check', {});
		assert.equal(poKlik.cel, adres);
		const trwa = await a.daj(adres);
		assert.match(trwa.t, new RegExp(`<meta http-equiv="refresh" content="10;url=${adres}"`));
		assert.match(trwa.t, /refreshes by itself/);
		assert.ok(!trwa.t.includes('Check now'));
		czysty(trwa.t, 'sprawdzanie w toku');

		const zlaStrona = await a.wyslij(adres + '?/save', wpis('Nowa nazwa', HOST1, { website: 'http://bez-https.net' }));
		assert.equal(zlaStrona.r.status, 400);
		assert.match(zlaStrona.t, /must start with https/);
		assert.match(zlaStrona.t, /value="Nowa nazwa"/);
		const zapis = await a.wyslij(adres + '?/save', { ...wpis('Etap4 po zmianie', 'inny-host.otservrank-test.net'), port: '7999', country: 'DE', languages: ['de'] });
		assert.equal(zapis.cel, adres + '?ok=zapisano');
		const poZapisie = await a.daj(zapis.cel);
		assert.match(poZapisie.t, /Saved\./);
		assert.match(poZapisie.t, /<h1[^>]*>Etap4 po zmianie<\/h1>/);
		assert.match(poZapisie.t, /proba1\.otservrank-test\.net/, 'adresu nie da się zmienić formularzem');
		assert.ok(!poZapisie.t.includes('inny-host'));

		// Publicznie wpis oczekujący nie istnieje.
		assert.equal((await nowyGosc().daj('/server/etap4-po-zmianie')).r.status, 404);
		assert.equal((await nowyGosc().daj('/server/img-src-x-onerror-alert-1-etap4')).r.status, 404);
		assert.ok(!(await nowyGosc().daj('/?q=Etap4')).t.includes('Etap4 po zmianie'));
	});

	test('usuwanie wpisu i limit wpisów oczekujących', async () => {
		const a = nowyGosc();
		await a.zaloguj(A, HASLO);
		const drugi = await a.wyslij('/pl/account/add', wpis('Do usunięcia', 'proba2.otservrank-test.net'));
		assert.match(drugi.cel, /^\/pl\/account\/server\/\d+$/);
		const adres = drugi.cel.replace('/pl', '');
		const bezZgody = await a.wyslij(adres + '?/remove', {});
		assert.equal(bezZgody.r.status, 400);
		assert.equal((await a.daj(adres)).r.status, 200);
		const usun = await a.wyslij(adres + '?/remove', { confirm: 'on' });
		assert.equal(usun.cel, '/account?ok=usunieto');
		assert.match((await a.daj(usun.cel)).t, /The server was removed/);
		assert.equal((await a.daj(adres)).r.status, 404);
		assert.equal((await a.wyslij(adres + '?/remove', { confirm: 'on' })).r.status, 404);

		// Konto A ma jeden wpis oczekujący (proba1): cztery kolejne wchodzą, szósty już nie.
		for (let i = 3; i <= 6; i++) {
			const w = await a.wyslij('/account/add', wpis(`Kolejny ${i}`, `proba${i}.otservrank-test.net`));
			assert.equal(w.r.status, 303, `wpis ${i}`);
			if (i === 3) assert.equal((await a.wyslij(w.cel + '?/check', {})).r.status, 303);
		}
		// Dwanaście zgłoszeń naraz z konta B (ma już jeden wpis oczekujący): przechodzą dokładnie cztery.
		const b = nowyGosc();
		await b.zaloguj(B, HASLO);
		const naraz = await Promise.all(
			Array.from({ length: 12 }, (_, i) => b.wyslij('/account/add', wpis(`Naraz ${i}`, `naraz${i}.otservrank-test.net`)))
		);
		assert.equal(naraz.filter((w) => w.r.status === 303).length, 4, naraz.map((w) => w.r.status).join(' '));
		assert.equal(naraz.filter((w) => w.r.status === 400).length, 8);

		const zaDuzo = await a.wyslij('/account/add', wpis('Ponad limit', 'proba7.otservrank-test.net'));
		assert.equal(zaDuzo.r.status, 400);
		assert.match(zaDuzo.t, /waiting for confirmation/);
		const lista = await a.daj('/pl/account');
		assert.equal((lista.t.match(/<tr class="r\b/g) ?? []).length, 5);
		assert.match(lista.t, /niepotwierdzony/);
		czysty(lista.t, '/pl/account');
	});
}

if (FAZA === '2') {
	const idKonta = (html: string, email: string): string => {
		const wiersz = html.split('<tr').find((w) => w.includes(email) && w.includes('k-nr num')) ?? '';
		const m = /<td class="k-nr num">(\d+)<\/td>/.exec(wiersz);
		assert.ok(m, `brak wiersza konta ${email}`);
		return m[1];
	};
	const adresWpisu = async (g: Gosc, nazwa: string): Promise<string> => {
		const { t } = await g.daj('/account');
		const m = new RegExp(`href="(/account/server/\\d+)">${nazwa}<`).exec(t);
		assert.ok(m, `brak wpisu ${nazwa} w panelu`);
		return m[1];
	};

	test('zapis stron konta do podglądu', { skip: !WYJSCIE }, async () => {
		await mkdir(WYJSCIE, { recursive: true });
		const a = nowyGosc();
		await a.zaloguj(A, HASLO);
		const adm = nowyGosc();
		await adm.zaloguj(ADMIN, HASLO_ADMINA);
		const gosc = nowyGosc();
		const zly = await a.wyslij('/pl/account/add', { ...wpis('x', '10.0.0.5'), website: 'http://zle' });
		const strony: [string, string][] = [
			['konto-logowanie-pl', (await gosc.daj('/pl/login')).t],
			['konto-rejestracja-en', (await gosc.daj('/register')).t],
			['konto-panel-pl', (await a.daj('/pl/account')).t],
			['konto-dodaj-pl', (await a.daj('/pl/account/add')).t],
			['konto-dodaj-bledy-pl', zly.t],
			['konto-wpis-oczekujacy-pl', (await a.daj('/pl' + (await adresWpisu(a, 'Kolejny 4')))).t],
			['konto-wpis-nieudany-en', (await a.daj(await adresWpisu(a, 'Kolejny 3'))).t],
			['konto-wpis-na-liscie-pl', (await a.daj('/pl' + (await adresWpisu(a, 'Etap4 po zmianie')))).t],
			['konto-admin-pl', (await adm.daj('/pl/admin')).t]
		];
		for (const [nazwa, html] of strony) await writeFile(`${WYJSCIE}/${nazwa}.html`, html);
	});

	test('wpis zweryfikowany: panel właściciela i strona publiczna', async () => {
		const a = nowyGosc();
		await a.zaloguj(A, HASLO);
		const panel = await a.daj('/account');
		assert.match(panel.t, /on the list/);
		const adres = await adresWpisu(a, 'Etap4 po zmianie');
		const strona = await a.daj(adres);
		assert.match(strona.t, /The server is on the list/);
		assert.match(strona.t, /href="\/server\/img-src-x-onerror-alert-1-etap4"/);
		assert.ok(!/otservrank-[a-hjkmnp-z2-9]{12}/.test(strona.t), 'kod nie jest pokazywany po weryfikacji');
		assert.ok(!strona.t.includes('Check now'));
		assert.equal((await a.wyslij(adres + '?/check', {})).r.status, 404, 'sprawdzanie tylko dla wpisów oczekujących');

		const wyczerpany = await a.daj(await adresWpisu(a, 'Kolejny 3'));
		assert.match(wyczerpany.t, /code was not in its MOTD or name/);
		assert.match(wyczerpany.t, /Attempts used: 5 of 5/);
		assert.match(wyczerpany.t, /All attempts were used/);
		assert.match(wyczerpany.t, /Check now/);
		assert.ok(!wyczerpany.t.includes('token_missing'), 'surowy kod błędu nie wychodzi na stronę');
		assert.ok(!wyczerpany.t.includes('http-equiv="refresh"'));

		// Lista publiczna odświeża się co 30 sekund.
		let publiczna = await nowyGosc().daj('/server/img-src-x-onerror-alert-1-etap4');
		for (let i = 0; i < 25 && publiczna.r.status !== 200; i++) {
			await new Promise((r) => setTimeout(r, 2000));
			publiczna = await nowyGosc().daj('/server/img-src-x-onerror-alert-1-etap4');
		}
		assert.equal(publiczna.r.status, 200, 'zweryfikowany wpis ma stronę publiczną');
		assert.match(publiczna.t, /Etap4 po zmianie/);
		assert.match(publiczna.r.headers.get('cache-control') ?? '', /public/);
		assert.ok(!publiczna.t.includes('198.51.100.77'), 'adres IP serwera nie jest publikowany');
		assert.ok(!publiczna.t.includes(A), 'adres e-mail właściciela nie jest publikowany');
		assert.ok(!/otservrank-[a-hjkmnp-z2-9]{12}/.test(publiczna.t));
		czysty(publiczna.t, 'strona publiczna nowego wpisu');
		assert.match((await nowyGosc().daj('/?q=Etap4')).t, /Etap4 po zmianie/);
	});

	test('panel admina tylko dla admina', async () => {
		const b = nowyGosc();
		await b.zaloguj(B, HASLO);
		assert.equal((await b.daj('/admin')).r.status, 404);
		assert.equal((await b.daj('/admin/server/1')).r.status, 404);
		for (const akcja of ['block', 'unblock', 'link']) assert.equal((await b.wyslij(`/admin?/${akcja}`, { id: '1' })).r.status, 404, akcja);
		assert.equal((await b.wyslij('/admin/server/1?/ban', { reason: 'x' })).r.status, 404);
		assert.equal((await b.wyslij('/admin/server/1?/unban', {})).r.status, 404);

		const adm = nowyGosc();
		await adm.zaloguj(ADMIN, HASLO_ADMINA);
		assert.match((await adm.daj('/account')).t, /Admin panel/);
		const panel = await adm.daj('/admin');
		assert.equal(panel.r.status, 200);
		assert.equal(panel.r.headers.get('cache-control'), 'no-store');
		for (const co of [A, B, ADMIN, 'Etap4 po zmianie', 'Wpis konta B', 'server_add', 'register']) assert.ok(panel.t.includes(co), co);
		assert.ok(!panel.t.includes('<img src=x'));
		assert.ok(!/s1\$15\$/.test(panel.t), 'skróty haseł nie wychodzą na stronę');
		czysty(panel.t, '/admin');
		czysty((await adm.daj('/pl/admin?s=pending&q=etap4')).t, '/pl/admin z filtrami');
		assert.equal((await adm.wyslij('/admin?/block', { id: '1' }, 'https://zly.example')).r.status, 403);
	});

	test('blokada i odblokowanie wpisu', async () => {
		const adm = nowyGosc();
		await adm.zaloguj(ADMIN, HASLO_ADMINA);
		const a = nowyGosc();
		await a.zaloguj(A, HASLO);
		const adres = await adresWpisu(a, 'Etap4 po zmianie');
		const admAdres = adres.replace('/account/', '/admin/');

		const ban = await adm.wyslij(admAdres + '?/ban', { reason: 'Fałszywe liczby <b>graczy</b>' });
		assert.equal(ban.r.status, 200);
		assert.match(ban.t, /Done\./);
		const u = await a.daj(adres);
		assert.match(u.t, /blocked by an administrator/);
		assert.match(u.t, /Fałszywe liczby &lt;b>graczy&lt;\/b>/);
		assert.ok(!u.t.includes('<textarea'), 'zablokowanego wpisu nie da się edytować');
		czysty(u.t, 'wpis zablokowany');
		assert.equal((await a.wyslij(adres + '?/save', wpis('Zmiana po blokadzie', HOST1))).r.status, 404);
		assert.equal((await a.wyslij(adres + '?/remove', { confirm: 'on' })).r.status, 404, 'blokady nie da się zdjąć usunięciem wpisu');
		const obejscie = await a.wyslij('/account/add', wpis('Nowy wpis po blokadzie', HOST1));
		assert.equal(obejscie.r.status, 400, 'zablokowany adres nie wraca nowym wpisem');
		assert.match(obejscie.t, /already on the list/);
		assert.equal((await adm.wyslij(admAdres + '?/ban', { reason: 'drugi raz' })).r.status, 400);

		// Wpis nigdy niepotwierdzony po „blokadzie” znika (archiwum) i nie zajmuje adresu.
		const b = nowyGosc();
		await b.zaloguj(B, HASLO);
		const wpisB = await adresWpisu(b, 'Wpis konta B');
		assert.equal((await adm.wyslij(wpisB.replace('/account/', '/admin/') + '?/ban', { reason: 'podszywanie' })).r.status, 200);
		assert.equal((await b.daj(wpisB)).r.status, 404);
		assert.ok(!(await b.daj('/account')).t.includes('Wpis konta B'));
		assert.match((await adm.daj(wpisB.replace('/account/', '/admin/'))).t, /archived/);

		assert.equal((await adm.wyslij(admAdres + '?/unban', {})).r.status, 200);
		const po = await a.daj(adres);
		assert.match(po.t, /needs confirming again/);
		assert.match(po.t, /otservrank-[a-hjkmnp-z2-9]{12}/);
	});

	test('link do hasła, blokada konta', async () => {
		const adm = nowyGosc();
		await adm.zaloguj(ADMIN, HASLO_ADMINA);
		const panel = (await adm.daj('/admin')).t;
		const idA = idKonta(panel, A);
		assert.ok(!panel.split('<tr').find((w) => w.includes(ADMIN) && w.includes('k-nr num'))?.includes('name="id"'), 'konto admina nie ma przycisków');
		const stara = nowyGosc();
		await stara.zaloguj(A, HASLO);

		const wydany = await adm.wyslij('/admin?/link', { id: idA });
		assert.equal(wydany.r.status, 200);
		const m = /https:\/\/otservrank\.com(\/account\/password\/[A-Za-z0-9_-]{43})/.exec(wydany.t);
		assert.ok(m, 'link na stronie');
		assert.ok(!(await adm.daj('/admin')).t.includes(m[1]), 'link jest pokazywany tylko raz');

		const g = nowyGosc();
		const formularz = await g.daj(m[1]);
		assert.equal(formularz.r.status, 200);
		assert.equal(formularz.r.headers.get('cache-control'), 'no-store');
		assert.match(formularz.t, new RegExp(A));
		czysty(formularz.t, 'link do hasła');
		assert.equal((await g.wyslij(m[1], { password: NOWE_HASLO, password2: NOWE_HASLO + 'x' })).r.status, 400);
		assert.equal((await g.wyslij(m[1], { password: 'krotkie', password2: 'krotkie' })).r.status, 400);
		const ustaw = await g.wyslij(m[1], { password: NOWE_HASLO, password2: NOWE_HASLO });
		assert.equal(ustaw.cel, '/account?ok=haslo');
		assert.match((await g.daj(ustaw.cel)).t, /Password changed/);
		assert.match((await nowyGosc().daj(m[1])).t, /no longer valid/, 'link działa tylko raz');
		assert.equal((await nowyGosc().wyslij(m[1], { password: 'jeszcze-inne-haslo', password2: 'jeszcze-inne-haslo' })).r.status, 400);
		assert.equal((await stara.daj('/account')).r.status, 303, 'zmiana hasła wylogowuje inne urządzenia');
		assert.equal((await nowyGosc().wyslij('/login', { email: A, password: HASLO })).r.status, 400, 'stare hasło nie działa');
		await nowyGosc().zaloguj(A, NOWE_HASLO);

		// Admin nie wystawi linku ani blokady dla konta admina (także własnego).
		const idAdmina = idKonta(panel, ADMIN);
		for (const id of [idAdmina, '999999', 'abc', '']) {
			assert.equal((await adm.wyslij('/admin?/link', { id })).r.status, 400, `link dla ${id}`);
			assert.equal((await adm.wyslij('/admin?/block', { id })).r.status, 400, `blokada ${id}`);
		}
		assert.equal((await adm.daj('/admin')).r.status, 200, 'admin dalej zalogowany');

		const a = nowyGosc();
		await a.zaloguj(A, NOWE_HASLO);
		assert.match((await a.daj('/account')).t, /Kolejny 4/);
		assert.equal((await adm.wyslij('/admin?/block', { id: idA })).r.status, 200);
		assert.equal((await a.daj('/account')).r.status, 303, 'blokada konta kończy jego sesje');
		const poBlokadzie = (await adm.daj('/admin?s=pending')).t;
		assert.ok(!poBlokadzie.includes('Kolejny 4'), 'niepotwierdzone wpisy zablokowanego konta znikają');
		assert.ok(poBlokadzie.includes('Etap4 po zmianie'), 'wpis kiedyś potwierdzony zostaje');
		assert.equal((await nowyGosc().wyslij('/login', { email: A, password: NOWE_HASLO })).r.status, 400, 'zablokowane konto się nie zaloguje');
		assert.equal((await adm.wyslij('/admin?/unblock', { id: idA })).r.status, 200);
		await nowyGosc().zaloguj(A, NOWE_HASLO);
	});

	test('zmiana hasła w panelu konta', async () => {
		const b = nowyGosc();
		await b.zaloguj(B, HASLO);
		const inne = nowyGosc();
		await inne.zaloguj(B, HASLO);
		const zle = await b.wyslij('/account?/password', { current: 'nie-to-haslo-xx', password: NOWE_HASLO, password2: NOWE_HASLO });
		assert.equal(zle.r.status, 400);
		assert.match(zle.t, /current password is wrong/);
		assert.equal((await b.wyslij('/account?/password', { current: HASLO, password: 'krotkie', password2: 'krotkie' })).r.status, 400);
		const ok = await b.wyslij('/account?/password', { current: HASLO, password: NOWE_HASLO, password2: NOWE_HASLO });
		assert.equal(ok.cel, '/account?ok=haslo');
		assert.equal((await b.daj('/account')).r.status, 200, 'to urządzenie zostaje zalogowane');
		assert.equal((await inne.daj('/account')).r.status, 303, 'inne urządzenia są wylogowane');
		assert.equal((await nowyGosc().wyslij('/login', { email: B, password: HASLO })).r.status, 400);
	});
}
