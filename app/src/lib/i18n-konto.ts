// Teksty stron konta, dodawania serwera i panelu admina (osobno od tekstów stron publicznych).
import type { Lang } from './typy.ts';

const en = {
	konto: 'Account',
	email: 'E-mail',
	haslo: 'Password',
	haslo2: 'Repeat password',
	hasloWymogi: 'At least 10 characters.',
	pulapka: 'Leave this field empty',
	logowanie: {
		tytul: 'Log in',
		przycisk: 'Log in',
		brakKonta: 'No account yet?',
		zaloz: 'Create one',
		zapomniane: 'Forgot the password? Write to us from the e-mail address of your account:'
	},
	rejestracja: {
		tytul: 'Create account',
		opis: 'With an account you can add your server and manage its entry. It is free.',
		przycisk: 'Create account',
		maszKonto: 'Already have an account?',
		zaloguj: 'Log in',
		zamknieta: 'Creating accounts is not open yet. If you want your server listed, write to us:',
		dane: 'We store your e-mail address, a scrambled form of your password and the IP address the account was created from. We use them only to run your account and to stop abuse.'
	},
	bledy: {
		email: 'Enter a valid e-mail address.',
		hasloKrotkie: 'The password must have at least 10 characters.',
		hasloDlugie: 'The password is too long (128 characters at most).',
		hasloRozne: 'The two passwords are not the same.',
		hasloEmail: 'The password cannot be your e-mail address.',
		zajety: 'An account with this e-mail address already exists.',
		logowanie: 'Wrong e-mail address or password.',
		zaDuzo: 'Too many attempts. Try again in a few minutes.',
		limitRejestracji: 'Too many accounts were created from your network today. Try again tomorrow.',
		zajete: 'The site is busy right now. Try again in a moment.',
		obecne: 'The current password is wrong.',
		formularz: 'The form could not be read. Go back and try again.'
	},
	panel: {
		tytul: 'Your servers',
		zalogowany: 'Logged in as',
		brak: 'You have not added a server yet.',
		dodaj: 'Add server',
		kol: { serwer: 'Server', stan: 'Status', gracze: 'Players', dodany: 'Added' },
		stan: { pending: 'not confirmed', verified: 'on the list', banned: 'blocked' } as Record<string, string>,
		stracil: 'needs confirming again',
		zmienHaslo: 'Change password',
		obecne: 'Current password',
		nowe: 'New password',
		zapisz: 'Save',
		hasloZmienione: 'Password changed. Other devices were logged out.',
		wyloguj: 'Log out',
		admin: 'Admin panel',
		limity: (a: number, b: number) => `One account can hold up to ${b} servers, ${a} of them waiting for confirmation.`
	},
	link: {
		tytul: 'Set a new password',
		opis: (e: string) => `New password for the account ${e}.`,
		przycisk: 'Set password',
		niewazny: 'This link is no longer valid. Ask us for a new one.'
	},
	wpis: {
		dodajTytul: 'Add server',
		dodajOpis: 'Listing is free. After adding, you confirm that the server is yours with a short code in its MOTD.',
		adres: 'Address',
		nazwa: 'Server name',
		host: 'Host',
		hostPodp: 'Host name or IPv4 address, without the port. Example: play.myserver.com',
		port: 'Status port',
		portPodp: 'Usually 7171.',
		adresStaly: 'The address cannot be changed later. To move a server, remove the entry and add it again.',
		szczegoly: 'Details',
		szczegolyOpis: 'Only the name is required. Version, rates and player counts are read from the server itself.',
		strona: 'Website',
		stronaPodp: 'Must start with https://',
		discord: 'Discord invite',
		discordPodp: 'https://discord.gg/… or https://discord.com/invite/…',
		kraj: 'Country',
		jezyki: 'Languages',
		typ: 'Type',
		mapa: 'Map',
		nieWybrano: 'not set',
		android: 'Has an Android client',
		start: 'Start date and time (UTC)',
		startPodp: 'Only for servers that have not started yet. They show up under Starting soon.',
		opis: 'Description',
		opisPodp: 'Plain text, up to 4000 characters. Links are not clickable.',
		dodaj: 'Add server',
		zapisz: 'Save changes',
		zapisano: 'Saved.',
		popraw: 'Some fields need fixing.',
		bledy: {
			nazwa: 'Enter a name of 2 to 64 characters.',
			host: 'Enter a public host name or IPv4 address, without http:// and without the port.',
			port: 'This port cannot be used. The status port is usually 7171.',
			strona: 'The website address must start with https:// and be at most 200 characters long.',
			discord: 'This does not look like a Discord invite link.',
			kraj: 'Choose a country from the list.',
			start: 'Enter a date and time within the next two years.',
			opis: 'The description is too long.'
		} as Record<string, string>,
		odmowa: {
			jest: 'This server is already on the list. If it is yours, write to us.',
			twoj: 'You have already added this server.',
			limitOczekujacych: 'Too many of your servers are waiting for confirmation. Confirm or remove one first.',
			limit: 'You have reached the limit of servers on one account.',
			limitDzienny: 'You added too many servers today. Try again tomorrow.',
			limitHosta: 'Too many servers are waiting for confirmation right now. Try again later.'
		} as Record<string, string>,
		wroc: 'Your servers',
		publiczna: 'Public page',
		naLiscie: 'The server is on the list. We ask it for its status every 5 minutes.',
		zablokowany: 'This entry was blocked by an administrator.',
		powod: 'Reason:',
		zablokowanyKontakt: 'If you think this is a mistake, write to us:',
		potwierdz: {
			tytul: 'Confirm that the server is yours',
			ponownie: 'The IP address of this server changed, so it has to be confirmed again. Until then it is not on the list.',
			krok1: 'Put this code anywhere in the MOTD of your server (the motd line in config.lua) or in the server name:',
			krok2: 'Reload the configuration or restart the server, so that its status shows the new text.',
			krok3: 'Press the button below. We check within a minute and try up to 5 times.',
			sprawdz: 'Check now',
			trwa: 'Checking. This page refreshes by itself every 10 seconds.',
			proba: (n: number, z: number) => `Attempts used: ${n} of ${z}.`,
			wynik: {
				brakKodu: 'The server answered, but the code was not in its MOTD or name.',
				duplikat: 'Another server on the list already uses this IP address and port.',
				brakOdpowiedzi: 'We got no valid status reply from this address and port.'
			} as Record<string, string>,
			wyczerpane: 'All attempts were used. Fix the problem and press the button again.',
			limit: 'Too many checks in the last hour. Try again later.',
			potem: 'After the confirmation you may remove the code. If the IP address of the server changes, we will ask you to confirm again.',
			wygasa: (d: string) => `Entries that are not confirmed are removed after 7 days. This one expires on ${d}.`
		},
		usun: {
			tytul: 'Remove the entry',
			opis: 'The server disappears from the list and we stop checking it. Its history is deleted after 30 days.',
			zgoda: 'Yes, remove this server',
			przycisk: 'Remove',
			usunieto: 'The server was removed.'
		}
	},
	admin: {
		tytul: 'Admin panel',
		wpisy: 'Server entries',
		konta: 'Accounts',
		dziennik: 'Recent activity',
		wszystkie: 'all',
		kol: { serwer: 'Server', wlasciciel: 'Owner', stan: 'Status', dodany: 'Added', email: 'E-mail', logowanie: 'Last login', wpisy: 'Servers', kiedy: 'When', co: 'What', kto: 'Who', szczegoly: 'Details' },
		bezWlasciciela: 'no owner',
		zablokuj: 'Block',
		odblokuj: 'Unblock',
		powod: 'Reason (the owner will see it)',
		zablokujWpis: 'Block this entry',
		odblokujWpis: 'Unblock (goes back to waiting for confirmation)',
		zablokowane: 'blocked',
		adminem: 'admin',
		link: 'Password link',
		linkGotowy: (e: string) => `One-time link for ${e}, valid for 24 hours. Send it to the owner of the account yourself:`,
		szukaj: 'Search e-mail',
		brak: 'Nothing here.',
		wykonano: 'Done.',
		nieudane: 'Nothing changed. The entry or account may be in a different state already.'
	}
};

