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
- **Atak na stronę.** Ruch wchodzi tylko przez Cloudflare, a nginx zrywa połączenia spoza Cloudflare. Atak bezpośrednio na IP i tak uderza w grę, z listą czy bez niej.
- **Dysk.** Baza i kopie leżą na osobnych wolumenach XFS (4 GB i 2 GB), więc lista nie zapełni dysku gry. Kontrola ostrzega przy 80% zajętości i przy < 5 GB wolnego na dysku głównym.

## Do zrobienia z przeglądu bezpieczeństwa (etap 1)

- Wpisy oczekujące (pending) odpytywać tylko na żądanie (przycisk „Sprawdź”, ok. 5 prób, limit wpisów oczekujących na konto), nie co 5 minut. Inaczej lista może posłużyć do sondowania cudzych adresów.
- Zapora dla podsieci pollera (DOCKER-USER): blokada RFC1918, 169.254/16 i adresów hosta poza tcp/7171. Wymaga zgody, bo dotyka wspólnej zapory hosta.
- Authenticated Origin Pulls w Cloudflare (po wydaniu certyfikatu), żeby tylko nasza strefa Cloudflare mogła łączyć się z nginx.
- Osobny adres wychodzący dla pollera (dodatkowy IP OVH albo mały VPS): usuwa ryzyko skarg abuse na IP gry.
- Content-Security-Policy razem ze stroną (etap 3).

- **Próg przeprowadzki na osobny VPS:** pierwszy atak, alarm pamięci, ponad ok. 500 serwerów albo pierwsza skarga abuse.
