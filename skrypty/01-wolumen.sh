#!/bin/bash
# Osobne wolumeny listy, każdy jako plik z systemem XFS o stałym rozmiarze:
#   /srv/otservrank/dane   4 GB  baza danych
#   /srv/otservrank/kopie  2 GB  lokalne kopie bazy
# Cel: lista nigdy nie zapełni wspólnego dysku z Runarią (twardy limit rozmiaru).
# Montowanie przez jednostki systemd z nofail: błąd wolumenu nie blokuje startu systemu
# ani Dockera (najwyżej baza listy nie wystartuje, bo nie znajdzie katalogu).
# Użycie: sudo skrypty/01-wolumen.sh   (bezpieczne do ponownego uruchomienia)
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Uruchom przez sudo." >&2; exit 1; }

KAT=/srv/otservrank
install -d -m 711 -o root -g root "$KAT"

wolumen() { # nazwa rozmiar
  local nazwa=$1 rozmiar=$2
  local plik=$KAT/$nazwa.img mnt=$KAT/$nazwa jedn=srv-otservrank-$nazwa.mount
  if [ ! -f "$plik" ]; then
    local wolne; wolne=$(df --output=avail -B1G / | tail -1)
    if [ "$wolne" -lt 15 ]; then echo "Za mało miejsca na / (${wolne} GB), przerywam." >&2; exit 1; fi
    fallocate -l "$rozmiar" "$plik"   # miejsce zarezerwowane od razu, bez nadprzydziału
    chmod 600 "$plik"
    mkfs.xfs -q -L "otsr-$nazwa" "$plik"
    echo "Utworzono $plik ($rozmiar)."
  fi
  install -d -m 755 "$mnt"
  # Bez After=local-fs.target: systemd sam porządkuje montowania; z nofail jednostka nie
  # wchodzi do local-fs.target (brak cyklu, start systemu nie czeka na nią).
  cat > /etc/systemd/system/$jedn <<EOF
[Unit]
Description=OTServRank: wolumen $nazwa (limit $rozmiar)

[Mount]
What=$plik
Where=$mnt
Type=xfs
Options=nofail,loop,noatime,nodev,nosuid,noexec
TimeoutSec=30s

[Install]
WantedBy=multi-user.target
EOF
}

wolumen dane 4G
wolumen kopie 2G

# Docker startuje po zamontowaniu wolumenów (samo uporządkowanie, z limitem 30 s na montowanie;
# gdy wolumen zawiedzie, Docker i Runaria wstają normalnie).
install -d -m 755 /etc/systemd/system/docker.service.d
cat > /etc/systemd/system/docker.service.d/otservrank-wolumen.conf <<EOF
[Unit]
After=srv-otservrank-dane.mount srv-otservrank-kopie.mount
EOF

systemctl daemon-reload
for n in dane kopie; do
  systemctl enable --now "srv-otservrank-$n.mount"
  mountpoint -q "$KAT/$n" || { echo "Wolumen $n nie jest zamontowany." >&2; exit 1; }
done

# Katalog bazy: właściciel = użytkownik postgres z obrazu alpine (uid 70).
install -d -m 700 -o 70 -g 70 "$KAT/dane/postgres"
chmod 700 "$KAT/kopie"
install -d -m 700 -o root -g root "$KAT/kopie/godzinowa" "$KAT/kopie/dzienna" "$KAT/kopie/reczna"
df -h "$KAT/dane" "$KAT/kopie" | tail -2
