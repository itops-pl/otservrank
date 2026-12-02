-- Schemat początkowy: serwery, ich bieżący stan i pomiary co 5 minut.
-- Konta, głosy i płatności dojdą w kolejnych migracjach.
-- Uruchamiać jako superuser bazy; obiekty należą do otsr_owner (bez superusera).

BEGIN;
SET LOCAL ROLE otsr_owner;

CREATE TABLE schema_migrations (
  version text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE TYPE server_status AS ENUM ('pending', 'verified', 'banned', 'archived');
CREATE TYPE pvp_type AS ENUM ('pvp', 'no_pvp', 'pvp_enforced', 'war', 'fun', 'other');
CREATE TYPE map_type AS ENUM ('real', 'custom', 'evo', 'other');

CREATE TABLE servers (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9](-?[a-z0-9])*$' AND length(slug) <= 64),
  -- nazwa hosta małymi literami albo IPv4; pełną walidację robi aplikacja (normalizeHost)
  host text NOT NULL CHECK (host ~ '^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$'),
  port integer NOT NULL DEFAULT 7171 CHECK (port BETWEEN 1024 AND 65535),
  status server_status NOT NULL DEFAULT 'pending',
  verification_token text CHECK (verification_token ~ '^otservrank-[a-z2-9]{12}$'),
  verified_at timestamptz,
  -- adres, pod którym serwer przeszedł weryfikację; zmiana IP = ponowna weryfikacja
  verified_ip inet,
  banned_reason text CHECK (length(banned_reason) <= 1000),
  -- dane podane przez właściciela
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 64),
  description text CHECK (length(description) <= 10000),
  website text CHECK (website ~ '^https://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[^[:space:]"''<>\\`]*)?$' AND length(website) <= 200),
  discord text CHECK (discord ~ '^https://(discord\.gg|discord\.com/invite)/[A-Za-z0-9-]{2,32}$'),
  country char(2) CHECK (country ~ '^[A-Z]{2}$'),
  languages text[] NOT NULL DEFAULT '{}' CHECK (cardinality(languages) <= 8),
  pvp pvp_type,
  map map_type,
  android boolean NOT NULL DEFAULT false,
  launch_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (host, port),
  CHECK (status <> 'verified' OR verified_ip IS NOT NULL)
);
-- Jeden zweryfikowany wpis na adres IP i port (bez duplikatów pod różnymi nazwami).
CREATE UNIQUE INDEX servers_one_verified_per_ip ON servers (verified_ip, port) WHERE status = 'verified';

-- Bieżący stan z ostatniego odpytania (osobno, żeby poller nie dotykał danych właściciela).
CREATE TABLE server_state (
  server_id bigint PRIMARY KEY REFERENCES servers(id) ON DELETE CASCADE,
  last_ip inet,
  last_check_at timestamptz,
  last_ok_at timestamptz,
  next_check_at timestamptz NOT NULL DEFAULT now(),
  consecutive_failures integer NOT NULL DEFAULT 0 CHECK (consecutive_failures >= 0),
  last_error text CHECK (length(last_error) <= 64),
  online integer CHECK (online >= 0),
  unique_online integer CHECK (unique_online >= 0),
  max_players integer CHECK (max_players >= 0),
  peak integer CHECK (peak >= 0),
  uptime_sec bigint CHECK (uptime_sec >= 0),
  client_version text CHECK (length(client_version) <= 16),
  software text CHECK (length(software) <= 64),
  reported_name text CHECK (length(reported_name) <= 64),
  rates jsonb CHECK (pg_column_size(rates) <= 1024),
  flags text[] NOT NULL DEFAULT '{}' CHECK (cardinality(flags) <= 16)
);
CREATE INDEX server_state_due ON server_state (next_check_at);

-- Pomiary co 5 min. Po 7 dniach łączone w godzinowe, po 90 dniach w dzienne (zadanie w etapie 2).
CREATE TABLE samples (
  server_id bigint NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  ts timestamptz NOT NULL,
  ok boolean NOT NULL,
  online integer CHECK (online >= 0),
  unique_online integer CHECK (unique_online >= 0),
  PRIMARY KEY (server_id, ts)
);

CREATE TABLE samples_hourly (
  server_id bigint NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  hour timestamptz NOT NULL,
  online_avg real, online_max integer, unique_avg real, unique_max integer,
  uptime_ratio real,
  PRIMARY KEY (server_id, hour)
);

CREATE TABLE samples_daily (
  server_id bigint NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  day date NOT NULL,
  online_avg real, online_max integer, unique_avg real, unique_max integer,
  uptime_ratio real,
  PRIMARY KEY (server_id, day)
);

-- Poller nie zmienia statusu bezpośrednio. Może tylko:
--  * zatwierdzić wpis oczekujący (pending -> verified) z adresem, pod którym znalazł kod,
--  * cofnąć weryfikację, gdy serwer zmienił IP (verified -> pending).
-- Nie może odbanować, zbanować ani zarchiwizować.
CREATE FUNCTION poller_mark_verified(p_id bigint, p_ip inet) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH u AS (
    UPDATE servers SET status = 'verified', verified_at = now(), verified_ip = p_ip, updated_at = now()
    WHERE id = p_id AND status = 'pending' AND verification_token IS NOT NULL
    RETURNING 1
  ) SELECT EXISTS (SELECT 1 FROM u);
$$;

CREATE FUNCTION poller_ip_changed(p_id bigint, p_ip inet) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH u AS (
    UPDATE servers SET status = 'pending', updated_at = now()
    WHERE id = p_id AND status = 'verified' AND verified_ip IS DISTINCT FROM p_ip
    RETURNING 1
  ) SELECT EXISTS (SELECT 1 FROM u);
$$;

REVOKE ALL ON FUNCTION poller_mark_verified(bigint, inet), poller_ip_changed(bigint, inet) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION poller_mark_verified(bigint, inet), poller_ip_changed(bigint, inet) TO otsr_poller;

GRANT SELECT (id, host, port, status, verification_token, verified_ip) ON servers TO otsr_poller;
GRANT SELECT, INSERT, UPDATE ON server_state TO otsr_poller;
GRANT SELECT, INSERT ON samples TO otsr_poller;

GRANT SELECT, INSERT, UPDATE, DELETE ON servers TO otsr_app;
GRANT SELECT, INSERT ON server_state TO otsr_app;
GRANT SELECT ON samples, samples_hourly, samples_daily TO otsr_app;

INSERT INTO schema_migrations (version) VALUES ('001_init');

COMMIT;
