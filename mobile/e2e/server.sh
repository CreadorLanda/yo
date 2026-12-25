#!/usr/bin/env bash
# The server of the app for a phone in the CI: built from this checkout, over an empty database.
# POSTGRES_URL and REDIS_URL say where the two are. What it writes goes to e2e-out/server.log.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
OUT=${E2E_OUT:-$ROOT/e2e-out}
mkdir -p "$OUT/media" "$OUT/packages"
for f in "$ROOT"/server/migrations/*.up.sql; do
  psql "$POSTGRES_URL" -q -v ON_ERROR_STOP=1 --single-transaction -f "$f" >/dev/null 2>"$OUT/migrations.log" || {
    echo "$f failed:" && cat "$OUT/migrations.log" && exit 1
  }
done
(cd "$ROOT/server" && go build -o "$OUT/api" ./cmd/api)
secret=$(openssl rand -hex 32)
cd "$ROOT/server"
APP_ENV=dev HTTP_ADDR=:8080 MEDIA_DIR="$OUT/media" PACKAGES_DIR="$OUT/packages" CREATIONS_OPEN=true CREATORS_OPEN=true \
  JWT_SECRET=$secret OTP_PEPPER=$secret MESSAGE_KEY=$secret KEY_BACKUP_SECRET=$secret CREATIONS_SIGNING_KEY=${CREATIONS_SIGNING_KEY:-} \
  nohup "$OUT/api" >"$OUT/server.log" 2>&1 &
for _ in $(seq 60); do
  curl -fsS http://127.0.0.1:8080/api/readyz >/dev/null 2>&1 && echo 'The server is up.' && exit 0
  sleep 1
done
tail -50 "$OUT/server.log"
exit 1
