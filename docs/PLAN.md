# Plan i decyzje

## Decyzje właściciela (2026-12-02)

- Hosting: na razie ten sam VPS co Runaria, wszystko odseparowane.
- Stos: SvelteKit + PostgreSQL. Odpytywanie jako osobny kontener (Node 24, bez zależności w rdzeniu).
- Języki: EN i PL, potem PT-BR.
- Ranking domyślnie po unikalnych graczach (atrybut `unique` w statusie Canary/TFS).
- Logowanie: e-mail i hasło, bez Discord/Google na start.
- Poczta i Stripe: później.

## Etapy

1. Fundament: repo, rdzeń odpytywania z testami, schemat bazy, wolumeny z limitem, baza uruchomiona, kopie lokalne z testem odtworzenia, kontrola i bezpiecznik pamięci, nginx + strona „Wkrótce”.
2. Pętla odpytywania z bazą, łączenie pomiarów (godzinowe po 7 dniach, dzienne po 90), zapora dla pollera, kopia poza serwerem (osobny bucket B2).
3. Strona: lista, filtry, strona serwera, wykresy, SEO (hreflang, sitemap, schema.org), EN/PL.
4. Konta, dodawanie serwera z kodem w MOTD, panel właściciela i admina.
5. Głosy (Turnstile, limity, blokada serwerowni i VPN), wykrywanie fałszywych liczb, regulamin i polityka. Start testowy.
6. Płatne wyróżnienia przez osobne konto Stripe.

Przy każdym etapie osobny agent przeglądu bezpieczeństwa.

## Ryzyka wspólnego VPS

- **Pamięć.** Limity listy razem: db 192 MB + poller 128 MB + app 256 MB = 576 MB. Przed uruchomieniem strony trzeba mieć co najmniej ok. 1,2 GB wolnego RAM.
- **Wspólny adres IP.** Odpytywanie idzie z adresu gry. Właściciele listowanych serwerów to zobaczą, a przy dużej skali mogą przyjść skargi abuse do OVH na VPS z grą. Na start: tylko zweryfikowane serwery, raz na 5 min, najwyżej 20 naraz, strona `/bot` z wyjaśnieniem.
- **Atak na stronę.** Ruch wchodzi przez Cloudflare. W trybie „aplikacja” nginx zrywa połączenia spoza Cloudflare (bramka „cloudflare”); w trybie „Wkrótce” bramka jest otwarta, patrz stan etapu 3. Atak bezpośrednio na IP i tak uderza w grę, z listą czy bez niej.
- **Dysk.** Baza i kopie leżą na osobnych wolumenach XFS (4 GB i 2 GB), więc lista nie zapełni dysku gry. Kontrola ostrzega przy 80% zajętości i przy < 5 GB wolnego na dysku głównym.

## Do zrobienia z przeglądu bezpieczeństwa (etap 1)

- ~~Wpisy oczekujące odpytywać tylko na żądanie~~ (etap 2: tabela verify_requests, 5 prób w ciągu godziny, jeden adres IP raz na minutę). Limit wpisów oczekujących na konto zostaje do etapu 4.
- ~~Zapora dla podsieci pollera~~ (etap 2: tabela mangle, własne łańcuchy OTSR-*, bez ruszania DOCKER-USER/ufw).
- Authenticated Origin Pulls w Cloudflare (po wydaniu certyfikatu), żeby tylko nasza strefa Cloudflare mogła łączyć się z nginx.
- Osobny adres wychodzący dla pollera (dodatkowy IP OVH albo mały VPS): usuwa ryzyko skarg abuse na IP gry.
- Content-Security-Policy razem ze stroną (etap 3).

- **Próg przeprowadzki na osobny VPS:** pierwszy atak, alarm pamięci, ponad ok. 500 serwerów albo pierwsza skarga abuse.

## Stan etapu 2 (2026-12-02)

Działa: kontener `otservrank-poller-1` (128 MB, sieci `db` i `wyjscie` 172.30.11.0/24), zapora
`otservrank-zapora.service` (zamknięta przy błędzie, sprawdzana co 5 min przez kontrolę),
migracje 002 i 003, Runaria jako pierwszy zweryfikowany wpis. Sieć bazy bez adresu hosta.
Kopia zdalna B2 działa od 2026-12-03 (bucket `otservrank-kopie-dffc26`, blokada usuwania przedłużana codziennie, docs/KOPIA-ZDALNA.md). Strona https://otservrank.com/bot opisuje sprawdzarkę (kontakt contact@otservrank.com).

