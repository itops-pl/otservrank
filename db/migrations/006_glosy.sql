-- Etap 5: akceptacja regulaminu, głosy, lista adresów serwerowni i VPN, podejrzane liczby graczy.
BEGIN;
SET LOCAL ROLE otsr_owner;

-- Data akceptacji regulaminu przy zakładaniu konta.
ALTER TABLE users ADD COLUMN terms_accepted_at timestamptz;
GRANT INSERT (terms_accepted_at) ON users TO otsr_app;

-- Głosy. Głosujący to skrót HMAC adresu (IPv4 cały, IPv6 sieć /56) z tajną solą znaną tylko
-- stronie (dane pseudonimizowane). Pula to skrót szerszej sieci IPv6 (/32): z jednej puli serwer
-- dostaje najwyżej 50 głosów na dobę, bo sieci IPv6 bywają tanie. Pojedyncze głosy żyją 48 godzin
-- (wystarczy do pilnowania „jeden głos na dobę”), dalej zostaje tylko dzienna liczba głosów serwera.
CREATE TABLE votes (
  server_id bigint NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  day date NOT NULL,
  voter bytea NOT NULL CHECK (octet_length(voter) = 32),
  pula bytea CHECK (pula IS NULL OR octet_length(pula) = 32),
  at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (server_id, day, voter)
);
CREATE INDEX votes_voter_day ON votes (voter, day);
CREATE INDEX votes_at ON votes (at);
CREATE INDEX votes_pula ON votes (server_id, day, pula) WHERE pula IS NOT NULL;

CREATE TABLE vote_counts (
  server_id bigint NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  day date NOT NULL,
  votes integer NOT NULL DEFAULT 0 CHECK (votes >= 0),
  PRIMARY KEY (server_id, day)
);

-- Adresy serwerowni i VPN z publicznych list (ładuje skrypt na hoście raz na dobę).
CREATE TABLE ip_blocklist (
  net cidr PRIMARY KEY,
  source text NOT NULL CHECK (source ~ '^[a-z0-9_-]{1,32}$')
);
CREATE INDEX ip_blocklist_gist ON ip_blocklist USING gist (net inet_ops);

CREATE FUNCTION app_ip_blocked(p_ip inet) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM ip_blocklist WHERE net >>= p_ip);
$$;

-- Oddanie głosu. Zwraca: ok, juz (już głosował dziś na ten serwer), limit (dzienny limit
-- głosującego na wszystkie serwery), pula (dzienny limit sieci IPv6 /32 na ten serwer),
-- brak (nie ma takiego zweryfikowanego serwera). Limity są w funkcji, żeby strona nie mogła ich podnieść.
CREATE FUNCTION app_vote(p_server bigint, p_voter bytea, p_pula bytea) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  d date := (now() AT TIME ZONE 'UTC')::date;
  n integer;
BEGIN
  IF p_voter IS NULL OR octet_length(p_voter) <> 32 THEN RETURN 'brak'; END IF;
  IF p_pula IS NOT NULL AND octet_length(p_pula) <> 32 THEN RETURN 'brak'; END IF;
  IF NOT EXISTS (SELECT 1 FROM servers WHERE id = p_server AND status = 'verified') THEN RETURN 'brak'; END IF;
  -- Głosy jednego głosującego i jednej puli po kolei: równoczesne żądania nie przebiją limitów.
  PERFORM pg_advisory_xact_lock(4005002, hashtext(encode(p_voter, 'hex')));
  IF p_pula IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(4005003, hashtext(p_server::text || encode(p_pula, 'hex')));
  END IF;
  IF EXISTS (SELECT 1 FROM votes WHERE server_id = p_server AND day = d AND voter = p_voter) THEN RETURN 'juz'; END IF;
  SELECT count(*) INTO n FROM votes WHERE voter = p_voter AND day = d;
  IF n >= 20 THEN RETURN 'limit'; END IF;
  IF p_pula IS NOT NULL THEN
    SELECT count(*) INTO n FROM votes WHERE server_id = p_server AND day = d AND pula = p_pula;
    IF n >= 50 THEN RETURN 'pula'; END IF;
  END IF;
  INSERT INTO votes (server_id, day, voter, pula) VALUES (p_server, d, p_voter, p_pula) ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RETURN 'juz'; END IF;
  INSERT INTO vote_counts (server_id, day, votes) VALUES (p_server, d, 1)
  ON CONFLICT (server_id, day) DO UPDATE SET votes = vote_counts.votes + 1;
  RETURN 'ok';
