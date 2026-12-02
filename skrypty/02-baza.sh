#!/bin/bash
# Uruchamia bazę OTServRank: sekrety w /etc/otservrank (tworzone raz), start kontenera,
# czekanie na gotowość, migracje. Bezpieczne do ponownego uruchomienia.
# Wymaga zamontowanego wolumenu (skrypty/01-wolumen.sh).
# Użycie: sudo skrypty/02-baza.sh
set -euo pipefail
KAT=$(cd "$(dirname "$0")/.." && pwd)
OTS="$KAT/skrypty/otservrank.sh"
ETC=/etc/otservrank

[ "$(id -u)" -eq 0 ] || { echo "Uruchom przez sudo." >&2; exit 1; }
mountpoint -q /srv/otservrank/dane || { echo "Brak wolumenu /srv/otservrank/dane (najpierw 01-wolumen.sh)." >&2; exit 1; }

# Zabezpieczenie pamięci gry: nie startujemy, gdy wolnej pamięci jest za mało.
dostepne=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
if [ "$dostepne" -lt 600 ]; then
  echo "Za mało wolnej pamięci (${dostepne} MB < 600 MB). Nie uruchamiam bazy listy." >&2; exit 1
fi

install -d -m 700 -o root -g root "$ETC"
if [ ! -f "$ETC/db.env" ]; then
  umask 077
  haslo() { openssl rand -base64 33 | tr -d '/+=\n' | cut -c1-40; }
  {
    echo "POSTGRES_USER=otservrank"
    echo "POSTGRES_DB=otservrank"
    echo "POSTGRES_PASSWORD=$(haslo)"
    echo "APP_DB_PASSWORD=$(haslo)"
    echo "POLLER_DB_PASSWORD=$(haslo)"
  } > "$ETC/db.env"
  chmod 600 "$ETC/db.env"
  echo "Utworzono $ETC/db.env (hasła losowe, nigdzie niewyświetlane)."
fi

"$OTS" up -d db
for _ in $(seq 1 60); do
  stan=$(docker inspect -f '{{.State.Health.Status}}' otservrank-db-1 2>/dev/null || echo brak)
  [ "$stan" = "healthy" ] && break
  sleep 2
done
[ "$stan" = "healthy" ] || { echo "Baza nie jest gotowa (stan: $stan)." >&2; "$OTS" logs --tail 30 db >&2; exit 1; }

"$KAT/skrypty/migracje.sh"
docker stats --no-stream --format '{{.Name}}: {{.MemUsage}}' otservrank-db-1
