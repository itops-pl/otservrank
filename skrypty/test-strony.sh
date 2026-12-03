#!/bin/bash
# Test strony z prawdziwą bazą: tymczasowa sieć (bez internetu), tymczasowy PostgreSQL z tymi samymi
# rolami i migracjami co produkcja, dane próbne z app/test/seed.sql, obraz strony zbudowany z app/.
# Po wszystkim sprząta. Niczego produkcyjnego nie dotyka.
# Użycie: sudo skrypty/test-strony.sh [katalog-na-podglad-html]
set -euo pipefail
KAT=$(cd "$(dirname "$0")/.." && pwd)
WYJSCIE=${1:-}
PG_IMG=$(sed -n 's/^ *image: *\(postgres:[^ ]*\)$/\1/p' "$KAT/compose.yml" | head -1)
NODE_IMG=$(sed -n 's/^FROM \(node:[^ ]*\).*/\1/p' "$KAT/app/Dockerfile" | head -1)
ID="otsr-test-$$"
NET="$ID-net"
# Hasła tylko w zmiennych środowiska (docker run -e NAZWA), nie w linii poleceń widocznej w ps.
export POSTGRES_PASSWORD=$(openssl rand -hex 16) POLLER_DB_PASSWORD=$(openssl rand -hex 16) APP_DB_PASSWORD=$(openssl rand -hex 16)

avail=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
[ "$avail" -ge 900 ] || { echo "Za mało wolnej pamięci ($avail MB), test pominięty." >&2; exit 1; }

sprzatanie() {
  docker rm -f "$ID-app" "$ID-db" >/dev/null 2>&1 || true
  docker network rm "$NET" >/dev/null 2>&1 || true
}
trap sprzatanie EXIT

docker build -q -t otservrank-app:test "$KAT/app" >/dev/null

docker network create --internal "$NET" >/dev/null
docker run -d --name "$ID-db" --network "$NET" --memory 256m --cpus 1 --pids-limit 128 \
  --label com.docker.compose.project=otservrank --oom-score-adj 1000 \
  -e POSTGRES_USER=otservrank -e POSTGRES_DB=otservrank -e POSTGRES_PASSWORD -e APP_DB_PASSWORD -e POLLER_DB_PASSWORD \
  -v "$KAT/db/init:/docker-entrypoint-initdb.d:ro" --tmpfs /var/lib/postgresql/data:size=384m \
  "$PG_IMG" >/dev/null
for _ in $(seq 1 60); do
  docker exec "$ID-db" pg_isready -h 127.0.0.1 -U otservrank -d otservrank >/dev/null 2>&1 && break
  sleep 1
done
for f in "$KAT"/db/migrations/[0-9][0-9][0-9]_*.sql "$KAT/app/test/seed.sql"; do
  docker exec -i "$ID-db" psql -X -q -v ON_ERROR_STOP=1 -U otservrank -d otservrank < "$f"
done

export PGPASSWORD=$APP_DB_PASSWORD
docker run -d --name "$ID-app" --network "$NET" --memory 256m --cpus 1 --pids-limit 128 \
  --label com.docker.compose.project=otservrank --oom-score-adj 1000 \
  --cap-drop ALL --security-opt no-new-privileges --read-only --tmpfs /tmp \
  -e PGHOST="$ID-db" -e PGPORT=5432 -e PGDATABASE=otservrank -e PGUSER=otsr_app -e PGPASSWORD \
  -e PORT=3000 -e HOST=0.0.0.0 -e ORIGIN=https://otservrank.com -e OTSR_NOINDEX=1 -e BODY_SIZE_LIMIT=16K \
  otservrank-app:test >/dev/null
for _ in $(seq 1 30); do
  docker exec "$ID-app" node -e "fetch('http://127.0.0.1:3000/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))" 2>/dev/null && break
  sleep 1
done

MONT=()
if [ -n "$WYJSCIE" ]; then
  mkdir -p "$WYJSCIE"; chown 1000:1000 "$WYJSCIE"
  MONT=(-v "$WYJSCIE:/wyjscie" -e WYJSCIE=/wyjscie)
fi
kod=0
docker run --rm --network "$NET" --memory 256m --cpus 1 --pids-limit 128 -u 1000:1000 \
  --cap-drop ALL --security-opt no-new-privileges --read-only --tmpfs /tmp \
  -e BAZA="http://$ID-app:3000" "${MONT[@]}" \
  -v "$KAT/app/test:/t:ro" -w /t "$NODE_IMG" node --test --test-concurrency=1 dym.ts || kod=$?
if [ "$kod" != 0 ]; then
  echo "--- dziennik strony ---" >&2
  docker logs --tail 40 "$ID-app" >&2 || true
fi
exit "$kod"