## Do zrobienia z przeglądu bezpieczeństwa (etap 2), dla etapów 3–4

- Użytkownikowi pokazywać tylko „brak poprawnej odpowiedzi statusu”, nigdy surowego kodu błędu
  (refused/timeout/not_xml), żeby weryfikacja nie służyła za skaner portów.
- Limity na konto: liczba wpisów, prośby o weryfikację na godzinę; limit wpisów na adres IP i nazwę hosta.
- Wpisy oczekujące wygasają (np. po 7 dniach) albo unikalność (host, port) tylko dla zweryfikowanych,
  żeby nikt nie zajął cudzej nazwy hosta zawczasu.
- Flaga, gdy `reportedIp` z odpowiedzi różni się od adresu, z którym się łączymy, albo nazwa kopiuje
  zweryfikowany serwer (podszywanie przez pośrednika TCP).
- Pola z odpowiedzi serwerów (`reported_name`, `software`, `motd` itd.) są już po dekodowaniu encji:
  strona musi je zawsze escapować.

## Stan etapu 3: wygląd i logo (2026-12-03)

Właściciel ograniczył etap 3 do wyglądu i logo. Wybrany kierunek H2, opis w `docs/WYGLAD.md`.
- Zrobione: logo i ikony w `deploy/www/static/`, strona „Wkrótce” i `/bot` w nowym stylu, wspólny arkusz `otsr.css`, ścisłe Content-Security-Policy w trybie „Wkrótce”.
- Dalej: aplikacja SvelteKit ze stroną główną według makiety H2 (tabela, zakładki wersji, boczne ramki), karta serwera, formularz dodawania. Pliki czcionek IBM Plex z własnej domeny.
- Z przeglądu bezpieczeństwa (2026-12-03): w trybie „aplikacja” dodać Content-Security-Policy na poziomie serwera albo w aplikacji (dziś jest tylko w trybie „Wkrótce”). Adresy e-mail na stronach są w znacznikach `email_off`, bo ochrona adresów Cloudflare wstrzykuje skrypt, którego nasze CSP nie przepuszcza.
- Bramka „tylko Cloudflare” (2026-12-03): wyłączona na prośbę właściciela w trybie „Wkrótce”. Jego sieć podawała dla otservrank.com adres serwera zamiast adresów Cloudflare (stary wpis z czasu wydawania certyfikatu, nawet przy pytaniu 1.1.1.1), więc nginx zrywał mu połączenia (444). Bramka jest teraz osobnym plikiem: `sudo skrypty/04-https.sh wkrotce otwarta` albo `... aplikacja cloudflare`. Przed startem aplikacji (logowanie, formularze) włączyć ją z powrotem i wtedy wrócić do Authenticated Origin Pulls.

## Stan etapu 3: strona (2026-12-03)

Działa kontener `otservrank-app-1` (SvelteKit 3, Node 24, 256 MB, port tylko 127.0.0.1:3100, sieci `db` i `www`).
Kod w `app/`, uruchomienie `sudo skrypty/07-strona.sh`, przełączenie domeny `sudo skrypty/04-https.sh aplikacja [otwarta|cloudflare]`.

- Strony (EN bez przedrostka, PL pod `/pl`): ranking `/`, nowe `/new`, startujące `/soon`, kraje `/countries`, pomoc `/help`, serwer `/server/<slug>` z wykresem (24 h, 7 dni, 30 dni, rok), `sitemap.xml`, `robots.txt`. `/bot` zostaje statyczny w nginx.
- Bez skryptów w przeglądarce: strony składa serwer (`csr = false`), wykresy i paski to SVG rysowane na serwerze, filtry to zwykłe linki. Dzięki temu CSP w trybie „aplikacja” zakazuje wszystkich skryptów.
- Baza: rola `otsr_app`, tylko odczyt. Lista wszystkich zweryfikowanych serwerów jest trzymana w pamięci i odświeżana co 30 s (statystyki z pomiarów co 10 min), więc ruch na stronie nie przekłada się na zapytania do bazy. Historia do wykresu: pamięć na 60 s, najwyżej 400 wpisów. Przy kilku tysiącach serwerów filtrowanie trzeba będzie przenieść do SQL.
- Ranking: unikalni gracze; gdy serwer ich nie podaje, liczba postaci z tyldą (~). Serwer jest „online”, gdy ostatnia udana odpowiedź ma mniej niż 20 min. Niewidziane dłużej niż 30 dni znikają z list, ich strona zostaje.
- Zakładki wersji i filtry powstają z danych (pokazują tylko to, co jest na liście).
- Zapora: sieć strony 172.30.12.0/24 nie może otwierać żadnych nowych połączeń (łańcuch `OTSR-WWW` w `otservrank-zapora`).
- Indeksowanie wyłączone do startu: `OTSR_NOINDEX=1` w `compose.yml` (nagłówek `X-Robots-Tag: noindex`). Przy starcie usunąć tę zmienną i przebudować kontener.
- Testy: `app/test/logika.test.ts` (logika), `sudo skrypty/test-strony.sh [katalog]` (żywa aplikacja na tymczasowej bazie z danymi próbnymi; z katalogiem zapisuje strony do podglądu).
- Poza zakresem (etap 4 i dalej): konta, formularz dodawania serwera, głosy, wyróżnienia, flagi krajów jako obrazki, własne pliki czcionki IBM Plex.

