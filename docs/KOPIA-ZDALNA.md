# Kopia zdalna (Backblaze B2)

Kopie na serwerze chronią przed błędem w aplikacji, ale nie przed utratą VPS.
Dlatego raz dziennie najnowszy zrzut bazy jedzie do osobnego bucketu B2, zaszyfrowany.

## Stan (2026-12-03)

Włączone. Bucket `otservrank-kopie-dffc26` (prywatny, szyfrowanie SSE-B2, blokada usuwania
30 dni w trybie compliance, starsze wersje plików usuwane po 31 dniach), klucz
`otservrank-kopia-vps` tylko do tego bucketu (odczyt i zapis). Pierwsza kopia wysłana
i odtworzona próbnie (zgodna bajt w bajt). Po każdej kopii blokada wszystkich bieżących plików
repozytorium jest przedłużana do „dziś + 30 dni” (`otservrank-b2-blokada`), więc nawet po
przejęciu serwera ostatni dobry stan zostaje nieusuwalny przez co najmniej 30 dni.
Kontrola alarmuje, gdy brak udanej kopii od 48 h.

**Hasło szyfrowania jest tylko na serwerze** (`RESTIC_PASSWORD` w `/etc/otservrank/kopia-zdalna.env`).
Trzeba je przepisać do menedżera haseł, inaczej po utracie VPS kopii nie da się odczytać.
Uruchom to **samodzielnie we własnym terminalu SSH** (nie w sesji z asystentem, żeby hasło
nie trafiło do zapisu rozmowy):

```bash
sudo grep RESTIC_PASSWORD /etc/otservrank/kopia-zdalna.env
```

## Ręczna konfiguracja od zera

1. W Backblaze B2 załóż **prywatny** bucket tylko dla listy, np. `otservrank-kopie`
   (region EU, bez publicznego dostępu, osobny od kopii Runarii).
2. Utwórz **Application Key** ograniczony do tego jednego bucketu, uprawnienia Read and Write.
3. Wymyśl hasło szyfrowania kopii (min. 32 znaki) i zapisz je w menedżerze haseł.
   Bez tego hasła kopii nie da się odczytać, także nam.
4. Na serwerze utwórz plik (samodzielnie, nie wklejaj sekretów do czatu):

   ```bash
   sudo install -m 600 -o root -g root /dev/null /etc/otservrank/kopia-zdalna.env
   sudo nano /etc/otservrank/kopia-zdalna.env
   ```

   Zawartość (podmień wartości; endpoint z panelu bucketu, pole „Endpoint”):

   ```
   RESTIC_REPOSITORY=s3:https://s3.eu-central-003.backblazeb2.com/otservrank-kopie/baza
   RESTIC_PASSWORD=hasło-szyfrowania-z-punktu-3
   AWS_ACCESS_KEY_ID=keyID-z-punktu-2
   AWS_SECRET_ACCESS_KEY=applicationKey-z-punktu-2
   ```

5. Uruchom instalację:

   ```bash
   sudo ~/otservrank/skrypty/06-kopia-zdalna.sh
   ```

## Jak to działa

- Codziennie ok. 05:07, po kopii dziennej (04:23), wysyłany jest najnowszy zrzut,
  tylko jeśli zgadza się jego suma kontrolna i ma najwyżej 26 h (stary zrzut = błąd).
- Przechowywanie: 14 dziennych, 8 tygodniowych, 6 miesięcznych.
- Po wysłaniu: przedłużenie blokady usuwania wszystkich bieżących plików do dziś + 30 dni.
- W poniedziałki restic sprawdza 5% danych w buckecie.
- Błąd = powiadomienie (jak przy pozostałych kopiach), brak udanej kopii 48 h = alarm kontroli.

## Odtworzenie

### A. Serwer działa (np. zepsute dane w bazie)

```bash
sudo bash -c 'set -a; . /etc/otservrank/kopia-zdalna.env; set +a
  export RESTIC_CACHE_DIR=/var/cache/otservrank-restic
  restic snapshots
  restic restore latest --target /srv/otservrank/kopie/odtworzenie'
```

Potem zrzut (`.dump`) wgrywa się do bazy jak kopię lokalną:

```bash
sudo docker exec -i otservrank-db-1 pg_restore -U otservrank -d otservrank --clean --if-exists \
  < /srv/otservrank/kopie/odtworzenie/srv/otservrank/kopie/dzienna/otservrank-RRRRMMDD-GGMMSS.dump
```

### B. Serwer utracony (nowa maszyna)

1. Postaw listę od zera według README (wolumeny, baza: `skrypty/01-wolumen.sh`, `02-baza.sh`).
2. W B2 utwórz **nowy** klucz tylko do bucketu `otservrank-kopie-dffc26`, a stary
   (`otservrank-kopia-vps`) usuń.
3. Utwórz `/etc/otservrank/kopia-zdalna.env` jak w punkcie „Ręczna konfiguracja”, z hasłem
   szyfrowania z menedżera haseł i nowym kluczem. Dalej jak w punkcie A.

### C. Serwer przejęty przez atakującego

Atakujący z hasłem z serwera może uruchomić `restic forget --prune`. Pliki nie znikną
(blokada 30 dni, ukryte wersje trzymane 31 dni), ale `restic snapshots` może pokazać pustą listę.

1. Natychmiast usuń klucz `otservrank-kopia-vps` w panelu B2 (Application Keys).
2. Na czystej maszynie utwórz nowy klucz i odczytaj repozytorium **w stanie sprzed ataku**,
   np. rclone z widokiem bucketu na wybraną chwilę (data przed włamaniem, czas UTC):

   ```bash
   rclone copy --s3-version-at 2027-01-10T00:00:00Z :s3,provider=Other,endpoint=s3.eu-central-003.backblazeb2.com,env_auth=true:otservrank-kopie-dffc26/baza ./repo-przed-atakiem
   RESTIC_REPOSITORY=./repo-przed-atakiem restic snapshots
   ```

   (`env_auth=true` bierze klucz z `AWS_ACCESS_KEY_ID` i `AWS_SECRET_ACCESS_KEY`.)
3. Dalej odtworzenie jak w punkcie A, ale z lokalnej kopii repozytorium.
