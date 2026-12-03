#!/bin/bash
# Kopia zdalna do Backblaze B2. Uruchamiać DOPIERO, gdy właściciel założy bucket i klucz
# oraz wypełni /etc/otservrank/kopia-zdalna.env (instrukcja: docs/KOPIA-ZDALNA.md).
# Użycie: sudo skrypty/06-kopia-zdalna.sh
set -euo pipefail
KAT=$(cd "$(dirname "$0")/.." && pwd)
SD=/etc/systemd/system
[ "$(id -u)" = 0 ] || { echo "Uruchom przez sudo." >&2; exit 1; }
[ -f /etc/otservrank/kopia-zdalna.env ] || { echo "Najpierw /etc/otservrank/kopia-zdalna.env (docs/KOPIA-ZDALNA.md)." >&2; exit 1; }
command -v restic >/dev/null || { echo "Brak programu restic (apt install restic)." >&2; exit 1; }
chown root:root /etc/otservrank/kopia-zdalna.env
chmod 600 /etc/otservrank/kopia-zdalna.env

for f in otservrank-kopia-zdalna otservrank-b2-blokada otservrank-kontrola; do
  install -m 755 -o root -g root "$KAT/skrypty/bin/$f" "/usr/local/sbin/$f"
done
install -d -m 700 -o root -g root /var/cache/otservrank-restic

cat > $SD/otservrank-kopia-zdalna.service <<'EOF'
[Unit]
Description=OTServRank: kopia zdalna (B2)
After=network-online.target srv-otservrank-kopie.mount
Wants=network-online.target
OnFailure=otservrank-alarm@%n.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/otservrank-kopia-zdalna
TimeoutStartSec=1h
Nice=15
IOSchedulingClass=idle
MemoryMax=300M
ProtectSystem=strict
ReadWritePaths=/var/cache/otservrank-restic
ProtectHome=yes
PrivateTmp=true
PrivateDevices=yes
ProtectProc=invisible
ProtectKernelTunables=yes
ProtectKernelModules=yes
ProtectKernelLogs=yes
ProtectControlGroups=yes
ProtectClock=yes
ProtectHostname=yes
RestrictAddressFamilies=AF_INET AF_INET6 AF_UNIX
RestrictNamespaces=yes
LockPersonality=yes
SystemCallFilter=@system-service
SystemCallArchitectures=native
CapabilityBoundingSet=
NoNewPrivileges=yes
EOF

cat > $SD/otservrank-kopia-zdalna.timer <<'EOF'
[Unit]
Description=OTServRank: kopia zdalna codziennie po kopii dziennej

[Timer]
OnCalendar=*-*-* 05:07:00
RandomizedDelaySec=10min
Persistent=true

[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
/usr/local/sbin/otservrank-kopia-zdalna --init
systemctl start otservrank-kopia-zdalna.service
systemctl enable --now otservrank-kopia-zdalna.timer
systemctl list-timers otservrank-kopia-zdalna.timer --no-pager
