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
  docker rm -f "$ID-app" "$ID-db" "$ID-ts" >/dev/null 2>&1 || true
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

# Udawany Cloudflare Turnstile (sieć testowa nie ma internetu).
export SEKRET=test-sekret-tajny-456
docker run -d --name "$ID-ts" --network "$NET" --memory 128m --cpus 0.5 --pids-limit 64 -u 1000:1000 \
  --label com.docker.compose.project=otservrank --cap-drop ALL --security-opt no-new-privileges --read-only \
  -e SEKRET -v "$KAT/app/test:/t:ro" -w /t "$NODE_IMG" node turnstile-atrapa.ts >/dev/null
# Kilka zakresów „serwerowni” dla testu głosów.
docker exec -i "$ID-db" psql -X -q -v ON_ERROR_STOP=1 -U otservrank -d otservrank >/dev/null <<'SQL'
INSERT INTO ip_blocklist (net, source) VALUES ('192.0.2.0/24', 'test'), ('2001:db8:dead::/48', 'test');
SQL

export PGPASSWORD=$APP_DB_PASSWORD
export OTSR_GLOS_SOL=$(openssl rand -hex 32)
docker run -d --name "$ID-app" --network "$NET" --memory 256m --cpus 1 --pids-limit 128 \
  --label com.docker.compose.project=otservrank --oom-score-adj 1000 \
  --cap-drop ALL --security-opt no-new-privileges --read-only --tmpfs /tmp \
  -e PGHOST="$ID-db" -e PGPORT=5432 -e PGDATABASE=otservrank -e PGUSER=otsr_app -e PGPASSWORD \
  -e PORT=3000 -e HOST=0.0.0.0 -e ORIGIN=https://otservrank.com -e OTSR_NOINDEX=1 -e BODY_SIZE_LIMIT=64K \
  -e ADDRESS_HEADER=x-real-ip -e OTSR_REJESTRACJA=1 -e OTSR_GLOS_SOL \
  -e OTSR_TURNSTILE_SITEKEY=test-klucz-publiczny-123 -e OTSR_TURNSTILE_SECRET=$SEKRET \
  -e OTSR_TURNSTILE_URL=http://$ID-ts:8080/siteverify \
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
# testuj plik [opcje dockera...]
testuj() {
  local plik=$1; shift
  docker run --rm --network "$NET" --memory 256m --cpus 1 --pids-limit 128 -u 1000:1000 \
    --cap-drop ALL --security-opt no-new-privileges --read-only --tmpfs /tmp \
    -e BAZA="http://$ID-app:3000" "$@" \
    -v "$KAT/app/test:/t:ro" -w /t "$NODE_IMG" node --test --test-concurrency=1 "$plik"
}
testuj dym.ts "${MONT[@]}" || kod=$?

# Konta: faza 1 (rejestracja, logowanie, wpisy), potem skrypt udaje pollera i nadaje admina, faza 2.
if [ "$kod" = 0 ]; then
  testuj konta-dym.ts -e FAZA=1 || kod=$?
fi
if [ "$kod" = 0 ]; then
  docker exec -i "$ID-db" psql -X -q -v ON_ERROR_STOP=1 -U otservrank -d otservrank >/dev/null <<'SQL'
UPDATE users SET is_admin = true WHERE email = 'admin-etap4@otservrank-test.net';
SELECT poller_mark_verified(id, '198.51.100.77') FROM servers
  WHERE host = 'proba1.otservrank-test.net' AND owner_id = (SELECT id FROM users WHERE email = 'a-etap4@otservrank-test.net');
DELETE FROM verify_requests WHERE server_id IN (SELECT id FROM servers WHERE status = 'verified');
INSERT INTO server_state (server_id, last_check_at, last_ok_at, online, unique_online, max_players)
  SELECT id, now(), now(), 12, 9, 100 FROM servers WHERE host = 'proba1.otservrank-test.net' AND status = 'verified';
UPDATE verify_requests SET attempts = 5, last_attempt_at = now(), last_error = 'token_missing'
  WHERE server_id = (SELECT id FROM servers WHERE host = 'proba3.otservrank-test.net');
SQL
  testuj konta-dym.ts -e FAZA=2 "${MONT[@]}" || kod=$?
fi
if [ "$kod" = 0 ]; then
  testuj glosy-dym.ts || kod=$?
fi
# Przegląd podejrzanych liczb i sprzątanie muszą działać z prawami strony (otsr_app), tak jak
# wołane są na produkcji; sprzątanie musi usunąć głosy starsze niż 48 godzin.
if [ "$kod" = 0 ]; then
  docker exec -i "$ID-db" psql -X -q -At -v ON_ERROR_STOP=1 -U otservrank -d otservrank <<'SQL' || kod=$?
INSERT INTO votes (server_id, day, voter, at)
  SELECT id, current_date - 3, decode(repeat('ab', 32), 'hex'), now() - interval '3 days'
  FROM servers WHERE status = 'verified' ORDER BY id LIMIT 1;
SET ROLE otsr_app;
SELECT 'flagi: ' || app_detect_fakes();
SELECT 'sprzatanie: ' || app_cleanup();
RESET ROLE;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM votes WHERE at < now() - interval '48 hours') THEN
    RAISE EXCEPTION 'sprzątanie nie usunęło starych głosów';
  END IF;
END $$;
SQL
fi
if [ "$kod" != 0 ]; then
  echo "--- dziennik strony ---" >&2
  docker logs --tail 40 "$ID-app" >&2 || true
fi
exit "$kod"
