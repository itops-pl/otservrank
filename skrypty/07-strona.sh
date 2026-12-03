#!/bin/bash
# Etap 3: kontener strony (SvelteKit). Zapora dla sieci strony, plik konfiguracji, budowa i start.
# Strona czyta bazę jako rola otsr_app i słucha tylko na 127.0.0.1:3100; z internetu widać ją
# dopiero po przełączeniu nginx: sudo skrypty/04-https.sh aplikacja [otwarta|cloudflare]
# Użycie: sudo skrypty/07-strona.sh
set -euo pipefail
KAT=$(cd "$(dirname "$0")/.." && pwd)
OTS="$KAT/skrypty/otservrank.sh"
[ "$(id -u)" = 0 ] || { echo "Uruchom przez sudo." >&2; exit 1; }

avail=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
[ "$avail" -ge 800 ] || { echo "Za mało wolnej pamięci ($avail MB < 800 MB), przerywam." >&2; exit 1; }

# 1. Konfiguracja strony (hasło z db.env; nic nie trafia na ekran ani do listy procesów).
# Najpierw, bo compose.yml wymaga tego pliku przy każdym poleceniu.
if [ ! -f /etc/otservrank/app.env ]; then
  pw=$(sed -n 's/^APP_DB_PASSWORD=//p' /etc/otservrank/db.env)
  [ -n "$pw" ] || { echo "Brak APP_DB_PASSWORD w db.env" >&2; exit 1; }
  umask 077
  {
    echo "PGHOST=db"
    echo "PGPORT=5432"
    echo "PGDATABASE=otservrank"
    echo "PGUSER=otsr_app"
    echo "PGPASSWORD=$pw"
  } > /etc/otservrank/app.env
  chown root:root /etc/otservrank/app.env
  chmod 600 /etc/otservrank/app.env
  unset pw
fi

# 2. Zapora z regułami dla sieci strony (przed startem kontenera).
install -m 755 -o root -g root "$KAT/skrypty/bin/otservrank-zapora" /usr/local/sbin/otservrank-zapora
install -m 755 -o root -g root "$KAT/skrypty/bin/otservrank-kontrola" /usr/local/sbin/otservrank-kontrola
systemctl restart otservrank-zapora.service
/usr/local/sbin/otservrank-zapora --sprawdz || { echo "Zapora nie stoi, przerywam." >&2; exit 1; }

# 3. Migracje bazy (gdyby doszły nowe).
"$KAT/skrypty/migracje.sh"

# 4. Budowa i start (baza i poller zostają, jak były).
"$OTS" build app
"$OTS" up -d --no-deps app

stan=brak
for _ in $(seq 1 24); do
  stan=$(docker inspect -f '{{.State.Health.Status}}' otservrank-app-1 2>/dev/null || echo brak)
  [ "$stan" = healthy ] && break
  sleep 5
done
echo "Strona: $stan"
docker logs --tail 5 otservrank-app-1
[ "$stan" = healthy ]

# 5. Strona główna musi odpowiedzieć z danymi z bazy.
kod=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 -H 'Host: otservrank.com' http://127.0.0.1:3100/)
echo "Strona główna na 127.0.0.1:3100: $kod"
[ "$kod" = 200 ]
