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
