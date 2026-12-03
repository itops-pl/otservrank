#!/bin/bash
# Etap 4: obsługa kont z serwera (to, czego celowo nie da się zrobić przez stronę).
# Użycie:
#   sudo skrypty/08-konta.sh rejestracja otwarta|zamknieta   włącza albo wyłącza zakładanie kont
#   sudo skrypty/08-konta.sh admin <e-mail>                  nadaje kontu prawa admina
#   sudo skrypty/08-konta.sh bez-admina <e-mail>             odbiera prawa admina
#   sudo skrypty/08-konta.sh wlasciciel <slug> <e-mail>      przypisuje wpis serwera do konta
#   sudo skrypty/08-konta.sh link <e-mail>                   jednorazowy link do ustawienia hasła (24 h)
#   sudo skrypty/08-konta.sh lista                           konta i liczba ich wpisów
set -euo pipefail
KAT=$(cd "$(dirname "$0")/.." && pwd)
OTS="$KAT/skrypty/otservrank.sh"
[ "$(id -u)" = 0 ] || { echo "Uruchom przez sudo." >&2; exit 1; }

# Wartości idą do psql jako zmienne (-v) i są cytowane przez psql (:'nazwa'), nigdy nie są wklejane w tekst SQL.
psql_db() { "$OTS" exec -T db psql -X -q -At -v ON_ERROR_STOP=1 -U otservrank -d otservrank "$@"; }
email() {
  local e; e=$(printf '%s' "${1:-}" | tr '[:upper:]' '[:lower:]')
  [[ "$e" =~ ^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$ ]] || { echo "Zły adres e-mail." >&2; exit 2; }
  printf '%s' "$e"
}

# Adres e-mail nie jest potwierdzany, więc przed nadaniem praw widać, kiedy i skąd konto powstało.
pokaz_konto() {
  psql_db -F ' | ' -v e="$1" <<'SQL'
SELECT 'konto ' || id, 'założone ' || to_char(created_at, 'YYYY-MM-DD HH24:MI'), 'z adresu ' || coalesce(host(created_ip), 'nieznanego'),
       'ostatnie logowanie ' || coalesce(to_char(last_login_at, 'YYYY-MM-DD HH24:MI'), 'nigdy')
FROM users WHERE email = :'e';
SQL
}

case "${1:-}" in
  rejestracja)
    case "${2:-}" in otwarta) w=1 ;; zamknieta) w=0 ;; *) echo "Podaj: otwarta albo zamknieta" >&2; exit 2 ;; esac
    f=/etc/otservrank/app.env
    [ -f "$f" ] || { echo "Brak $f (najpierw skrypty/07-strona.sh)." >&2; exit 1; }
    sed -i '/^OTSR_REJESTRACJA=/d' "$f"
    echo "OTSR_REJESTRACJA=$w" >> "$f"
    chmod 600 "$f"
    "$OTS" up -d --no-deps app >/dev/null
    for _ in $(seq 1 24); do
      [ "$(docker inspect -f '{{.State.Health.Status}}' otservrank-app-1 2>/dev/null)" = healthy ] && break
      sleep 5
    done
    echo "Rejestracja: ${2}. Strona: $(docker inspect -f '{{.State.Health.Status}}' otservrank-app-1)"
    ;;
  admin|bez-admina)
    e=$(email "${2:-}")
    [ "$1" = admin ] && w=true || w=false
    n=$(psql_db -v e="$e" -v w="$w" <<'SQL'
WITH u AS (UPDATE users SET is_admin = :'w'::boolean WHERE email = :'e' RETURNING id),
     l AS (INSERT INTO events (kind, user_id, detail) SELECT 'cli_admin', id, :'w' FROM u)
SELECT count(*) FROM u;
SQL
)
    [ "$n" = 1 ] || { echo "Nie ma konta $e." >&2; exit 1; }
    pokaz_konto "$e"
    echo "Konto $e: admin = $w"
    ;;
  wlasciciel)
    slug=${2:-}; e=$(email "${3:-}")
    [[ "$slug" =~ ^[a-z0-9](-?[a-z0-9])*$ ]] || { echo "Zły slug." >&2; exit 2; }
    n=$(psql_db -v s="$slug" -v e="$e" <<'SQL'
WITH u AS (UPDATE servers SET owner_id = (SELECT id FROM users WHERE email = :'e'), updated_at = now()
           WHERE slug = :'s' AND EXISTS (SELECT 1 FROM users WHERE email = :'e') RETURNING id, owner_id),
     l AS (INSERT INTO events (kind, user_id, server_id, detail) SELECT 'cli_owner', owner_id, id, :'s' FROM u)
SELECT count(*) FROM u;
SQL
)
    [ "$n" = 1 ] || { echo "Nie ma takiego wpisu albo konta." >&2; exit 1; }
    pokaz_konto "$e"
    echo "Wpis $slug należy teraz do $e"
    ;;
  link)
    e=$(email "${2:-}")
    # Losowy znacznik powstaje tutaj; do bazy idzie tylko jego skrót SHA-256 (tak samo jak na stronie).
    t=$(openssl rand -base64 32 | tr '+/' '-_' | tr -d '=\n')
    h=$(printf '%s' "$t" | sha256sum | cut -d' ' -f1)
    n=$(psql_db -v e="$e" -v h="$h" <<'SQL'
WITH u AS (SELECT id FROM users WHERE email = :'e' AND NOT blocked),
     d AS (DELETE FROM password_tokens WHERE user_id IN (SELECT id FROM u)),
     i AS (INSERT INTO password_tokens (token_hash, user_id, expires_at)
           SELECT decode(:'h', 'hex'), id, now() + interval '24 hours' FROM u RETURNING user_id),
     l AS (INSERT INTO events (kind, user_id) SELECT 'cli_link', user_id FROM i)
SELECT count(*) FROM i;
SQL
)
    [ "$n" = 1 ] || { echo "Nie ma konta $e albo jest zablokowane." >&2; exit 1; }
    echo "Jednorazowy link dla $e (ważny 24 godziny):"
    echo "https://otservrank.com/account/password/$t"
    ;;
  lista)
    psql_db -F ' | ' -c "SELECT u.id, u.email, CASE WHEN u.is_admin THEN 'admin' ELSE '' END, CASE WHEN u.blocked THEN 'zablokowane' ELSE '' END,
       to_char(u.created_at, 'YYYY-MM-DD'), (SELECT count(*) FROM servers s WHERE s.owner_id = u.id AND s.status <> 'archived')
       FROM users u ORDER BY u.id"
    ;;
  *)
    sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'
    exit 2
    ;;
esac
