#!/bin/bash
# Etap 5: głosowanie.
#   sudo skrypty/09-glosy.sh instaluj    sól do skrótów głosujących, listy adresów serwerowni i VPN (timer dobowy)
#   sudo skrypty/09-glosy.sh turnstile   wpisanie kluczy Cloudflare Turnstile (pyta o nie, klucz tajny bez echa)
#   sudo skrypty/09-glosy.sh stan        co jest włączone
# Głosowanie działa dopiero, gdy jest sól i oba klucze Turnstile.
set -euo pipefail
KAT=$(cd "$(dirname "$0")/.." && pwd)
OTS="$KAT/skrypty/otservrank.sh"
ENV=/etc/otservrank/app.env
SD=/etc/systemd/system
[ "$(id -u)" = 0 ] || { echo "Uruchom przez sudo." >&2; exit 1; }
[ -f "$ENV" ] || { echo "Brak $ENV (najpierw skrypty/07-strona.sh)." >&2; exit 1; }

# Ustawia ZMIENNA=wartość w app.env bez pokazywania wartości (plik tylko dla roota).
ustaw() {
  local tmp; tmp=$(mktemp /etc/otservrank/.app.env.XXXXXX)
  grep -v "^$1=" "$ENV" > "$tmp" || true
  printf '%s=%s\n' "$1" "$2" >> "$tmp"
  chmod 600 "$tmp"; chown root:root "$tmp"
  mv "$tmp" "$ENV"
}
ma() { grep -q "^$1=." "$ENV"; }
restart_strony() {
  "$OTS" up -d --no-deps --force-recreate app >/dev/null
  for _ in $(seq 1 24); do
    [ "$(docker inspect -f '{{.State.Health.Status}}' otservrank-app-1 2>/dev/null)" = healthy ] && { echo "Strona: healthy"; return 0; }
    sleep 5
  done
  echo "Strona nie wstała, sprawdź: docker logs otservrank-app-1" >&2; return 1
}

case "${1:-}" in
  instaluj)
    if ! ma OTSR_GLOS_SOL; then
      ustaw OTSR_GLOS_SOL "$(openssl rand -hex 32)"
      echo "Sól do skrótów głosujących zapisana w $ENV."
    fi
    install -m 755 -o root -g root "$KAT/skrypty/bin/otservrank-listy-ip" /usr/local/sbin/otservrank-listy-ip
    cat > $SD/otservrank-listy-ip.service <<UNIT
[Unit]
Description=OTServRank: listy adresów serwerowni i VPN
Requires=docker.service
After=docker.service
OnFailure=otservrank-alarm@%n.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/otservrank-listy-ip
TimeoutStartSec=10min
Nice=15
PrivateTmp=true
NoNewPrivileges=yes
UNIT
    cat > $SD/otservrank-listy-ip.timer <<UNIT
[Unit]
Description=OTServRank: listy adresów serwerowni i VPN (raz na dobę)

[Timer]
OnCalendar=*-*-* 03:17:00
Unit=otservrank-listy-ip.service
Persistent=true
RandomizedDelaySec=600

[Install]
WantedBy=timers.target
UNIT
    systemctl daemon-reload
    systemctl enable --now otservrank-listy-ip.timer
    systemctl start otservrank-listy-ip.service
    journalctl -u otservrank-listy-ip.service -n 3 --no-pager -o cat
    restart_strony
    ;;
  turnstile)
    echo "Klucze z Cloudflare: Turnstile, widżet dla otservrank.com (Site Key i Secret Key)."
    read -r -p "Site Key (publiczny): " klucz
    read -r -s -p "Secret Key (nie pojawi się na ekranie): " sekret; echo
    wzor='^[0-9A-Za-z_-]{10,100}$'
    [[ "$klucz" =~ $wzor ]] || { echo "To nie wygląda na Site Key." >&2; exit 1; }
    [[ "$sekret" =~ $wzor ]] || { echo "To nie wygląda na Secret Key." >&2; exit 1; }
    ustaw OTSR_TURNSTILE_SITEKEY "$klucz"
    ustaw OTSR_TURNSTILE_SECRET "$sekret"
    unset sekret
    echo "Klucze zapisane w $ENV."
    restart_strony
    ;;
  stan)
    for z in OTSR_GLOS_SOL OTSR_TURNSTILE_SITEKEY OTSR_TURNSTILE_SECRET OTSR_REJESTRACJA; do
      if ma "$z"; then echo "$z: ustawione"; else echo "$z: brak"; fi
    done
    systemctl list-timers otservrank-listy-ip.timer --no-pager | sed -n 2p
    docker exec otservrank-db-1 psql -X -At -U otservrank -d otservrank -c "select 'zakresy serwerowni i VPN: ' || count(*) from ip_blocklist" 2>/dev/null || true
    ;;
  *)
    sed -n 2,6p "$0" | sed 's/^# \{0,1\}//'
    exit 1
    ;;
esac
