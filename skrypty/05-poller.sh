#!/bin/bash
# Etap 2: zapora dla sieci pollera, migracje, plik konfiguracji, budowa i start pollera.
# Kolejność ma znaczenie: poller rusza dopiero, gdy zapora stoi i przeszła sprawdzenie.
# Użycie: sudo skrypty/05-poller.sh
set -euo pipefail
KAT=$(cd "$(dirname "$0")/.." && pwd)
OTS="$KAT/skrypty/otservrank.sh"
[ "$(id -u)" = 0 ] || { echo "Uruchom przez sudo." >&2; exit 1; }

avail=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
[ "$avail" -ge 500 ] || { echo "Za mało wolnej pamięci ($avail MB < 500 MB), przerywam." >&2; exit 1; }

# 1. Zapora (przed Dockerem przy starcie systemu, więc poller nigdy nie działa bez niej).
for f in otservrank-zapora otservrank-kontrola; do
  install -m 755 -o root -g root "$KAT/skrypty/bin/$f" "/usr/local/sbin/$f"
done
cat > /etc/systemd/system/otservrank-zapora.service <<'EOF'
[Unit]
Description=OTServRank: zapora sieci wyjściowej pollera
After=network-online.target systemd-resolved.service
Wants=network-online.target
Before=docker.service

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/usr/local/sbin/otservrank-zapora
Restart=on-failure
RestartSec=15

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable otservrank-zapora.service
systemctl restart otservrank-zapora.service
/usr/local/sbin/otservrank-zapora --sprawdz || { echo "Zapora nie stoi, przerywam." >&2; exit 1; }

# 2. Konfiguracja pollera (przed migracjami: compose.yml wymaga tego pliku) (hasło z db.env; nic nie trafia na ekran ani do listy procesów).
if [ ! -f /etc/otservrank/poller.env ]; then
  pw=$(sed -n 's/^POLLER_DB_PASSWORD=//p' /etc/otservrank/db.env)
  [ -n "$pw" ] || { echo "Brak POLLER_DB_PASSWORD w db.env" >&2; exit 1; }
  dev=$(ip -4 route show default | awk '{for (i=1;i<NF;i++) if ($i=="dev") {print $(i+1); exit}}')
  self=$(ip -4 -o addr show dev "$dev" scope global | awk '{split($4,a,"/"); print a[1]}' | paste -sd,)
  umask 077
  {
    echo "PGHOST=db"
    echo "PGPORT=5432"
    echo "PGDATABASE=otservrank"
    echo "PGUSER=otsr_poller"
    echo "PGPASSWORD=$pw"
    echo "SELF_IPS=$self"
  } > /etc/otservrank/poller.env
  chown root:root /etc/otservrank/poller.env
  chmod 600 /etc/otservrank/poller.env
  unset pw
fi

# 3. Migracje bazy.
"$KAT/skrypty/migracje.sh"

# 4. Budowa i start (baza zostaje, jak była).
"$OTS" build poller
"$OTS" up -d --no-deps poller

for _ in $(seq 1 24); do
  stan=$(docker inspect -f '{{.State.Health.Status}}' otservrank-poller-1 2>/dev/null || echo brak)
  [ "$stan" = healthy ] && break
  sleep 5
done
echo "Poller: $stan"
docker logs --tail 5 otservrank-poller-1
[ "$stan" = healthy ]