Domena od 2026-12-03 działa w trybie „aplikacja”, bramka otwarta (decyzja właściciela, patrz wyżej).
Powrót do strony „Wkrótce”: `sudo skrypty/04-https.sh wkrotce otwarta`.

Przegląd bezpieczeństwa strony (agent, 2026-12-03): bez poważnych luk. Poprawione po przeglądzie:

- Migracja 004: `otsr_app` nie ma żadnych praw zapisu i czyta tylko wybrane kolumny (bez kodu weryfikacji, adresów IP i powodu blokady). Etap 4 musi dodać wąskie prawa zapisu osobną migracją.
- Zapora dopasowuje sieć strony także po interfejsie (`otsr-www`), a z mostu pollera przepuszcza tylko jego własne adresy.
- Link zmiany języka na stronie błędu nie może już wskazać innej domeny (adresy zaczynające się od `//`).
- Zapytania o historię: jedno naraz na serwer i zakres, najwyżej dwa równoległe. Po błędzie bazy lista i statystyki są ponawiane z przerwą.
- Teksty od serwerów są czyszczone ze znaków sterujących i znaków kierunku pisma.
- Budowa obrazu ma limit pamięci Node (384 MB), żeby nie zabrać pamięci grze.

Do zrobienia przed etapem 4: włączyć bramkę Cloudflare (i Authenticated Origin Pulls) za zgodą właściciela, założyć skrzynkę contact@otservrank.com.

## Stan etapu 4: konta i wpisy (2026-12-03)

Kod w `app/` (strony `/login`, `/register`, `/account`, `/admin`, także pod `/pl`), baza w migracji 005, obsługa z serwera w `skrypty/08-konta.sh`.

