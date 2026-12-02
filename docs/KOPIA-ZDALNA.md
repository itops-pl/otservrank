# Kopia zdalna (Backblaze B2)

Kopie na serwerze chronią przed błędem w aplikacji, ale nie przed utratą VPS.
Dlatego raz dziennie najnowszy zrzut bazy jedzie do osobnego bucketu B2, zaszyfrowany.

## Co robi właściciel (jednorazowo)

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
  tylko jeśli zgadza się jego suma kontrolna.
- Przechowywanie: 14 dziennych, 8 tygodniowych, 6 miesięcznych.
- W poniedziałki restic sprawdza 5% danych w buckecie.
- Błąd = powiadomienie (jak przy pozostałych kopiach).

## Odtworzenie

```bash
sudo bash -c 'set -a; . /etc/otservrank/kopia-zdalna.env; restic snapshots; restic restore latest --target /srv/otservrank/kopie/odtworzenie'
```
