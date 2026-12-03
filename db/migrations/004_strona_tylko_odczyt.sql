-- Etap 3: strona tylko czyta. Rola otsr_app traci prawa zapisu i dostęp do kolumn, których strona
-- nie pokazuje (kod weryfikacji, adresy IP, powód blokady). Prawa zapisu wrócą w etapie 4,
-- razem z kontami i formularzem dodawania serwera, i tylko w potrzebnym zakresie.
BEGIN;
SET LOCAL ROLE otsr_owner;

REVOKE ALL ON servers, server_state, verify_requests FROM otsr_app;

GRANT SELECT (id, slug, host, port, status, name, description, website, discord, country, languages,
              pvp, map, android, launch_at, verified_at, created_at, updated_at)
  ON servers TO otsr_app;
GRANT SELECT (server_id, last_check_at, last_ok_at, consecutive_failures, online, unique_online,
              max_players, peak, uptime_sec, client_version, software, rates)
  ON server_state TO otsr_app;
-- samples, samples_hourly, samples_daily: SELECT bez zmian (migracja 001).

INSERT INTO schema_migrations (version) VALUES ('004_strona_tylko_odczyt');
COMMIT;