- **Konta.** E-mail i hasło (co najmniej 10 znaków, skrót scrypt N=2^15, r=8, p=3, liczony po jednym naraz, żeby logowania nie zajęły całej pamięci kontenera). Adres e-mail nie jest potwierdzany, bo poczty jeszcze nie ma. Zapomniane hasło: jednorazowy link ważny 24 h, który wystawia admin w panelu albo `sudo skrypty/08-konta.sh link <e-mail>`.
- **Sesje.** Ciasteczko `__Host-otsr` (HttpOnly, Secure, SameSite=Lax), w bazie tylko skrót identyfikatora. Ważne 30 dni od ostatniego użycia, najdłużej 180 dni. Najwyżej 10 sesji na konto (najstarsza wypada). Zmiana hasła i blokada konta kończą wszystkie sesje, a zmiana hasła unieważnia też wystawione linki.
- **Formularze.** Bez skryptów w przeglądarce. Ochrona przed wysłaniem z obcej strony: SvelteKit odrzuca POST bez zgodnego nagłówka Origin. Strony publiczne nie czytają sesji, więc dalej są jednakowe dla wszystkich i mogą być w pamięci podręcznej; strony konta mają `Cache-Control: no-store` (rozpoznawane po trasie, nie po zapisie adresu, więc `/%61ccount` też).
- **Dodawanie serwera.** Nazwa, host, port statusu i dane opisowe. Wpis dostaje kod `otservrank-…`; właściciel wpisuje go w MOTD albo nazwie serwera i naciska „Sprawdź teraz”. Sprawdza poller (najwyżej 5 prób, raz na minutę na adres IP). Właściciel widzi tylko ogólny wynik, nigdy surowego kodu błędu.
- **Reguły adresów.** Adres (host, port) zajmuje dopiero wpis zweryfikowany albo zablokowany; wpis oczekujący niczego nie rezerwuje i znika po 7 dniach. Wpis zablokowany, który był kiedyś zweryfikowany, dalej trzyma adres i IP, więc blokady nie da się obejść nowym wpisem. „Blokada” wpisu nigdy niezweryfikowanego to przeniesienie do archiwum: adresu nie zajmuje, żeby nikt nie mógł cudzego adresu zająć samym zgłoszeniem. Adresu wpisu nie da się zmienić (usuń i dodaj od nowa).
- **Limity.** Na konto: 5 wpisów oczekujących, 20 wszystkich, 10 dodań na dobę, 20 próśb o sprawdzenie na godzinę; liczone w jednej transakcji z blokadą, więc zgłoszenia wysłane naraz limitu nie przebijają. W całej liście najwyżej 3000 wpisów oczekujących. Limitu wpisów oczekujących na host nie ma celowo (pozwalał obcym zablokować dodanie cudzego serwera). Z jednego adresu IP 5 nowych kont na dobę (IPv6 liczone siecią /64, także w nginx). Logowanie: 8 złych haseł na parę adres IP i e-mail w 15 minut, 30 na adres IP, 60 wszystkich prób na godzinę z adresu. W całym serwisie 30 nowych kont na godzinę (`OTSR_KONTA_NA_GODZINE`). nginx: 10 żądań na minutę na logowanie i rejestrację, 30 wysłanych formularzy na minutę z adresu.
- **Prawa w bazie.** `otsr_app` wstawia wpisy tylko jako oczekujące i zmienia tylko dane opisowe. Statusu, właściciela, adresu i kodu nie zmienia. Usunięcie, prośba o sprawdzenie, blokada i odblokowanie idą przez funkcje (`app_server_remove`, `app_verify_request`, `admin_server_ban`, `admin_server_unban`). Weryfikuje dalej wyłącznie poller.
- **Panel admina** (`/admin`, dla innych kont wygląda jak strona 404): wpisy wszystkich stanów, blokada z powodem i odblokowanie (wpis wraca do oczekujących), konta, blokada konta (usuwa też jego wpisy nigdy niezweryfikowane), link do hasła, dziennik zdarzeń. Prawa admina nadaje tylko `sudo skrypty/08-konta.sh admin <e-mail>`. Z panelu nie da się zablokować konta admina ani wystawić mu linku.
- **Dziennik** (`events`): rejestracje, logowania, dodania i zmiany wpisów, działania admina. Trzymany 90 dni. Nieudane logowania liczymy tylko w pamięci, żeby atak nie zapełniał bazy.
- **Sprzątanie** co godzinę (`app_cleanup`): wygasłe sesje i linki, wpisy niepotwierdzone przez 7 dni, archiwum po 30 dniach.
- **Rejestracja** jest wyłączona, dopóki w `/etc/otservrank/app.env` nie ma `OTSR_REJESTRACJA=1` (`sudo skrypty/08-konta.sh rejestracja otwarta`).
- **Testy:** `app/test/konta.test.ts` (logika) i `app/test/konta-dym.ts` (żywa aplikacja, dwie fazy; między nimi skrypt udaje pollera). Uruchamia je `sudo skrypty/test-strony.sh`.

Przegląd bezpieczeństwa etapu 4 (2026-12-03): bez luk krytycznych i poważnych, 14 uwag średnich i niskich. Poprawione przed wdrożeniem: rozpoznawanie stron prywatnych po trasie, limity nginx dla IPv6 po sieci /64, limity dodawania wpisów w transakcji, limit rejestracji rezerwowany przed zapisem, zdjęty limit na host, blokada wpisu niezweryfikowanego jako archiwum, sprzątanie po blokadzie konta, niedziałający licznik globalny, `updated_at` ustawiany wyzwalaczem (aplikacja nie ma do niego prawa), sprzątanie dziennika partiami, limit sesji, kody linków do hasła poza logami, jedna kolejka scrypt, adres strony tylko z widocznych znaków ASCII, jedna postać zapisu nazwy.

Znane ograniczenia (do etapu 5 i dalej):

