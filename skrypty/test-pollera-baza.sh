#!/bin/bash
# Test pollera z prawdziwą bazą: tymczasowa sieć (bez internetu), tymczasowy PostgreSQL
# z tymi samymi rolami i migracjami co produkcja, testy w kontenerze Node. Po wszystkim sprząta.
# Niczego produkcyjnego nie dotyka. Użycie: sudo skrypty/test-pollera-baza.sh
set -euo pipefail
KAT=$(cd "$(dirname "$0")/.." && pwd)
PG_IMG=$(sed -n 's/^ *image: *\(postgres:[^ ]*\)$/\1/p' "$KAT/compose.yml" | head -1)
NODE_IMG=node:24-bookworm-slim
ID="otsr-test-$$"
NET="$ID-net"
PW_ADMIN=$(openssl rand -hex 16)
PW_POLLER=$(openssl rand -hex 16)
# Hasła tylko w zmiennych środowiska (docker run -e NAZWA), nie w linii poleceń widocznej w ps.
export POSTGRES_PASSWORD=$PW_ADMIN POLLER_DB_PASSWORD=$PW_POLLER APP_DB_PASSWORD=$(openssl rand -hex 16)
export PG_ADMIN_URL PG_POLLER_URL

avail=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
[ "$avail" -ge 600 ] || { echo "Za mało wolnej pamięci ($avail MB), test pominięty." >&2; exit 1; }

sprzatanie() { docker rm -f "$ID-db" >/dev/null 2>&1 || true; docker network rm "$NET" >/dev/null 2>&1 || true; }
trap sprzatanie EXIT

docker network create --internal "$NET" >/dev/null
docker run -d --name "$ID-db" --network "$NET" --memory 256m --cpus 1 --pids-limit 128 \
  --label com.docker.compose.project=otservrank --oom-score-adj 1000 \
  -e POSTGRES_USER=otservrank -e POSTGRES_DB=otservrank -e POSTGRES_PASSWORD -e APP_DB_PASSWORD -e POLLER_DB_PASSWORD \
  -v "$KAT/db/init:/docker-entrypoint-initdb.d:ro" --tmpfs /var/lib/postgresql/data:size=256m \
  "$PG_IMG" >/dev/null

for _ in $(seq 1 60); do
  # pg_isready z -h czeka na serwer docelowy, nie na tymczasowy z etapu inicjalizacji
  docker exec "$ID-db" pg_isready -h 127.0.0.1 -U otservrank -d otservrank >/dev/null 2>&1 && break
  sleep 1
done
for f in "$KAT"/db/migrations/[0-9][0-9][0-9]_*.sql; do
  docker exec -i "$ID-db" psql -X -q -v ON_ERROR_STOP=1 -U otservrank -d otservrank < "$f"
done

PG_ADMIN_URL="postgres://otservrank:$PW_ADMIN@$ID-db:5432/otservrank"
PG_POLLER_URL="postgres://otsr_poller:$PW_POLLER@$ID-db:5432/otservrank"
docker run --rm --network "$NET" --memory 256m --cpus 1 --pids-limit 128 -u 1000:1000 \
  --cap-drop ALL --security-opt no-new-privileges --read-only --tmpfs /tmp \
  -e PG_ADMIN_URL -e PG_POLLER_URL \
  -v "$KAT/poller:/app:ro" -w /app "$NODE_IMG" node --test --test-concurrency=1 test/db.itest.ts
