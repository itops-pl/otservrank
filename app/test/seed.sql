-- Dane próbne do testu strony (skrypty/test-strony.sh). Tylko tymczasowa baza testowa,
-- nigdy produkcja. Nazwy serwerów są wymyślone, adresy z zakresów zarezerwowanych na przykłady.
BEGIN;

WITH n AS (
  SELECT name, i FROM unnest(ARRAY[
    'Drakenfort WAR','Eldervale RPG','Valemire','Brightwater','Thornwall Fun','Coral Bay OT','Vintergard',
    'AndesFall','Tidewatch','Ironmoor','Ashgrove','Czarny Las II','Stormhaven','Mirefield','Old Karth',
    'Nightbarrow','Sunreach','Hollow Peak','Kestrel OT','Marrowgate','Zimna Przystan','Embervale','Frosthelm',
    'Greywatch','Larkspur','Mossford','Northpass','Oakenshade','Pinecrest','Quillhaven','Ravenmoor','Saltmarsh',
    'Tarnwick','Umberfall','Vale of Ash','Westmere','Yarrowind','Zephyr Isle','Blackfen','Copperhold','Dunmere',
    'Elmwatch','Fallowmere','Glimmerdeep','Highcairn','Ivyreach','Jadewater','Kingsmoor','Lowtide','Mournhold OT',
    'Nettlebank','Orchard Keep','Port Vellum','Redwater','Silverpine','Twinrivers','Underhollow','Violet Marsh',
    'Wyrmrest','Yewgrove','Starfall New','Dawnbreak New','Riverbend New','Lost Signal'
  ]) WITH ORDINALITY AS t(name, i)
), ins AS (
  INSERT INTO servers (slug, host, port, status, verified_at, verified_ip, name, description, website, discord,
                       country, languages, pvp, map, android, launch_at, created_at)
  SELECT trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')),
         trim(both '-' from regexp_replace(lower(name), '[^a-z0-9]+', '-', 'g')) || '.example',
         CASE WHEN i % 9 = 0 THEN 7172 ELSE 7171 END,
         'verified', now() - (i * interval '7 hours'), ('203.0.113.' || i)::inet, name,
         CASE WHEN i % 3 = 0 THEN 'Opis serwera ' || name || E'.\nDruga linia opisu z adresem https://example.org i znakami <b>&amp;</b>.' END,
         CASE WHEN i % 4 = 0 THEN 'https://example.org/' || i END,
         CASE WHEN i % 5 = 0 THEN 'https://discord.gg/przyklad' || i END,
         (ARRAY['PL','BR','DE','SE','US','MX','VE','NL','GB','ES'])[1 + i % 10],
         CASE WHEN i % 2 = 0 THEN ARRAY['en','pl'] ELSE ARRAY['pt'] END,
         (ARRAY['pvp','no_pvp','pvp_enforced','war','fun',NULL])[1 + i % 6]::pvp_type,
         (ARRAY['real','custom','evo',NULL])[1 + i % 4]::map_type,
         i % 11 = 0,
         CASE WHEN i BETWEEN 61 AND 63 THEN now() + ((i - 60) * interval '3 days 5 hours') END,
         now() - (i * interval '7 hours')
  FROM n
  RETURNING id, name
)
INSERT INTO server_state (server_id, last_ip, last_check_at, last_ok_at, next_check_at, consecutive_failures,
                          online, unique_online, max_players, peak, uptime_sec, client_version, software, reported_name, rates)
SELECT ins.id, ('203.0.113.' || n.i)::inet, now() - interval '2 minutes',
       CASE WHEN n.i = 64 THEN now() - interval '40 days'
            WHEN n.i % 13 = 0 THEN now() - interval '5 hours'
            ELSE now() - interval '2 minutes' END,
       now() + interval '3 minutes',
       CASE WHEN n.i = 64 OR n.i % 13 = 0 THEN 4 ELSE 0 END,
       (1400 / n.i)::int,
       CASE WHEN n.i = 7 THEN NULL ELSE (1000 / n.i)::int END,
       (ARRAY[500, 1000, 2000, 300])[1 + n.i % 4],
       (2400 / n.i)::int,
       n.i * 40000,
       (ARRAY['8.60','7.72','10.98','12.91','13.40','15.25','7.4','8.0','8.54','14.12'])[1 + n.i % 10],
       (ARRAY['TFS 1.5','Canary 3.0','OTX 2','TFS 0.4'])[1 + n.i % 4],
       ins.name,
       jsonb_build_object('experience', (ARRAY[1,2,3,5,10,20,50,100,250,999])[1 + n.i % 10], 'skill', 3, 'magic', 2, 'loot', 2, 'spawn', 1)