- Blokada logowania po e-mailu: ktoś, kto zna cudzy adres, może złymi hasłami z wielu adresów IP utrudnić właścicielowi logowanie (100 prób na godzinę na e-mail). Świadomy kompromis do czasu Turnstile.
- Blokadę wpisu da się obejść nowym adresem IP albo przekierowaniem portu. Wymaga ręcznej reakcji admina.
- Poller zapisuje wynik sprawdzenia od razu, więc czas odpowiedzi zdradza trochę o sieci docelowej, a host z rotacją DNS może być sprawdzany pod różnymi adresami. Do poprawy w pollerze: zapis wyników po całej partii i limit różnych celów na konto.
- Przejęta rola `otsr_app` nadal może przez funkcje archiwizować i blokować wpisy (nie może ich weryfikować ani zmieniać adresów).

- Bez poczty nie ma potwierdzenia adresu e-mail. Ktoś może założyć konto na cudzy adres; do czasu poczty rozwiązuje to admin.
- Nie ma jeszcze regulaminu ani polityki prywatności. Formularz rejestracji mówi krótko, jakie dane przechowujemy.
- Nie ma zabezpieczenia przed automatami typu Turnstile (wymaga skryptu w przeglądarce i zmiany CSP). Na razie pole-pułapka i limity.
- Brak usuwania konta przez użytkownika i brak zmiany adresu e-mail.
- Wpis Runarii nie ma właściciela. Po założeniu konta: `sudo skrypty/08-konta.sh wlasciciel runaria <e-mail>`.


## Stan etapu 5: głosy, regulamin, polityka (2026-12-04)

Decyzje właściciela (2026-12-04): dokumenty na tę samą firmę co Runaria; głosować może każdy bez konta; głosy nie zmieniają miejsca w rankingu (osobna kolumna i sortowanie); zgoda na widżet Turnstile i dobowe pobieranie publicznych list adresów („zrób jak uważasz”).

- **Regulamin i polityka** (`/terms`, `/privacy`, także `/pl/…`; teksty w `app/src/lib/dokumenty/`). Wiążąca wersja polska, angielska to tłumaczenie. Dane firmy wyłącznie w `app/src/lib/firma.ts`; dopóki są puste, dokumenty pokazują w ich miejscu informację, że zostaną uzupełnione. Przy każdej zmianie treści podbić `WERSJA_DOKUMENTOW`. Linki w stopce, w mapie strony. Rejestracja wymaga zaznaczenia akceptacji, data trafia do `users.terms_accepted_at`.
- **Głosy** (`/server/<slug>/vote`): jeden głos na serwer na dobę UTC z jednego łącza, najwyżej 20 serwerów na dobę z łącza, a z jednej sieci IPv6 /32 najwyżej 50 głosów na serwer na dobę (limity w funkcji `app_vote`, strona ich nie zmieni). Łącze to IPv4 albo sieć IPv6 /56. Baza dostaje tylko skróty HMAC z solą `OTSR_GLOS_SOL` (w `/etc/otservrank/app.env`); to dane pseudonimizowane, nie anonimowe. Pojedyncze głosy żyją 48 h, dalej zostają dzienne liczby (`vote_counts`, 400 dni). nginx nie zapisuje zapytań do strony głosu w dzienniku. Strona głosu jest prywatna (no-store). Limity: 60 prób z łącza na godzinę, 1200 głosów w serwisie na minutę (liczone dopiero po Turnstile, więc śmieciowe żądania nie wyłączą głosowania), nginx 30 POST na minutę.
- **Turnstile**: rejestracja i głosowanie. Klucze w `app.env` (`sudo skrypty/09-glosy.sh turnstile`). Bez kluczy głosowanie pokazuje „ruszy wkrótce”, a rejestracja działa bez widżetu. Weryfikacja sprawdza też domenę i akcję tokenu. Strony z widżetem mają w nginx własne CSP (skrypt i ramka `challenges.cloudflare.com`); reszta strony nadal bez skryptów. Kontener strony nadal nie ma wyjścia do internetu ani DNS: weryfikację wysyła do nginx na hoście (`172.30.12.1:8445`, blok na końcu `otservrank.conf`), który przepuszcza tylko POST na siteverify do `challenges.cloudflare.com` ze sprawdzeniem certyfikatu. Zapora wpuszcza z sieci strony tylko ten port (mangle `OTSR-WWW` i filter `INPUT` przed UFW); z zewnątrz port zamyka UFW.
- **Serwerownie i VPN**: `otservrank-listy-ip` raz na dobę pobiera listy X4BNet lists_vpn (datacenter i vpn, IPv4 i IPv6; m.in. tunele Hurricane Electric 2001:470::/32), sprawdza każdą linię i podmienia `ip_blocklist` w jednej transakcji. Strażnik: gdy pokrycie IPv4 albo liczba zakresów zmienia się o ponad 30%, lista nie jest ładowana i usługa kończy się błędem (`systemctl status otservrank-listy-ip`); po sprawdzeniu `sudo otservrank-listy-ip --wymus`. Głos z takiego adresu dostaje komunikat o VPN.
- **Podejrzane liczby graczy**: co godzinę `app_detect_fakes()` przegląda dobę pomiarów: więcej graczy niż miejsc, unikalnych więcej niż online, płaska linia przez dobę, brak nocnego spadku, nagły skok ×3. Flagi widzi tylko admin (`/admin`), oznacza je jako sprawdzone; nic nie dzieje się automatycznie. Admin może też wyzerować głosy serwera.
- **Testy**: `app/test/glosy-dym.ts` z udawanym Turnstile (`turnstile-atrapa.ts`), w `sudo skrypty/test-strony.sh`; ten sam skrypt woła wykrywanie i sprzątanie z prawami `otsr_app` i sprawdza, że głosy starsze niż 48 h znikają.
- **Przegląd bezpieczeństwa (2026-12-04)** poprawione przed wdrożeniem: migracja 006 bez `SET LOCAL ROLE otsr_owner` (sprzątanie by nie działało, funkcje z prawami superużytkownika), tabela tymczasowa w funkcji wykrywania, głosy z IPv6 bez list i z tanimi sieciami /48, limit całego serwisu do wyczerpania śmieciami, szerokie wyjście strony do całego Cloudflare i DNS, dziennik nginx wiążący adres z głosem na 14 dni, nieścisłości w regulaminie i polityce. Zostaje: Authenticated Origin Pulls w Cloudflare (zgoda właściciela, razem z bramką „tylko Cloudflare”), opcja Cloudflare „Pseudo IPv4” ma zostać wyłączona.

