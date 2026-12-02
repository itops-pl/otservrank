-- Łączenie pomiarów porcjami: jedno wywołanie obejmuje najwyżej 6 godzin surowych pomiarów
-- i 7 dni godzinowych, żeby zmieściło się w limicie czasu zapytania pollera (10 s)
-- także po dłuższej przerwie. Poller woła funkcję w pętli, aż zwróci 0.
BEGIN;
SET LOCAL ROLE otsr_owner;

CREATE OR REPLACE FUNCTION rollup_samples() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  granica_h timestamptz := date_trunc('hour', now() - interval '7 days');
  granica_d timestamptz := date_trunc('day', now() - interval '90 days');
  od timestamptz;
  n1 integer := 0; n2 integer := 0;
BEGIN
  SELECT min(ts) INTO od FROM samples;
  IF od IS NOT NULL AND od < granica_h THEN
    granica_h := least(granica_h, date_trunc('hour', od) + interval '6 hours');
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
  END IF;

  SELECT min(hour) INTO od FROM samples_hourly;
  IF od IS NOT NULL AND od < granica_d THEN
    granica_d := least(granica_d, date_trunc('day', od) + interval '7 days');
    INSERT INTO samples_daily (server_id, day, online_avg, online_max, unique_avg, unique_max, uptime_ratio)
    SELECT server_id, (hour AT TIME ZONE 'UTC')::date,
           avg(online_avg), max(online_max), avg(unique_avg), max(unique_max), avg(uptime_ratio)
    FROM samples_hourly WHERE hour < granica_d
    GROUP BY 1, 2
    ON CONFLICT (server_id, day) DO NOTHING;
    DELETE FROM samples_hourly WHERE hour < granica_d;
    GET DIAGNOSTICS n2 = ROW_COUNT;
  END IF;
  RETURN n1 + n2;
END;
$$;
REVOKE ALL ON FUNCTION rollup_samples() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION rollup_samples() TO otsr_poller;

INSERT INTO schema_migrations (version) VALUES ('003_rollup_porcjami');
COMMIT;
