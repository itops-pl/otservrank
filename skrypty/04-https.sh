#!/bin/bash
# Włącza otservrank.com w nginx: zakresy Cloudflare, certyfikat Let's Encrypt (HTTP-01),
# pełny blok serwera w trybie „Wkrótce” albo „aplikacja”. Nie dotyka runaria.conf.
# Każda zmiana plików nginx idzie jako całość: kopia wszystkich podmienianych plików,
# jeden nginx -t, reload tylko po udanym teście; przy błędzie przywrócenie WSZYSTKICH plików.
#
# WARUNEK: rekordy A otservrank.com i www w Cloudflare wskazują ten serwer. Pierwszy
# certyfikat: najprościej z szarą chmurką (DNS only), potem włączyć proxy i tryb SSL
# „Full (strict)”. Zmiana DNS tylko za zgodą właściciela.
# Użycie: sudo skrypty/04-https.sh [wkrotce|aplikacja] [otwarta|cloudflare]
#   tryb domyślny: wkrotce
#   bramka domyślna: otwarta dla „wkrotce”, cloudflare dla „aplikacja”
#     cloudflare = połączenia spoza Cloudflare zrywane (444), otwarta = obsługiwane
set -euo pipefail
KAT=$(cd "$(dirname "$0")/.." && pwd)
TRYB=${1:-wkrotce}
[ "$TRYB" = wkrotce ] || [ "$TRYB" = aplikacja ] || { echo "Tryb: wkrotce albo aplikacja" >&2; exit 2; }
if [ "$TRYB" = aplikacja ]; then BRAMKA=${2:-cloudflare}; else BRAMKA=${2:-otwarta}; fi
[ "$BRAMKA" = otwarta ] || [ "$BRAMKA" = cloudflare ] || { echo "Bramka: otwarta albo cloudflare" >&2; exit 2; }
[ "$(id -u)" -eq 0 ] || { echo "Uruchom przez sudo." >&2; exit 1; }

SITE=/etc/nginx/sites-available/otservrank.conf
LINK=/etc/nginx/sites-enabled/otservrank.conf
SN=/etc/nginx/snippets
CERT=/etc/letsencrypt/live/otservrank.com/fullchain.pem
ACME=/var/www/otservrank-acme