type SlownikKonta = typeof en;

const pl: SlownikKonta = {
	konto: 'Konto',
	email: 'E-mail',
	haslo: 'Hasło',
	haslo2: 'Powtórz hasło',
	hasloWymogi: 'Co najmniej 10 znaków.',
	pulapka: 'Zostaw to pole puste',
	logowanie: {
		tytul: 'Logowanie',
		przycisk: 'Zaloguj',
		brakKonta: 'Nie masz konta?',
		zaloz: 'Załóż je',
		zapomniane: 'Nie pamiętasz hasła? Napisz do nas z adresu e-mail swojego konta:'
	},
	rejestracja: {
		tytul: 'Załóż konto',
		opis: 'Z kontem dodasz swój serwer i będziesz zarządzać jego wpisem. To nic nie kosztuje.',
		przycisk: 'Załóż konto',
		maszKonto: 'Masz już konto?',
		zaloguj: 'Zaloguj się',
		zamknieta: 'Zakładanie kont nie jest jeszcze otwarte. Jeśli chcesz dodać serwer, napisz do nas:',
		dane: 'Przechowujemy Twój adres e-mail, hasło w postaci nieodwracalnego skrótu i adres IP, z którego konto zostało założone. Służą tylko do obsługi konta i ochrony przed nadużyciami.'
	},
	bledy: {
		email: 'Podaj poprawny adres e-mail.',
		hasloKrotkie: 'Hasło musi mieć co najmniej 10 znaków.',
		hasloDlugie: 'Hasło jest za długie (najwyżej 128 znaków).',
		hasloRozne: 'Hasła nie są takie same.',
		hasloEmail: 'Hasłem nie może być Twój adres e-mail.',
		zajety: 'Konto z tym adresem e-mail już istnieje.',
		logowanie: 'Zły adres e-mail albo hasło.',
		zaDuzo: 'Za dużo prób. Spróbuj ponownie za kilka minut.',
		limitRejestracji: 'Z Twojej sieci założono dziś zbyt wiele kont. Spróbuj jutro.',
		zajete: 'Strona jest teraz zajęta. Spróbuj za chwilę.',
		obecne: 'Obecne hasło jest błędne.',
		formularz: 'Nie udało się odczytać formularza. Wróć i spróbuj ponownie.'
	},
	panel: {
		tytul: 'Twoje serwery',
		zalogowany: 'Zalogowano jako',
		brak: 'Nie masz jeszcze żadnego serwera.',
		dodaj: 'Dodaj serwer',
		kol: { serwer: 'Serwer', stan: 'Stan', gracze: 'Gracze', dodany: 'Dodany' },
		stan: { pending: 'niepotwierdzony', verified: 'na liście', banned: 'zablokowany' },
		stracil: 'wymaga ponownego potwierdzenia',
		zmienHaslo: 'Zmiana hasła',
		obecne: 'Obecne hasło',
		nowe: 'Nowe hasło',
		zapisz: 'Zapisz',
		hasloZmienione: 'Hasło zmienione. Inne urządzenia zostały wylogowane.',
		wyloguj: 'Wyloguj',
		admin: 'Panel admina',
		limity: (a: number, b: number) => `Jedno konto może mieć do ${b} serwerów, w tym ${a} czekających na potwierdzenie.`
	},
	link: {
		tytul: 'Ustaw nowe hasło',
		opis: (e: string) => `Nowe hasło do konta ${e}.`,
		przycisk: 'Ustaw hasło',
		niewazny: 'Ten link nie jest już ważny. Poproś nas o nowy.'
	},
	wpis: {
		dodajTytul: 'Dodaj serwer',
		dodajOpis: 'Wpis jest darmowy. Po dodaniu potwierdzasz, że serwer jest Twój, krótkim kodem w jego MOTD.',
		adres: 'Adres',
		nazwa: 'Nazwa serwera',
		host: 'Host',
		hostPodp: 'Nazwa hosta albo adres IPv4, bez portu. Przykład: play.mojserwer.pl',
		port: 'Port statusu',
		portPodp: 'Zwykle 7171.',
		adresStaly: 'Adresu nie da się później zmienić. Żeby przenieść serwer, usuń wpis i dodaj go od nowa.',
		szczegoly: 'Szczegóły',
		szczegolyOpis: 'Obowiązkowa jest tylko nazwa. Wersję, stawki i liczbę graczy odczytujemy z samego serwera.',
		strona: 'Strona WWW',
		stronaPodp: 'Musi zaczynać się od https://',
		discord: 'Zaproszenie na Discord',
		discordPodp: 'https://discord.gg/… albo https://discord.com/invite/…',
		kraj: 'Kraj',
		jezyki: 'Języki',
		typ: 'Typ',
		mapa: 'Mapa',
		nieWybrano: 'nie wybrano',
		android: 'Ma klienta na Androida',
		start: 'Data i godzina startu (UTC)',
		startPodp: 'Tylko dla serwerów, które jeszcze nie ruszyły. Trafiają do działu Startują wkrótce.',
		opis: 'Opis',
		opisPodp: 'Zwykły tekst, do 4000 znaków. Linki nie są klikalne.',
		dodaj: 'Dodaj serwer',
		zapisz: 'Zapisz zmiany',
		zapisano: 'Zapisano.',
		popraw: 'Niektóre pola wymagają poprawy.',
		bledy: {
			nazwa: 'Podaj nazwę o długości od 2 do 64 znaków.',
			host: 'Podaj publiczną nazwę hosta albo adres IPv4, bez http:// i bez portu.',
			port: 'Tego portu nie można użyć. Port statusu to zwykle 7171.',
			strona: 'Adres strony musi zaczynać się od https:// i mieć najwyżej 200 znaków.',
			discord: 'To nie wygląda na link z zaproszeniem na Discord.',
			kraj: 'Wybierz kraj z listy.',
			start: 'Podaj datę i godzinę w ciągu najbliższych dwóch lat.',
			opis: 'Opis jest za długi.'
		},
		odmowa: {
			jest: 'Ten serwer jest już na liście. Jeśli jest Twój, napisz do nas.',
			twoj: 'Ten serwer masz już dodany.',
			limitOczekujacych: 'Zbyt wiele Twoich serwerów czeka na potwierdzenie. Najpierw potwierdź albo usuń któryś z nich.',
			limit: 'Masz już największą dozwoloną liczbę serwerów na jednym koncie.',
			limitDzienny: 'Dodano dziś z tego konta zbyt wiele serwerów. Spróbuj jutro.',
			limitHosta: 'Zbyt wiele serwerów czeka teraz na potwierdzenie. Spróbuj później.'
		},
		wroc: 'Twoje serwery',
		publiczna: 'Strona publiczna',
		naLiscie: 'Serwer jest na liście. Pytamy go o status co 5 minut.',
		zablokowany: 'Ten wpis został zablokowany przez administratora.',
		powod: 'Powód:',
		zablokowanyKontakt: 'Jeśli uważasz, że to pomyłka, napisz do nas:',
		potwierdz: {
			tytul: 'Potwierdź, że serwer jest Twój',
			ponownie: 'Adres IP tego serwera się zmienił, więc trzeba go potwierdzić ponownie. Do tego czasu nie ma go na liście.',
			krok1: 'Wpisz ten kod w dowolnym miejscu MOTD swojego serwera (linia motd w config.lua) albo w nazwie serwera:',
			krok2: 'Przeładuj konfigurację albo zrestartuj serwer, żeby jego status pokazywał nowy tekst.',
			krok3: 'Naciśnij przycisk poniżej. Sprawdzamy w ciągu minuty i próbujemy do 5 razy.',
			sprawdz: 'Sprawdź teraz',
			trwa: 'Sprawdzamy. Ta strona odświeża się sama co 10 sekund.',
			proba: (n: number, z: number) => `Wykorzystane próby: ${n} z ${z}.`,
			wynik: {
				brakKodu: 'Serwer odpowiedział, ale kodu nie było ani w MOTD, ani w nazwie.',
				duplikat: 'Inny serwer z listy używa już tego adresu IP i portu.',
				brakOdpowiedzi: 'Pod tym adresem i portem nie dostaliśmy poprawnej odpowiedzi statusu.'
			},
			wyczerpane: 'Wszystkie próby zostały wykorzystane. Usuń przyczynę i naciśnij przycisk ponownie.',
			limit: 'Za dużo sprawdzeń w ostatniej godzinie. Spróbuj później.',
			potem: 'Po potwierdzeniu możesz usunąć kod. Jeśli adres IP serwera się zmieni, poprosimy o ponowne potwierdzenie.',
			wygasa: (d: string) => `Niepotwierdzone wpisy są usuwane po 7 dniach. Ten wygaśnie ${d}.`
		},
		usun: {
			tytul: 'Usuń wpis',
			opis: 'Serwer zniknie z listy i przestaniemy go sprawdzać. Jego historia zostanie skasowana po 30 dniach.',
			zgoda: 'Tak, usuń ten serwer',
			przycisk: 'Usuń',
			usunieto: 'Serwer został usunięty.'
		}
	},
	admin: {
		tytul: 'Panel admina',
		wpisy: 'Wpisy serwerów',
		konta: 'Konta',
		dziennik: 'Ostatnie zdarzenia',
		wszystkie: 'wszystkie',
		kol: { serwer: 'Serwer', wlasciciel: 'Właściciel', stan: 'Stan', dodany: 'Dodany', email: 'E-mail', logowanie: 'Ostatnie logowanie', wpisy: 'Serwery', kiedy: 'Kiedy', co: 'Co', kto: 'Kto', szczegoly: 'Szczegóły' },
		bezWlasciciela: 'bez właściciela',
		zablokuj: 'Zablokuj',
		odblokuj: 'Odblokuj',
		powod: 'Powód (zobaczy go właściciel)',
		zablokujWpis: 'Zablokuj ten wpis',
		odblokujWpis: 'Odblokuj (wraca do oczekujących na potwierdzenie)',
		zablokowane: 'zablokowane',
		adminem: 'admin',
		link: 'Link do hasła',
		linkGotowy: (e: string) => `Jednorazowy link dla ${e}, ważny 24 godziny. Prześlij go właścicielowi konta samodzielnie:`,
		szukaj: 'Szukaj adresu e-mail',
		brak: 'Nic tu nie ma.',
		wykonano: 'Zrobione.',
		nieudane: 'Nic się nie zmieniło. Wpis albo konto może być już w innym stanie.'
	}
};

const slowniki: Record<Lang, SlownikKonta> = { en, pl };

export function slownikKonta(lang: Lang): SlownikKonta {
	return slowniki[lang];
}

export type { SlownikKonta };
