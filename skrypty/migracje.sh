#!/bin/bash
# Wykonuje brakujące migracje z db/migrations (w kolejności nazw), każdą raz.
# Każdy plik sam robi BEGIN/COMMIT i wpis do schema_migrations.
# Użycie: sudo skrypty/migracje.sh
set -euo pipefail
KAT=$(cd "$(dirname "$0")/.." && pwd)
OTS="$KAT/skrypty/otservrank.sh"

psql_db() { "$OTS" exec -T db psql -X -v ON_ERROR_STOP=1 -U otservrank -d otservrank "$@"; }

istnieje=$(psql_db -Atc "select to_regclass('public.schema_migrations') is not null")
zrobione=""
[ "$istnieje" = "t" ] && zrobione=$(psql_db -Atc "select version from schema_migrations")

n=0
for f in "$KAT"/db/migrations/[0-9][0-9][0-9]_*.sql; do
  wersja=$(basename "$f" .sql)
  [[ "$wersja" =~ ^[0-9]{3}_[a-z0-9_]+$ ]] || { echo "Zła nazwa migracji: $wersja" >&2; exit 1; }
  if grep -qxF "$wersja" <<<"$zrobione"; then continue; fi
  echo "Migracja $wersja..."
  psql_db -q < "$f"
  # Plik musi sam zapisać swoją wersję (w tej samej transakcji); inaczej to błąd migracji.
  [ "$(psql_db -Atc "select count(*) from schema_migrations where version = '$wersja'")" = 1 ] ||
    { echo "Migracja $wersja nie zapisała wersji w schema_migrations" >&2; exit 1; }
  n=$((n + 1))
done
echo "Wykonano migracji: $n."