# zastosuj "źródło:cel" ... -> kopie, podmiana, test, reload albo pełne przywrócenie.
zastosuj() {
  local kopie; kopie=$(mktemp -d)
  local para zrodlo cel i=0 linkbyl=0
  [ -L "$LINK" ] && linkbyl=1
  for para in "$@"; do
    cel=${para#*:}
    [ -f "$cel" ] && cp -p "$cel" "$kopie/$i"
    i=$((i + 1))
  done
  i=0
  for para in "$@"; do
    zrodlo=${para%%:*}; cel=${para#*:}
    install -m 644 "$zrodlo" "$cel"
    i=$((i + 1))
  done
  ln -sfn "$SITE" "$LINK"
  local wynik
  if wynik=$(nginx -t 2>&1); then
    systemctl reload nginx
    rm -rf "$kopie"
    return 0
  fi
  echo "nginx -t nie przeszedł, przywracam wszystkie pliki:" >&2
  echo "$wynik" >&2
  i=0
  for para in "$@"; do
    cel=${para#*:}
    if [ -f "$kopie/$i" ]; then mv "$kopie/$i" "$cel"; else rm -f "$cel"; fi
    i=$((i + 1))
  done
  [ "$linkbyl" = 1 ] || rm -f "$LINK"
  rm -rf "$kopie"
  nginx -t
  exit 1
}

install -d -m 755 "$SN" /var/www/otservrank "$ACME/.well-known/acme-challenge"
# Kolejność: najpierw pliki statyczne, potem konfiguracja nginx, na końcu strony HTML.
# Nowa strona odwołuje się do /static/, więc nie może wyjść przed blokiem, który je serwuje.
install -d -m 755 /var/www/otservrank/static
for f in "$KAT"/deploy/www/static/*; do
  [ -f "$f" ] && [ ! -L "$f" ] || continue
  case "$f" in *.css|*.svg|*.ico|*.png) ;; *) continue ;; esac
  install -m 644 "$f" "/var/www/otservrank/static/$(basename "$f")"
done
strony() { local f; for f in index.html bot.html; do install -m 644 "$KAT/deploy/www/$f" "/var/www/otservrank/$f"; done; }
# Pierwsza instalacja: strony muszą istnieć, zanim nginx dostanie pełny blok.
[ -f /var/www/otservrank/index.html ] || strony

# 1. Zakresy Cloudflare (skrypt ma własny test i przywracanie, działa też bez naszego bloku).
"$KAT/deploy/nginx/odswiez-cloudflare.sh"

# 2. Pierwszy certyfikat: tymczasowy blok tylko na porcie 80.
if [ ! -f "$CERT" ]; then
  zastosuj "$KAT/deploy/nginx/otservrank-bootstrap.conf:$SITE"
  # Sprawdzenie drogi z internetu: plik z losową treścią musi wrócić pod obiema nazwami.
  # Dzięki temu nie prosimy Let's Encrypt o certyfikat, gdy DNS dalej wskazuje parking OVH.
  znak=$(openssl rand -hex 16)
  echo "$znak" > "$ACME/.well-known/acme-challenge/test-$znak"
  for h in otservrank.com www.otservrank.com; do
    # Kilka prób: przeładowanie nginx kończy się asynchronicznie.
    got=""
    for _ in 1 2 3 4 5; do
      got=$(curl -fsS --max-time 10 "http://$h/.well-known/acme-challenge/test-$znak" 2>/dev/null || true)
      [ "$got" = "$znak" ] && break
      sleep 2
    done
    if [ "$got" != "$znak" ]; then
      rm -f "$ACME/.well-known/acme-challenge/test-$znak"
      echo "$h nie trafia do tego serwera (DNS albo Cloudflare). Certyfikatu nie zamawiam." >&2; exit 1
    fi
  done
  rm -f "$ACME/.well-known/acme-challenge/test-$znak"
  certbot certonly --webroot -w "$ACME" --non-interactive --agree-tos \
    --key-type ecdsa --cert-name otservrank.com -d otservrank.com -d www.otservrank.com \
    --deploy-hook "nginx -t && systemctl reload nginx"
fi

# 3. Pełny blok serwera razem z plikami pomocniczymi (jedna zmiana, jeden test).
zastosuj \
  "$KAT/deploy/nginx/otservrank-proxy.conf:$SN/otservrank-proxy.conf" \
  "$KAT/deploy/nginx/otservrank-naglowki.conf:$SN/otservrank-naglowki.conf" \
  "$KAT/deploy/nginx/tryb-$TRYB.conf:$SN/otservrank-tryb.conf" \
  "$KAT/deploy/nginx/bramka-$BRAMKA.conf:$SN/otservrank-bramka.conf" \
  "$KAT/deploy/nginx/otservrank.conf:$SITE"
strony

# 4. Comiesięczne odświeżanie zakresów Cloudflare.
install -m 755 -o root -g root "$KAT/deploy/nginx/odswiez-cloudflare.sh" /usr/local/sbin/otservrank-odswiez-cloudflare
cat > /etc/systemd/system/otservrank-cloudflare.service <<EOF
[Unit]
Description=OTServRank: odświeżenie zakresów IP Cloudflare w nginx
OnFailure=otservrank-alarm@%n.service

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/otservrank-odswiez-cloudflare
EOF
cat > /etc/systemd/system/otservrank-cloudflare.timer <<EOF
[Unit]
Description=OTServRank: odświeżenie zakresów Cloudflare (co miesiąc)

[Timer]
OnCalendar=monthly
RandomizedDelaySec=6h
Persistent=true

[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload
systemctl enable --now otservrank-cloudflare.timer
echo "otservrank.com włączone w trybie: $TRYB, bramka: $BRAMKA"
