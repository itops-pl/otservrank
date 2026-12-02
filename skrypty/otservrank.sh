#!/bin/bash
# Skrót do docker compose projektu OTServRank (zawsze ten sam katalog i nazwa projektu).
# Użycie: sudo skrypty/otservrank.sh ps | logs db | up -d db | ...
set -euo pipefail
KAT=$(cd "$(dirname "$0")/.." && pwd)
exec docker compose --project-directory "$KAT" -f "$KAT/compose.yml" -p otservrank "$@"