END;
$$;

-- Czy ten głosujący oddał już dziś głos na serwer (strona głosowania pokazuje wtedy podziękowanie).
CREATE FUNCTION app_voted_today(p_server bigint, p_voter bytea) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT EXISTS (SELECT 1 FROM votes WHERE server_id = p_server AND voter = p_voter
                 AND day = (now() AT TIME ZONE 'UTC')::date);
$$;

-- Admin: wyzerowanie głosów serwera (przy oszustwie). Zwraca liczbę usuniętych dni.
CREATE FUNCTION admin_votes_clear(p_server bigint) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n integer;
BEGIN
  DELETE FROM votes WHERE server_id = p_server;
  DELETE FROM vote_counts WHERE server_id = p_server;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

-- Podejrzane liczby graczy. Wykrywanie to tylko sygnał dla admina: nic nie dzieje się automatycznie.
CREATE TABLE server_flags (
  server_id bigint NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('ponad_max', 'unikalni_ponad', 'plaska', 'bez_rytmu', 'skok')),
  detail text NOT NULL,
  first_seen timestamptz NOT NULL DEFAULT now(),
  last_seen timestamptz NOT NULL DEFAULT now(),
  checked_at timestamptz,
  PRIMARY KEY (server_id, kind)
);

-- Przegląd pomiarów z ostatniej doby. Wołane przez stronę co godzinę. Zwraca liczbę aktywnych flag.
CREATE FUNCTION app_detect_fakes() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n integer;
BEGIN
  -- Jedno zapytanie bez tabel tymczasowych (właściciel funkcji nie ma prawa TEMP).
  WITH nowe (server_id, kind, detail) AS (
  -- Więcej graczy niż miejsc na serwerze.
    (SELECT st.server_id, 'ponad_max', format('online %s, max %s', st.online, st.max_players)
  FROM server_state st JOIN servers s ON s.id = st.server_id AND s.status = 'verified'
  WHERE st.max_players > 0 AND st.online > st.max_players AND st.last_ok_at > now() - interval '1 hour')
    UNION ALL
  -- Unikalnych więcej niż wszystkich postaci (niemożliwe).
    (SELECT x.server_id, 'unikalni_ponad', format('%s pomiarów: unikalni > online', count(*))
  FROM samples x JOIN servers s ON s.id = x.server_id AND s.status = 'verified'
  WHERE x.ts > now() - interval '24 hours' AND x.ok AND x.unique_online > x.online
  GROUP BY x.server_id HAVING count(*) >= 3)
    UNION ALL
  -- Statystyki doby: liczba pomiarów, średnia, rozrzut, najmniej i najwięcej.
    (SELECT server_id, kind, detail FROM (
    SELECT x.server_id,
           count(*) AS ile, avg(coalesce(x.unique_online, x.online)) AS sr,
           stddev_pop(coalesce(x.unique_online, x.online)) AS odch,
           min(coalesce(x.unique_online, x.online)) AS mn, max(coalesce(x.unique_online, x.online)) AS mx
    FROM samples x JOIN servers s ON s.id = x.server_id AND s.status = 'verified'
    WHERE x.ts > now() - interval '24 hours' AND x.ok
    GROUP BY x.server_id
  ) d,
  LATERAL (VALUES
    -- Ta sama liczba przez całą dobę przy co najmniej 20 graczach.
    (CASE WHEN d.ile >= 100 AND d.sr >= 20 AND d.odch = 0 THEN 'plaska' END,
     format('przez dobę stale %s graczy (%s pomiarów)', d.mx, d.ile)),
    -- Brak dobowego rytmu: najmniejsza liczba w dobie co najmniej 90% największej przy 50+ graczach.
    (CASE WHEN d.ile >= 150 AND d.sr >= 50 AND d.mx > 0 AND d.mn::float8 / d.mx >= 0.9 THEN 'bez_rytmu' END,
     format('doba: od %s do %s graczy, bez nocnego spadku', d.mn, d.mx))
  ) AS w(kind, detail)
  WHERE w.kind IS NOT NULL)
    UNION ALL
  -- Nagły skok: z pomiaru na pomiar (do 15 minut) co najmniej trzy razy więcej i +100 graczy.
    (SELECT server_id, 'skok', format('skok z %s do %s graczy (%s)', poprz, v, to_char(ts AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI "UTC"'))
  FROM (
    SELECT DISTINCT ON (server_id) server_id, ts, v, poprz FROM (
      SELECT x.server_id, x.ts, coalesce(x.unique_online, x.online) AS v,
             lag(coalesce(x.unique_online, x.online)) OVER w AS poprz, lag(x.ts) OVER w AS poprz_ts
      FROM samples x JOIN servers s ON s.id = x.server_id AND s.status = 'verified'
      WHERE x.ts > now() - interval '24 hours' AND x.ok
      WINDOW w AS (PARTITION BY x.server_id ORDER BY x.ts)
    ) y
    WHERE poprz IS NOT NULL AND ts - poprz_ts <= interval '15 minutes' AND v >= 3 * poprz AND v - poprz >= 100
    ORDER BY server_id, v - poprz DESC
  ) z)
  )
  -- Flaga, która znika na ponad 7 dni i wraca, jest traktowana jak nowa (znika też „sprawdzone”).
  INSERT INTO server_flags AS f (server_id, kind, detail)
  SELECT server_id, kind, detail FROM nowe
  ON CONFLICT (server_id, kind) DO UPDATE SET
    detail = excluded.detail,
    last_seen = now(),
    first_seen = CASE WHEN f.last_seen < now() - interval '7 days' THEN now() ELSE f.first_seen END,
    checked_at = CASE WHEN f.last_seen < now() - interval '7 days' THEN NULL ELSE f.checked_at END;

  DELETE FROM server_flags WHERE last_seen < now() - interval '30 days';
  SELECT count(*) INTO n FROM server_flags WHERE last_seen > now() - interval '2 hours' AND checked_at IS NULL;
  RETURN n;
END;
$$;

CREATE FUNCTION admin_flag_checked(p_server bigint, p_kind text) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  WITH u AS (UPDATE server_flags SET checked_at = now() WHERE server_id = p_server AND kind = p_kind RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM u);
$$;

-- Sprzątanie: to samo co w 005 plus głosy i flagi.
CREATE OR REPLACE FUNCTION app_cleanup() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n1 integer; n2 integer;
BEGIN
  DELETE FROM sessions WHERE expires_at < now();
  DELETE FROM password_tokens WHERE expires_at < now() - interval '1 day';
  DELETE FROM events WHERE id IN (SELECT id FROM events WHERE at < now() - interval '90 days' ORDER BY id LIMIT 20000);
  -- Pojedyncze głosy po 48 godzinach (porcjami), dzienne liczby po 400 dniach.
  DELETE FROM votes WHERE ctid IN (SELECT ctid FROM votes WHERE at < now() - interval '48 hours' LIMIT 50000);
  DELETE FROM vote_counts WHERE day < (now() AT TIME ZONE 'UTC')::date - 400;
  DELETE FROM servers WHERE status = 'pending' AND verified_at IS NULL AND created_at < now() - interval '7 days';
  GET DIAGNOSTICS n1 = ROW_COUNT;
  UPDATE servers SET status = 'archived', updated_at = now()
  WHERE status = 'pending' AND verified_at IS NOT NULL AND updated_at < now() - interval '30 days';
  DELETE FROM servers WHERE id IN (
    SELECT id FROM servers WHERE status = 'archived' AND updated_at < now() - interval '30 days' LIMIT 20
  );
  GET DIAGNOSTICS n2 = ROW_COUNT;
  RETURN n1 + n2;
END;
$$;

REVOKE ALL ON FUNCTION app_ip_blocked(inet), app_vote(bigint, bytea, bytea), app_voted_today(bigint, bytea),
  admin_votes_clear(bigint), app_detect_fakes(), admin_flag_checked(bigint, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_ip_blocked(inet), app_vote(bigint, bytea, bytea), app_voted_today(bigint, bytea),
  admin_votes_clear(bigint), app_detect_fakes(), admin_flag_checked(bigint, text) TO otsr_app;

-- Strona czyta tylko liczby głosów i flagi; do pojedynczych głosów i listy adresów nie ma dostępu.
GRANT SELECT ON vote_counts, server_flags TO otsr_app;

INSERT INTO schema_migrations (version) VALUES ('006_glosy');
COMMIT;
