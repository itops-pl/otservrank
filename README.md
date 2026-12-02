# OTServRank

Globalna lista i ranking serwerów Open Tibia na otservrank.com. Projekt jest całkowicie oddzielony od Runarii, choć na start działa na tym samym VPS.

## Stan

| Element | Stan |
|---|---|
| `poller/` moduł odpytywania (status OT, port 7171) | gotowy rdzeń + testy (26/26), bez pętli z bazą |
| `db/` schemat PostgreSQL i role | sprawdzone w kontenerze tymczasowym |
| `compose.yml` | tylko baza, jeszcze nieuruchomiona |
| `deploy/nginx/` | gotowe, niezainstalowane (czeka na DNS i certyfikat) |
| strona (SvelteKit), konta, głosy, płatności | kolejne etapy |

Decyzje i plan opisuje [docs/PLAN.md](docs/PLAN.md).

## Testy

Bez Node na hoście. Testy idą w kontenerze z limitem pamięci i bez sieci:

```bash
sudo docker run --rm --network none --memory 256m --memory-swap 256m --read-only --cap-drop ALL \
  --security-opt no-new-privileges --user 1000:1000 -v "$PWD/poller:/app:ro" -w /app \
  node:24-bookworm-slim node --test test/*.test.ts
```

Ręczne sprawdzenie jednego serwera:

```bash
sudo docker run --rm --memory 128m --read-only --cap-drop ALL --user 1000:1000 -e SELF_IPS=57.129.190.63 \
  -v "$PWD/poller:/app:ro" -w /app node:24-bookworm-slim node src/cli.ts play.runaria.pl 7171
```

## Zasady oddzielenia od Runarii

- Osobny projekt Compose `otservrank`, osobne sieci Dockera, baza w sieci bez wyjścia na świat.
- Twarde limity pamięci bez swapu i `oom_score_adj: 1000`, żeby przy braku RAM system zabił listę, a nie grę.
- Sekrety w `/etc/otservrank/` (root, 600). Nic z `/etc/runaria` ani `~/runaria`.
- Osobny blok nginx z własnymi strefami limitów (`otsr_*`), ruch tylko z Cloudflare.
- Odpytywanie: tylko publiczne IPv4, porty od 1024 bez typowych usług, adres tego hosta tylko na 7171.
