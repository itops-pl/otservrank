-- Etap 2: weryfikacja na żądanie, ponowna weryfikacja po zmianie IP, łączenie pomiarów.

BEGIN;
SET LOCAL ROLE otsr_owner;

-- Prośby o weryfikację (przycisk „Sprawdź” w panelu właściciela). Wpisy oczekujące
-- (pending) NIE są odpytywane cyklicznie, tylko na żądanie i najwyżej kilka razy,
-- żeby listy nie dało się użyć do sondowania cudzych adresów.
CREATE TABLE verify_requests (
  server_id bigint PRIMARY KEY REFERENCES servers(id) ON DELETE CASCADE,
  requested_at timestamptz NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 10),
  last_attempt_at timestamptz,
  last_error text CHECK (length(last_error) <= 64)
);

CREATE INDEX samples_ts ON samples (ts);

-- Zweryfikowany serwer zmienił IP, ale kod nadal jest w MOTD: przenosimy weryfikację
-- na nowy adres. Gdy nowy adres jest już zajęty przez inny zweryfikowany wpis,
-- wpis wraca do pending (unikalność IP+port dalej obowiązuje).
CREATE FUNCTION poller_reverify(p_id bigint, p_ip inet) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE servers SET verified_ip = p_ip, verified_at = now(), updated_at = now()
  WHERE id = p_id AND status = 'verified';
  RETURN 'reverified';
EXCEPTION WHEN unique_violation THEN
  UPDATE servers SET status = 'pending', updated_at = now() WHERE id = p_id AND status = 'verified';
  RETURN 'conflict_pending';
END;
$$;

-- Łączenie pomiarów: surowe (co 5 min) starsze niż 7 dni -> godzinowe,
-- godzinowe starsze niż 90 dni -> dzienne. Zwraca liczbę przeniesionych wierszy.
CREATE FUNCTION rollup_samples() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  granica_h timestamptz := date_trunc('hour', now() - interval '7 days');
  granica_d timestamptz := date_trunc('day', now() - interval '90 days');
  n1 integer; n2 integer;
BEGIN
  INSERT INTO samples_hourly (server_id, hour, online_avg, online_max, unique_avg, unique_max, uptime_ratio)
  SELECT server_id, date_trunc('hour', ts),
         avg(online) FILTER (WHERE ok), max(online) FILTER (WHERE ok),
         avg(unique_online) FILTER (WHERE ok), max(unique_online) FILTER (WHERE ok),
         avg(ok::int)
  FROM samples WHERE ts < granica_h
  GROUP BY 1, 2
  ON CONFLICT (server_id, hour) DO NOTHING;
  DELETE FROM samples WHERE ts < granica_h;
  GET DIAGNOSTICS n1 = ROW_COUNT;

  INSERT INTO samples_daily (server_id, day, online_avg, online_max, unique_avg, unique_max, uptime_ratio)
  SELECT server_id, (hour AT TIME ZONE 'UTC')::date,
         avg(online_avg), max(online_max), avg(unique_avg), max(unique_max), avg(uptime_ratio)
  FROM samples_hourly WHERE hour < granica_d
  GROUP BY 1, 2
  ON CONFLICT (server_id, day) DO NOTHING;
  DELETE FROM samples_hourly WHERE hour < granica_d;
  GET DIAGNOSTICS n2 = ROW_COUNT;
  RETURN n1 + n2;
END;
$$;

REVOKE ALL ON FUNCTION poller_reverify(bigint, inet), rollup_samples() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION poller_reverify(bigint, inet), rollup_samples() TO otsr_poller;

GRANT SELECT, UPDATE (attempts, last_attempt_at, last_error), DELETE ON verify_requests TO otsr_poller;
GRANT SELECT, INSERT, DELETE ON verify_requests TO otsr_app;

INSERT INTO schema_migrations (version) VALUES ('002_poller');

COMMIT;
