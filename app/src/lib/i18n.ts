import type { Lang } from './typy.ts';
import { odmiana } from './format.ts';

export const KONTAKT = 'contact@otservrank.com';

/** Ścieżka w danym języku: angielski bez przedrostka, polski pod /pl. */
export function sciezka(lang: Lang, s: string): string {
	if (lang === 'en') return s;
	return s === '/' ? '/pl' : '/pl' + s;
}

/** Ta sama strona w drugim języku. */
export function wInnymJezyku(pathname: string, na: Lang): string {
	const bez = pathname === '/pl' ? '/' : pathname.startsWith('/pl/') ? pathname.slice(3) : pathname;
	// Adres zaczynający się od „//” przeglądarka uznałaby za inną domenę.
	return sciezka(na, bez.replace(/^\/+/, '/'));
}

const en = {
	nazwa: 'OTServRank',
	menu: { ranking: 'Ranking', nowe: 'New', wkrotce: 'Starting soon', kraje: 'Countries', pomoc: 'Help' },
	menuOpis: 'Main',
	szukaj: 'Search servers',
	szukajPodpowiedz: 'Search: name, address, version',
	dodaj: 'Add server',
	wczesna: 'Early version. Adding servers opens together with accounts.',
	wczesnaWiecej: 'How to get listed',
	tytul: {
		ranking: 'Open Tibia server ranking',
		nowe: 'New Open Tibia servers',
		wkrotce: 'Open Tibia servers starting soon'
	},
	opis: {
		ranking: 'Open Tibia servers ranked by real, measured player counts. Unique players, uptime history, versions and rates.',
		nowe: 'Open Tibia servers recently added to OTServRank, with measured player counts.',
		wkrotce: 'Open Tibia servers with an announced start date.'
	},
	serwerowOnline: (n: number): string => (n === 1 ? 'server online' : 'servers online'),
	graczy: (n: number): string => (n === 1 ? 'player' : 'players'),
	aktualizacja: 'updated',
	daneOpoznione: 'data delayed',
	wszystkie: 'All',
	filtry: { pvp: 'Type', country: 'Country', exp: 'Exp', map: 'Map' },
	dowolny: 'Any',
	wyczysc: 'Clear filters',
	kol: { serwer: 'Server', gracze: 'Players', uptime: 'Uptime', exp: 'Exp', typ: 'Type', wersja: 'Version', dodany: 'Added', start: 'Starts in' },
	uptimeOpis: 'Share of our checks answered in the last 7 days',
	sortuj: 'Sort by',
	offline: 'offline',
	ostatnio: 'last seen',
	nigdy: 'not seen yet',
	bezUnikalnych: 'This server does not report unique players, so characters are counted.',
	brak: {
		ranking: 'No servers match these filters.',
		nowe: 'No servers have been added yet.',
		wkrotce: 'No server has announced a start date yet.',
		szukaj: 'Nothing found for'
	},
	wynikiDla: 'Results for',
	z: 'of',
	poprzednia: 'Previous',
	nastepna: 'Next',
	strony: 'Pages',
	stopkaListy: 'Players are unique players measured by our checker, not the number of characters a server reports.',
	jakLiczymy: 'How we count',
	bok: {
		wkrotce: 'Starting soon',
		wzrost: 'Biggest change, 24 h',
		dodane: 'Recently added',
		wersje: 'Versions',
		masz: 'Running a server?',
		maszTekst: 'Listing is free. Create an account, add the server and confirm it with a short code in its MOTD.',
		maszDodaj: 'Add server',
		nowy: 'new'
	},
	pvp: { pvp: 'PvP', no_pvp: 'Non-PvP', pvp_enforced: 'PvP-E', war: 'War', fun: 'Fun', other: 'Other' } as Record<string, string>,
	mapa: { real: 'Real map', custom: 'Custom', evo: 'Evolutions', other: 'Other' } as Record<string, string>,
	expZakres: { low: '1–3x', mid: '4–20x', high: '21–200x', fun: 'over 200x' } as Record<string, string>,
	kraje: { tytul: 'Open Tibia servers by country', opis: 'Open Tibia servers grouped by country, with player counts.', serwery: 'Servers', brak: 'No servers yet.' },
	serwer: {
		powrot: 'Ranking',
		online: 'online',
		graczeTeraz: 'Players now',
		rekord: 'Record',
		rekordOpis: 'reported by the server',
		miejsce: 'Rank',
		uptime7: 'Uptime, 7 d',
		wykres: 'Players',
		zakres: { '24h': '24 h', '7d': '7 days', '30d': '30 days', '1y': 'Year' } as Record<string, string>,
		wykresOpis: 'Unique players over time. Red marks at the bottom show when the server did not answer.',
		brakDanych: 'No measurements in this period yet.',
		sredniaMinMax: (a: string, b: string, c: string) => `Average ${a}, lowest ${b}, highest ${c}`,
		dostepnosc: 'of checks answered',
		czasUTC: 'Times in UTC.',
		opis: 'About',
		szczegoly: 'Details',
		adres: 'Address',
		wersja: 'Version',
		silnik: 'Engine',
		stawki: 'Rates',
		stawka: { experience: 'Exp', skill: 'Skill', magic: 'Magic', loot: 'Loot', spawn: 'Spawn' } as Record<string, string>,
		typ: 'Type',
		mapa: 'Map',
		kraj: 'Country',
		jezyki: 'Languages',
		dziala: 'Running since restart',
		dodany: 'Listed since',
		start: 'Start',
		android: 'Android client',
		tak: 'yes',
		strona: 'Website',
		discord: 'Discord',
		zewnetrzny: 'External link added by the server owner.',
		tytul: (n: string) => `${n}: players, uptime and history`,
		meta: (n: string, a: string) => `${n} (${a}): measured player counts, uptime and history on OTServRank.`
	},
	pomoc: {
		tytul: 'Help',
		opis: 'How OTServRank counts players and how to get a server listed.',
		liczymy: 'How we count players',
		liczymy1: 'Every 5 minutes our status checker asks each listed server for its public status. We read the number of unique players, which counts each person once even when they log in several characters.',
		liczymy2: 'When a server does not report unique players, we fall back to the number of characters and mark the number with a tilde (~).',
		liczymy3: 'Uptime is the share of our checks the server answered in the last 7 days. Rates, version and the record are what the server itself reports.',
		dodaj: 'How to get listed',
		dodaj1: 'Listing is free. A server appears only after its owner proves ownership by putting a short code in the server name or MOTD.',
		dodaj2: 'Create an account, add the server address and status port, then put the code we show you in the MOTD and press Check now. The server shows up on the list within a minute.',
		dodaj3: 'Questions or problems:',
		bot: 'Status checker',
		bot1: 'What connects to your server, how often, and how to stop it:',
		botLink: 'status checker page',
		kontakt: 'Contact'
	},
	stopka: 'Independent list, not affiliated with the makers of Tibia.',
	stopkaBot: 'Status checker',
	stopkaKontakt: 'Contact',
	blad: { 404: 'Page not found', inne: 'Something went wrong', powrot: 'Back to the ranking' }
};

