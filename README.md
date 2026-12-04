# OTServRank

Globalna lista i ranking serwerów Open Tibia na otservrank.com. Projekt jest całkowicie oddzielony od Runarii, choć na start działa na tym samym VPS.

## Stan

| Element | Stan |
|---|---|
| `poller/` moduł odpytywania (status OT, port 7171) | gotowy rdzeń + testy (26/26), bez pętli z bazą |
| Baza PostgreSQL (`otservrank-db-1`) | działa, limit 192 MB, dane na osobnym wolumenie 4 GB |
| Kopie i monitoring (`skrypty/03`) | działa: kopie co godzinę i codziennie, test odtworzenia, kontrola co 5 min |
| otservrank.com (`skrypty/04`) | działa przez Cloudflare (SSL Full strict), strona „Wkrótce”, certyfikat LE do 2027-03-02 |
| Strona (`app/`, `otservrank-app-1`) | działa: ranking, filtry, strona serwera z wykresem, EN/PL; limit 256 MB |
| Konta i wpisy (`app/`, migracja 005) | działa: rejestracja, logowanie, dodawanie serwera z kodem w MOTD, panel właściciela i admina |
| Głosy, regulamin, polityka (migracja 006) | działa: głos bez konta z Turnstile, kolumna „Głosy”, listy adresów serwerowni i VPN, flagi podejrzanych liczb w panelu admina |
| płatne wyróżnienia (Stripe) | etap 6 |

Decyzje i plan opisuje [docs/PLAN.md](docs/PLAN.md).

## Instalacja (kolejno, każdy skrypt można uruchomić ponownie)

| Skrypt | Co robi |
|---|---|
| `sudo skrypty/01-wolumen.sh` | plik XFS 4 GB pod `/srv/otservrank/dane` (limit dysku dla listy) |
| `sudo skrypty/02-baza.sh` | sekrety w `/etc/otservrank/db.env`, start bazy, migracje |
| `sudo skrypty/03-kopie-monitoring.sh` | kopie co godzinę i codziennie, test odtworzenia, kontrola co 5 min, bezpiecznik pamięci |
| `sudo skrypty/04-https.sh [wkrotce\|aplikacja] [otwarta\|cloudflare]` | nginx + certyfikat; tryb strony i bramka „tylko Cloudflare” |
| `sudo skrypty/05-poller.sh` | zapora, migracje, start sprawdzarki |
| `sudo skrypty/07-strona.sh` | zapora sieci strony, migracje, budowa i start strony na 127.0.0.1:3100 |
| `sudo skrypty/08-konta.sh ...` | rejestracja otwarta/zamknięta, nadanie admina, przypisanie wpisu do konta, link do hasła |
| `sudo skrypty/09-glosy.sh instaluj\|turnstile\|stan` | sól głosów i dobowe listy adresów serwerowni/VPN; wpisanie kluczy Turnstile (klucz tajny bez echa) |

Na co dzień: `sudo skrypty/otservrank.sh ps|logs db|...`, migracje `sudo skrypty/migracje.sh`.

## Testy

Bez Node na hoście. Testy idą w kontenerze z limitem pamięci i bez sieci:

```bash
sudo docker run --rm --network none --memory 256m --memory-swap 256m --read-only --cap-drop ALL \
  --security-opt no-new-privileges --user 1000:1000 -v "$PWD/poller:/app:ro" -w /app \
  node:24-bookworm-slim node --test test/*.test.ts
```

Strona: testy logiki tak samo jak wyżej z katalogiem `app` (`node --test test/logika.test.ts`),
a test żywej aplikacji na tymczasowej bazie z danymi próbnymi: `sudo skrypty/test-strony.sh`.

Ręczne sprawdzenie jednego serwera:

```bash
sudo docker run --rm --memory 128m --read-only --cap-drop ALL --user 1000:1000 -e SELF_IPS=57.129.190.63 \
  -v "$PWD/poller:/app:ro" -w /app node:24-bookworm-slim node src/cli.ts play.runaria.pl 7171
```

## Zasady oddzielenia od Runarii

- Osobny projekt Compose `otservrank`, osobne sieci Dockera, baza w sieci bez wyjścia na świat.
- Twarde limity pamięci bez swapu i `oom_score_adj: 1000`, żeby przy braku RAM system zabił listę, a nie grę. Bezpiecznik zatrzymuje listę, gdy wolnej pamięci hosta zostaje < 250 MB.
- Dane na osobnym wolumenie 4 GB, więc lista nie zapełni dysku gry.
- Sekrety w `/etc/otservrank/` (root, 600). Nic z `/etc/runaria` ani `~/runaria`.
- Osobny blok nginx z własnymi strefami limitów (`otsr_*`), ruch tylko z Cloudflare (poza ścieżką Let's Encrypt).
- Jednostki systemd z prefiksem `otservrank-`, kopie w `/var/backups/otservrank`.
- Odpytywanie: tylko publiczne IPv4, porty od 1024 bez typowych usług, adres tego hosta tylko na 7171.
