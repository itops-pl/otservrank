#!/bin/bash
# Pobiera aktualne zakresy IPv4 Cloudflare i zapisuje dwa pliki dla nginx:
#   /etc/nginx/snippets/otservrank-cloudflare-geo.conf     (geo: kto może się łączyć)
#   /etc/nginx/snippets/otservrank-cloudflare-realip.conf  (set_real_ip_from)
# Po zapisie: nginx -t i reload tylko gdy test przejdzie; inaczej przywraca poprzednie pliki.
# Użycie: sudo deploy/nginx/odswiez-cloudflare.sh
set -euo pipefail

DIR=/etc/nginx/snippets
GEO=$DIR/otservrank-cloudflare-geo.conf
REALIP=$DIR/otservrank-cloudflare-realip.conf
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

curl -fsS --max-time 15 --proto '=https' https://www.cloudflare.com/ips-v4 -o "$TMP/v4"
# Każda linia musi być zakresem IPv4/CIDR; za mało linii = coś nie tak, nic nie zmieniamy.
# Oktety 0-255, prefiks 8-32 (nigdy 0.0.0.0/0 ani zbyt szerokie zakresy).
OCT='(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])'
if grep -Evq "^($OCT\.){3}$OCT/([89]|[12][0-9]|3[0-2])\$" "$TMP/v4"; then
  echo "Nieoczekiwana treść listy Cloudflare, przerywam." >&2; exit 1
fi
n=$(wc -l < "$TMP/v4")
if [ "$n" -lt 10 ] || [ "$n" -gt 100 ]; then echo "Podejrzana liczba zakresów: $n" >&2; exit 1; fi

{ echo "# wygenerowano $(date -Is) przez odswiez-cloudflare.sh"; sed 's/$/ 1;/' "$TMP/v4"; } > "$TMP/geo"
{ echo "# wygenerowano $(date -Is) przez odswiez-cloudflare.sh"; sed 's/^/set_real_ip_from /; s/$/;/' "$TMP/v4"; } > "$TMP/realip"

install -d -m 755 "$DIR"
for f in "$GEO" "$REALIP"; do rm -f "$f.bak"; [ -f "$f" ] && cp -p "$f" "$f.bak"; done
install -m 644 "$TMP/geo" "$GEO"
install -m 644 "$TMP/realip" "$REALIP"

if wynik=$(nginx -t 2>&1); then
  systemctl reload nginx
  echo "Zaktualizowano $n zakresów Cloudflare."
else
  echo "nginx -t nie przeszedł, przywracam poprzednie pliki:" >&2
  echo "$wynik" >&2
  # Przywróć poprzednie pliki; przy pierwszym uruchomieniu usuń nowe, żeby nie zostawić
  # nginx w stanie, w którym nie wstanie po restarcie (to zabrałoby też stronę Runarii).
  for f in "$GEO" "$REALIP"; do if [ -f "$f.bak" ]; then mv "$f.bak" "$f"; else rm -f "$f"; fi; done
  nginx -t
  exit 1
fi
