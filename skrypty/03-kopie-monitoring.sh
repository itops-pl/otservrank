#!/bin/bash
# Instaluje kopie zapasowe i monitoring OTServRank (osobne od Runarii jednostki otservrank-*).
#   kopie na wolumenie /srv/otservrank/kopie: co godzinę (:47, 12 szt.), codziennie 04:23 (14 szt.),
#   test odtworzenia w poniedziałki 05:41
#   kontrola: co 5 min (wolumeny, dysk główny, kontenery, pamięć hosta + bezpiecznik, świeżość kopii)
#   powiadomienia: dziennik systemu, Telegram po uzupełnieniu /etc/otservrank/powiadomienia.env
# Kopia poza serwerem (Backblaze B2) dojdzie po założeniu bucketu przez właściciela.
# Użycie: sudo skrypty/03-kopie-monitoring.sh
set -euo pipefail
KAT=$(cd "$(dirname "$0")/.." && pwd)
SD=/etc/systemd/system
[ "$(id -u)" -eq 0 ] || { echo "Uruchom przez sudo." >&2; exit 1; }

for f in otservrank-powiadom otservrank-kopia otservrank-test-odtworzenia otservrank-kontrola; do
  install -m 755 -o root -g root "$KAT/skrypty/bin/$f" /usr/local/sbin/$f
done

UTWARDZENIE='ProtectHome=read-only
PrivateTmp=true
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectControlGroups=yes
NoNewPrivileges=yes'

cat > $SD/otservrank-alarm@.service <<EOF
[Unit]
Description=OTServRank: alarm (%i)

[Service]
Type=oneshot
TimeoutStartSec=2min
ExecStart=/usr/local/sbin/otservrank-powiadom "nie powiodło się: %i (journalctl -u %i)"
EOF

cat > $SD/otservrank-kopia@.service <<EOF
[Unit]
Description=OTServRank: kopia bazy (%i)
Requires=docker.service
After=docker.service srv-otservrank-dane.mount srv-otservrank-kopie.mount
OnFailure=otservrank-alarm@%n.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/otservrank-kopia %i
TimeoutStartSec=20min
Nice=15
IOSchedulingClass=idle
ProtectSystem=strict
ReadWritePaths=/srv/otservrank/kopie
$UTWARDZENIE
EOF

cat > $SD/otservrank-test-odtworzenia.service <<EOF
[Unit]
Description=OTServRank: test odtworzenia kopii
Requires=docker.service
After=docker.service
OnFailure=otservrank-alarm@%n.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/otservrank-test-odtworzenia
TimeoutStartSec=20min
Nice=15
IOSchedulingClass=idle
ProtectSystem=strict
ReadWritePaths=/srv/otservrank/kopie
$UTWARDZENIE
EOF

cat > $SD/otservrank-kontrola.service <<EOF
[Unit]
Description=OTServRank: kontrola stanu
After=docker.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/otservrank-kontrola
TimeoutStartSec=3min
StateDirectory=otservrank-kontrola
StateDirectoryMode=0700
ProtectSystem=strict
$UTWARDZENIE
EOF

timer() { # nazwa jednostka opis harmonogram
  cat > $SD/$1.timer <<EOF
[Unit]
Description=$3

[Timer]
$4
Unit=$2
Persistent=true
RandomizedDelaySec=60

[Install]
WantedBy=timers.target
EOF
}
timer otservrank-kopia-godzinowa otservrank-kopia@godzinowa.service "OTServRank: kopia godzinowa" "OnCalendar=*-*-* *:47:00"
timer otservrank-kopia-dzienna otservrank-kopia@dzienna.service "OTServRank: kopia dzienna" "OnCalendar=*-*-* 04:23:00"
timer otservrank-test-odtworzenia otservrank-test-odtworzenia.service "OTServRank: test odtworzenia" "OnCalendar=Mon *-*-* 05:41:00"
cat > $SD/otservrank-kontrola.timer <<EOF
[Unit]
Description=OTServRank: kontrola co 5 minut

[Timer]
OnBootSec=3min
OnUnitActiveSec=5min

[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
systemctl enable --now otservrank-kopia-godzinowa.timer otservrank-kopia-dzienna.timer \
  otservrank-test-odtworzenia.timer otservrank-kontrola.timer
systemctl list-timers 'otservrank-*' --no-pager
