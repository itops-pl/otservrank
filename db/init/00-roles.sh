#!/bin/sh
# Uruchamiane raz, przy tworzeniu pustej bazy. Hasła ról przychodzą z /etc/otservrank/db.env.
# Role:
#   otsr_owner  - właściciel tabel i funkcji, BEZ superusera i bez logowania (migracje robią SET ROLE),
#   otsr_app    - strona, tylko DML,
#   otsr_poller - odpytywanie: czyta adresy serwerów, zapisuje stan i pomiary.
set -eu
: "${APP_DB_PASSWORD:?brak APP_DB_PASSWORD}"
: "${POLLER_DB_PASSWORD:?brak POLLER_DB_PASSWORD}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v app_pw="$APP_DB_PASSWORD" -v poller_pw="$POLLER_DB_PASSWORD" <<'SQL'
REVOKE ALL ON DATABASE otservrank FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
CREATE ROLE otsr_owner NOLOGIN;
GRANT CREATE, USAGE ON SCHEMA public TO otsr_owner;
CREATE ROLE otsr_app LOGIN PASSWORD :'app_pw' CONNECTION LIMIT 10;
CREATE ROLE otsr_poller LOGIN PASSWORD :'poller_pw' CONNECTION LIMIT 4;
ALTER ROLE otsr_app SET statement_timeout = '5s';
ALTER ROLE otsr_poller SET statement_timeout = '10s';
ALTER ROLE otsr_app SET idle_in_transaction_session_timeout = '30s';
ALTER ROLE otsr_poller SET idle_in_transaction_session_timeout = '30s';
GRANT CONNECT ON DATABASE otservrank TO otsr_app, otsr_poller;
GRANT USAGE ON SCHEMA public TO otsr_app, otsr_poller;
SQL
