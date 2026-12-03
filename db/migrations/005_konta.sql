-- Etap 4: konta, sesje, właściciel serwera, dodawanie wpisów i panel admina.
-- Strona (otsr_app) dostaje tylko to, czego potrzebuje: wstawia wpisy oczekujące i zmienia dane
-- podane przez właściciela. Statusu wpisu nie zmienia sama: weryfikuje poller, a usunięcie,
-- blokada i odblokowanie idą przez funkcje poniżej.
BEGIN;
SET LOCAL ROLE otsr_owner;

CREATE TABLE users (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- zawsze małymi literami; adres nie jest jeszcze potwierdzany (poczta dojdzie później)
  email text NOT NULL CHECK (length(email) BETWEEN 6 AND 254 AND email = lower(email) AND email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  -- NULL = konto założone przez admina, hasło ustawia się linkiem
  password_hash text CHECK (length(password_hash) <= 255),
  is_admin boolean NOT NULL DEFAULT false,
  blocked boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_ip inet,
  last_login_at timestamptz
);
CREATE UNIQUE INDEX users_email ON users (email);

-- Sesje: w bazie jest tylko skrót SHA-256 losowego identyfikatora z ciasteczka.
CREATE TABLE sessions (
  id_hash bytea PRIMARY KEY CHECK (octet_length(id_hash) = 32),
  user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user ON sessions (user_id);
CREATE INDEX sessions_expires ON sessions (expires_at);

-- Jednorazowe linki do ustawienia hasła (na razie wystawia je tylko admin).
CREATE TABLE password_tokens (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE INDEX password_tokens_user ON password_tokens (user_id);

-- Dziennik zdarzeń: ślad działań na kontach i wpisach oraz podstawa limitów (np. rejestracje z adresu IP).
CREATE TABLE events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  kind text NOT NULL CHECK (kind ~ '^[a-z_]{1,32}$'),
  user_id bigint REFERENCES users(id) ON DELETE SET NULL,
  server_id bigint,
  ip inet,
  detail text CHECK (length(detail) <= 300)
);
CREATE INDEX events_kind_ip ON events (kind, ip, at);
CREATE INDEX events_kind_user ON events (kind, user_id, at);
CREATE INDEX events_at ON events (at);

ALTER TABLE servers ADD COLUMN owner_id bigint REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX servers_owner ON servers (owner_id);

-- Adres (host, port) jest zajęty dopiero przez wpis zweryfikowany albo zablokowany.
-- Wpis oczekujący niczego nie rezerwuje, więc nikt nie zajmie cudzego adresu zawczasu.
-- Wpis zablokowany dalej trzyma adres i IP, żeby blokady nie dało się obejść nowym wpisem.
ALTER TABLE servers DROP CONSTRAINT servers_host_port_key;
CREATE UNIQUE INDEX servers_host_port_zajety ON servers (host, port) WHERE status IN ('verified', 'banned');
CREATE INDEX servers_host_port ON servers (host, port);
DROP INDEX servers_one_verified_per_ip;
CREATE UNIQUE INDEX servers_one_verified_per_ip ON servers (verified_ip, port) WHERE status IN ('verified', 'banned');
-- Jedno konto nie trzyma dwóch czynnych wpisów na ten sam adres.
CREATE UNIQUE INDEX servers_owner_host_port ON servers (owner_id, host, port) WHERE status IN ('pending', 'verified');

-- Właściciel usuwa swój wpis: nigdy niezweryfikowany znika od razu, zweryfikowany idzie do archiwum
-- (znika z listy i z odpytywania, a po 30 dniach jest kasowany przez app_cleanup).
CREATE FUNCTION app_server_remove(p_id bigint, p_owner bigint) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n integer;
BEGIN
  IF p_owner IS NULL THEN RETURN false; END IF;
  DELETE FROM servers WHERE id = p_id AND owner_id = p_owner AND status = 'pending' AND verified_at IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n > 0 THEN RETURN true; END IF;
  UPDATE servers SET status = 'archived', updated_at = now()
  WHERE id = p_id AND owner_id = p_owner AND status IN ('pending', 'verified');
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END;
$$;

-- Prośba o sprawdzenie kodu. Tylko własny wpis oczekujący z kodem. Gdy poprzednia prośba
-- wyczerpała próby albo wygasła, zaczyna od nowa; trwająca prośba zostaje bez zmian.
CREATE FUNCTION app_verify_request(p_id bigint, p_owner bigint) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF p_owner IS NULL THEN RETURN false; END IF;
  PERFORM 1 FROM servers
  WHERE id = p_id AND owner_id = p_owner AND status = 'pending' AND verification_token IS NOT NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO verify_requests (server_id) VALUES (p_id)
  ON CONFLICT (server_id) DO UPDATE SET requested_at = now(), attempts = 0, last_error = NULL
    WHERE verify_requests.attempts >= 5 OR verify_requests.requested_at < now() - interval '1 hour';
  RETURN true;
END;
$$;

-- Blokada wpisu przez admina. Odblokowany wpis wraca do oczekujących: właściciel potwierdza go od nowa.
CREATE FUNCTION admin_server_ban(p_id bigint, p_reason text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n integer;
BEGIN
  DELETE FROM verify_requests WHERE server_id = p_id;
  -- Wpis nigdy niepotwierdzony nie dowiódł, że adres jest jego, więc blokada nie może zająć tego adresu
  -- (inaczej dałoby się cudzy serwer „zablokować” fałszywym wpisem). Taki wpis idzie od razu do archiwum.
  UPDATE servers SET status = 'archived', banned_reason = left(p_reason, 1000), updated_at = now()
  WHERE id = p_id AND status = 'pending' AND verified_at IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n > 0 THEN RETURN true; END IF;
  BEGIN
    UPDATE servers SET status = 'banned', banned_reason = left(p_reason, 1000), updated_at = now()
    WHERE id = p_id AND status IN ('pending', 'verified');
    GET DIAGNOSTICS n = ROW_COUNT;
  EXCEPTION WHEN unique_violation THEN
    -- Ten adres albo IP trzyma już inny wpis (zweryfikowany lub zablokowany), więc blokowany
    -- wpis oczekujący nie może go zająć: idzie do archiwum z zapisanym powodem.
    UPDATE servers SET status = 'archived', banned_reason = left(p_reason, 1000), updated_at = now()
    WHERE id = p_id AND status = 'pending';
    GET DIAGNOSTICS n = ROW_COUNT;
  END;
  RETURN n > 0;
END;
$$;

CREATE FUNCTION admin_server_unban(p_id bigint) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n integer;
BEGIN
  UPDATE servers SET status = 'pending', banned_reason = NULL, updated_at = now()
  WHERE id = p_id AND status = 'banned';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END;
$$;

-- Po zablokowaniu konta: jego wpisy nigdy niepotwierdzone znikają, a prośby o sprawdzenie są wycofywane.
-- Wpisy zweryfikowane zostają (admin blokuje je osobno).
CREATE FUNCTION admin_user_cleanup(p_user bigint) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n integer;
BEGIN
  IF p_user IS NULL THEN RETURN 0; END IF;
  PERFORM 1 FROM users WHERE id = p_user AND blocked;
  IF NOT FOUND THEN RETURN 0; END IF;
  DELETE FROM verify_requests WHERE server_id IN (SELECT id FROM servers WHERE owner_id = p_user);
  DELETE FROM servers WHERE owner_id = p_user AND status = 'pending' AND verified_at IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

-- Datę ostatniej zmiany wpisu ustawia baza, nie strona: od niej liczą się terminy sprzątania,
-- więc strona nie może jej cofnąć.
CREATE FUNCTION servers_touch() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER servers_touch BEFORE UPDATE ON servers FOR EACH ROW EXECUTE FUNCTION servers_touch();

-- Sprzątanie, wołane przez stronę co godzinę. Zwraca liczbę usuniętych wpisów serwerów.
CREATE FUNCTION app_cleanup() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE n1 integer; n2 integer;
BEGIN
  DELETE FROM sessions WHERE expires_at < now();
  DELETE FROM password_tokens WHERE expires_at < now() - interval '1 day';
  -- Porcjami, żeby jedno sprzątanie nigdy nie przekroczyło limitu czasu zapytania.
  DELETE FROM events WHERE id IN (SELECT id FROM events WHERE at < now() - interval '90 days' ORDER BY id LIMIT 20000);
  -- Wpis nigdy niepotwierdzony wygasa po 7 dniach.
  DELETE FROM servers WHERE status = 'pending' AND verified_at IS NULL AND created_at < now() - interval '7 days';
  GET DIAGNOSTICS n1 = ROW_COUNT;
  -- Wpis, który stracił potwierdzenie (zmiana IP) i przez 30 dni go nie odzyskał, idzie do archiwum.
  UPDATE servers SET status = 'archived', updated_at = now()
  WHERE status = 'pending' AND verified_at IS NOT NULL AND updated_at < now() - interval '30 days';
  -- Archiwum trzymamy 30 dni, potem wpis znika razem z pomiarami.
  DELETE FROM servers WHERE id IN (
    SELECT id FROM servers WHERE status = 'archived' AND updated_at < now() - interval '30 days' LIMIT 20
  );
  GET DIAGNOSTICS n2 = ROW_COUNT;
  RETURN n1 + n2;
END;
$$;

REVOKE ALL ON FUNCTION app_server_remove(bigint, bigint), app_verify_request(bigint, bigint),
  admin_server_ban(bigint, text), admin_server_unban(bigint), admin_user_cleanup(bigint), app_cleanup(),
  servers_touch() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_server_remove(bigint, bigint), app_verify_request(bigint, bigint),
  admin_server_ban(bigint, text), admin_server_unban(bigint), admin_user_cleanup(bigint), app_cleanup() TO otsr_app;

-- Prawa strony. Brak UPDATE na status, verified_at, verified_ip, verification_token, owner_id, host, port, updated_at.
GRANT SELECT (owner_id, verification_token, banned_reason) ON servers TO otsr_app;
GRANT INSERT (slug, host, port, name, description, website, discord, country, languages, pvp, map, android,
              launch_at, owner_id, verification_token) ON servers TO otsr_app;
GRANT UPDATE (name, description, website, discord, country, languages, pvp, map, android, launch_at)
  ON servers TO otsr_app;
GRANT SELECT ON verify_requests TO otsr_app;

GRANT SELECT, INSERT (email, password_hash, created_ip), UPDATE (password_hash, blocked, last_login_at) ON users TO otsr_app;
GRANT SELECT, INSERT, DELETE, UPDATE (last_seen_at, expires_at) ON sessions TO otsr_app;
GRANT SELECT, INSERT, DELETE, UPDATE (used_at) ON password_tokens TO otsr_app;
-- Dziennik: strona tylko dopisuje i czyta, nie zmienia ani nie kasuje.
GRANT SELECT, INSERT ON events TO otsr_app;

INSERT INTO schema_migrations (version) VALUES ('005_konta');
COMMIT;