Do zrobienia przez właściciela: dane firmy do `firma.ts` (nazwa, adres, NIP, ewentualnie REGON/KRS), skrzynka contact@otservrank.com.

## Etap 6: sklep z reklamami, rozpoznanie (2026-12-04)

Jak sprzedaje otservlist.org (stan z 2026-12-04, z ich strony /advertise i panelu klienta; nie kopiujemy tekstów ani wyglądu):

- Waluta wirtualna („gold coins”): 250 = 25 €, 500 = 50 €, 1000 (+50) = 100 €, 2000 (+200) = 200 €, 5000 (+750) = 500 €. Płatność PayPal i kryptowaluty.
- Podświetlenie na liście: 185 monet/tydzień, 740/miesiąc, do tego +30 punktów w rankingu.
- Ramka „featured” u góry każdej strony (do 12 serwerów rotowanych): 100 monet/tydzień, 400/miesiąc.
- Odliczanie do startu nad listą, jeden serwer naraz: 90 €/dzień (zamawiane przez formularz kontaktowy).
- Banery CPC 468×60, 300×250, 125×125: 0,06 € za klik, minimum 6 €, jeden klik z IP liczony raz, moderacja banerów do 24 h, panel statystyk.
- W panelu: kupno monet, banery, kampanie, vouchery.

Propozycja dla OTServRank (do decyzji właściciela):

- Ceny wprost w EUR i PLN, bez wirtualnej waluty (mniej kroków dla klienta, brak przedpłaconego salda do rozliczania). Płatność Stripe Checkout: karta, BLIK, Przelewy24; faktura automatycznie.
- Produkty: wyróżnienie na liście (tydzień, miesiąc), miejsce w ramce „Polecane”, odliczanie startu jako miejsce na górze strony (dzień), później banery z liczeniem kliknięć jak wyżej.
- Uczciwość rankingu jako wyróżnik: płatne wiersze są nad tabelą, oznaczone gwiazdką i bez numeru, ale nie dostają punktów i nie zmieniają kolejności rankingu (inaczej niż +30 punktów na otservlist).
- Panel klienta w /account: zakup, daty ważności, faktury, statystyki wyświetleń i kliknięć wyróżnienia.
- Wymagania przed startem: regulamin i polityka prywatności (etap 5), konto Stripe właściciela, dane firmy tylko w regulaminie i na fakturze.