type Slownik = typeof en;

const pl: Slownik = {
	nazwa: 'OTServRank',
	menu: { ranking: 'Ranking', nowe: 'Nowe', wkrotce: 'Startują wkrótce', kraje: 'Kraje', pomoc: 'Pomoc' },
	menuOpis: 'Główne',
	szukaj: 'Szukaj serwera',
	szukajPodpowiedz: 'Szukaj: nazwa, adres, wersja',
	dodaj: 'Dodaj serwer',
	wczesna: 'Wczesna wersja. Dodawanie serwerów ruszy razem z kontami.',
	wczesnaWiecej: 'Jak trafić na listę',
	tytul: {
		ranking: 'Ranking serwerów Open Tibia',
		nowe: 'Nowe serwery Open Tibia',
		wkrotce: 'Serwery Open Tibia, które startują wkrótce'
	},
	opis: {
		ranking: 'Serwery Open Tibia ułożone według prawdziwej, zmierzonej liczby graczy. Unikalni gracze, historia dostępności, wersje i stawki.',
		nowe: 'Serwery Open Tibia ostatnio dodane do OTServRank, ze zmierzoną liczbą graczy.',
		wkrotce: 'Serwery Open Tibia z ogłoszoną datą startu.'
	},
	serwerowOnline: (n: number) => odmiana(n, 'serwer online', 'serwery online', 'serwerów online'),
	graczy: (n: number) => odmiana(n, 'gracz', 'graczy', 'graczy'),
	aktualizacja: 'aktualizacja',
	daneOpoznione: 'dane opóźnione',
	wszystkie: 'Wszystkie',
	filtry: { pvp: 'Typ', country: 'Kraj', exp: 'Exp', map: 'Mapa' },
	dowolny: 'Dowolny',
	wyczysc: 'Wyczyść filtry',
	kol: { serwer: 'Serwer', gracze: 'Gracze', uptime: 'Uptime', exp: 'Exp', typ: 'Typ', wersja: 'Wersja', dodany: 'Dodany', start: 'Start za' },
	uptimeOpis: 'Część naszych sprawdzeń z ostatnich 7 dni, na które serwer odpowiedział',
	sortuj: 'Sortuj według',
	offline: 'offline',
	ostatnio: 'ostatnio widziany',
	nigdy: 'jeszcze nie widziany',
	bezUnikalnych: 'Ten serwer nie podaje unikalnych graczy, więc liczone są postaci.',
	brak: {
		ranking: 'Żaden serwer nie pasuje do tych filtrów.',
		nowe: 'Nie dodano jeszcze żadnego serwera.',
		wkrotce: 'Żaden serwer nie ogłosił jeszcze daty startu.',
		szukaj: 'Nic nie znaleziono dla'
	},
	wynikiDla: 'Wyniki dla',
	z: 'z',
	poprzednia: 'Poprzednia',
	nastepna: 'Następna',
	strony: 'Strony',
	stopkaListy: 'Liczba graczy to unikalni gracze zmierzeni przez naszą sprawdzarkę, a nie liczba postaci podana przez serwer.',
	jakLiczymy: 'Jak liczymy',
	bok: {
		wkrotce: 'Startują wkrótce',
		wzrost: 'Największa zmiana, 24 h',
		dodane: 'Ostatnio dodane',
		wersje: 'Wersje',
		masz: 'Masz serwer?',
		maszTekst: 'Wpis jest darmowy. Załóż konto, dodaj serwer i potwierdź go krótkim kodem w MOTD.',
		maszDodaj: 'Dodaj serwer',
		nowy: 'nowy'
	},
	pvp: { pvp: 'PvP', no_pvp: 'Non-PvP', pvp_enforced: 'PvP-E', war: 'War', fun: 'Fun', other: 'Inny' },
	mapa: { real: 'Real map', custom: 'Własna', evo: 'Evolutions', other: 'Inna' },
	expZakres: { low: '1–3x', mid: '4–20x', high: '21–200x', fun: 'ponad 200x' },
	kraje: { tytul: 'Serwery Open Tibia według krajów', opis: 'Serwery Open Tibia pogrupowane według krajów, z liczbą graczy.', serwery: 'Serwery', brak: 'Nie ma jeszcze serwerów.' },
	serwer: {
		powrot: 'Ranking',
		online: 'online',
		graczeTeraz: 'Gracze teraz',
		rekord: 'Rekord',
		rekordOpis: 'podany przez serwer',
		miejsce: 'Miejsce',
		uptime7: 'Uptime, 7 d',
		wykres: 'Gracze',
		zakres: { '24h': '24 h', '7d': '7 dni', '30d': '30 dni', '1y': 'Rok' },
		wykresOpis: 'Unikalni gracze w czasie. Czerwone znaczniki u dołu pokazują, kiedy serwer nie odpowiadał.',
		brakDanych: 'Nie ma jeszcze pomiarów z tego okresu.',
		sredniaMinMax: (a: string, b: string, c: string) => `Średnio ${a}, najmniej ${b}, najwięcej ${c}`,
		dostepnosc: 'sprawdzeń z odpowiedzią',
		czasUTC: 'Godziny w czasie UTC.',
		opis: 'O serwerze',
		szczegoly: 'Szczegóły',
		adres: 'Adres',
		wersja: 'Wersja',
		silnik: 'Silnik',
		stawki: 'Stawki',
		stawka: { experience: 'Exp', skill: 'Skill', magic: 'Magic', loot: 'Loot', spawn: 'Spawn' },
		typ: 'Typ',
		mapa: 'Mapa',
		kraj: 'Kraj',
		jezyki: 'Języki',
		dziala: 'Działa od restartu',
		dodany: 'Na liście od',
		start: 'Start',
		android: 'Klient na Androida',
		tak: 'tak',
		strona: 'Strona',
		discord: 'Discord',
		zewnetrzny: 'Link zewnętrzny dodany przez właściciela serwera.',
		tytul: (n: string) => `${n}: gracze, dostępność i historia`,
		meta: (n: string, a: string) => `${n} (${a}): zmierzona liczba graczy, dostępność i historia w OTServRank.`
	},
	pomoc: {
		tytul: 'Pomoc',
		opis: 'Jak OTServRank liczy graczy i jak dodać serwer do listy.',
		liczymy: 'Jak liczymy graczy',
		liczymy1: 'Co 5 minut nasza sprawdzarka pyta każdy serwer z listy o publiczny status. Odczytujemy liczbę unikalnych graczy, czyli każdą osobę raz, nawet gdy zaloguje kilka postaci.',
		liczymy2: 'Gdy serwer nie podaje unikalnych graczy, bierzemy liczbę postaci i oznaczamy ją tyldą (~).',
		liczymy3: 'Uptime to część naszych sprawdzeń z ostatnich 7 dni, na które serwer odpowiedział. Stawki, wersję i rekord podaje sam serwer.',
		dodaj: 'Jak trafić na listę',
		dodaj1: 'Wpis jest darmowy. Serwer pojawia się dopiero, gdy właściciel potwierdzi, że jest jego: wpisuje krótki kod w nazwie serwera albo w MOTD.',
		dodaj2: 'Załóż konto, podaj adres serwera i port statusu, potem wpisz w MOTD kod, który pokażemy, i naciśnij Sprawdź teraz. Serwer pojawi się na liście w ciągu minuty.',
		dodaj3: 'Pytania albo kłopoty:',
		bot: 'Sprawdzarka',
		bot1: 'Co łączy się z Twoim serwerem, jak często i jak to wyłączyć:',
		botLink: 'strona sprawdzarki',
		kontakt: 'Kontakt'
	},
	stopka: 'Niezależna lista, bez związku z twórcami Tibii.',
	stopkaBot: 'Sprawdzarka',
	stopkaKontakt: 'Kontakt',
	blad: { 404: 'Nie ma takiej strony', inne: 'Coś poszło nie tak', powrot: 'Wróć do rankingu' }
};

const slowniki: Record<Lang, Slownik> = { en, pl };

export function slownik(lang: Lang): Slownik {
	return slowniki[lang];
}

export type { Slownik };