FROM ins JOIN n ON n.name = ins.name;

-- Wpis ze złośliwymi tekstami: wszystko musi wyjść na stronie jako zwykły tekst.
INSERT INTO servers (slug, host, port, status, verified_at, verified_ip, name, description, country, languages)
VALUES ('zly-wpis', 'zly-wpis.example', 7171, 'verified', now() - interval '1 hour', '203.0.113.200',
        '<img src=x onerror=alert(1)>', E'</script><script>alert(2)</script>\n<style>body{display:none}</style>\n"onmouseover="alert(3)', 'PL', ARRAY['pl']);
INSERT INTO server_state (server_id, last_ip, last_check_at, last_ok_at, next_check_at, online, unique_online, max_players, peak,
                          uptime_sec, client_version, software, reported_name, rates)
SELECT id, '203.0.113.200', now(), now(), now(), 3, 2, 100, 9, 100, '<b>9.9</b>', '"><svg onload=alert(4)>', 'x',
       '{"experience": "<script>", "skill": 1e99, "magic": -5, "loot": 2}'::jsonb
FROM servers WHERE slug = 'zly-wpis';

-- Wpisy, których strona nie może pokazać: oczekujący i zbanowany.
INSERT INTO servers (slug, host, port, status, name, verification_token)
VALUES ('oczekujacy', 'oczekujacy.example', 7171, 'pending', 'Oczekujacy Tajny', 'otservrank-abcdefghjkmn');
INSERT INTO servers (slug, host, port, status, name, banned_reason)
VALUES ('zbanowany', 'zbanowany.example', 7171, 'banned', 'Zbanowany Tajny', 'tajny powod bana');

-- Pomiary: 7 dni co 5 minut dla dziesięciu największych, doba dla reszty.
INSERT INTO samples (server_id, ts, ok, online, unique_online)
SELECT st.server_id, g, ok,
       CASE WHEN ok THEN greatest(0, (st.online * (0.75 + 0.25 * sin(extract(epoch from g) / 13750.0)))::int) END,
       CASE WHEN ok AND st.unique_online IS NOT NULL THEN greatest(0, (st.unique_online * (0.75 + 0.25 * sin(extract(epoch from g) / 13750.0)))::int) END
FROM server_state st
CROSS JOIN LATERAL generate_series(
  date_trunc('minute', now()) - CASE WHEN st.server_id <= 10 THEN interval '7 days' ELSE interval '24 hours' END,
  date_trunc('minute', now()), interval '5 minutes') AS g
CROSS JOIN LATERAL (SELECT NOT (st.server_id % 4 = 0 AND g BETWEEN now() - interval '9 hours' AND now() - interval '7 hours')
                           AND NOT (st.consecutive_failures > 0 AND g > now() - interval '5 hours') AS ok) o
WHERE st.last_ok_at > now() - interval '30 days';

INSERT INTO samples_hourly (server_id, hour, online_avg, online_max, unique_avg, unique_max, uptime_ratio)
SELECT st.server_id, g, st.online * 0.7, st.online, st.unique_online * (0.6 + 0.2 * sin(extract(epoch from g) / 90000.0)), st.unique_online,
       CASE WHEN extract(day from g)::int % 9 = 0 THEN 0.5 ELSE 1 END
FROM server_state st
CROSS JOIN LATERAL generate_series(date_trunc('hour', now()) - interval '60 days', date_trunc('hour', now()) - interval '7 days 1 hour', interval '1 hour') AS g
WHERE st.server_id <= 10;

INSERT INTO samples_daily (server_id, day, online_avg, online_max, unique_avg, unique_max, uptime_ratio)
SELECT st.server_id, g::date, st.online * 0.5, st.online, st.unique_online * (0.3 + 0.001 * (g::date - (now() - interval '300 days')::date)), st.unique_online, 0.98
FROM server_state st
CROSS JOIN LATERAL generate_series(now() - interval '300 days', now() - interval '61 days', interval '1 day') AS g
WHERE st.server_id <= 10;

COMMIT;
