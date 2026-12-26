#!/usr/bin/env bash
# Two people in the same chat, in two browsers, to see a web game inside the app.
#
#   games/bench/up.sh          opens it all: database, server, app and browsers
#   games/bench/up.sh sync     takes the latest edits of the app to the copy that runs
#   games/bench/up.sh down     closes it all
#
# Then one step at a time, in JavaScript. people.mjs says what A and B can do:
#
#   curl -s --data-binary "await A.tap('Abrir os jogos'); await A.shot('list')" localhost:9400
#
# It wants Linux with bun, Node 22, rsync and Chrome (CHROME=/path/to/it, and CI=1 where there
# is no graphics card). Postgres and Redis come from POSTGRES_URL and REDIS_URL, with the
# migrations already applied, or else from Docker. Go comes from the PATH, or else from Docker.
#
# LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET say where a LiveKit is: games with others and
# calls go through it, and without one they only ring. BENCH_WEB, BENCH_API and BENCH_STEPS are
# the ports, for a second bench beside another one (with a ZWO_BENCH of its own).
#
# The app runs from a copy, because a browser has no local database: there, and only there,
# what waits to be sent stays in memory, and the keys and the theme in the browser's own
# storage. Large letters come from there too.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$(cd "$HERE/../.." && pwd)
export ZWO_BENCH=${ZWO_BENCH:-$HOME/.cache/zwo-bench}
export BENCH_WEB=${BENCH_WEB:-8097} BENCH_API=${BENCH_API:-8098} BENCH_STEPS=${BENCH_STEPS:-9400}
mkdir -p "$ZWO_BENCH/shots" "$ZWO_BENCH/media"

start() {
  local name=$1
  shift
  setsid nohup "$@" >"$ZWO_BENCH/$name.log" 2>&1 &
  echo $! >"$ZWO_BENCH/$name.pid"
}
stop() {
  local name pid
  for name in "$@"; do
    pid=$(cat "$ZWO_BENCH/$name.pid" 2>/dev/null || true)
    [ -n "$pid" ] || continue
    kill -- "-$pid" 2>/dev/null || true
    : >"$ZWO_BENCH/$name.pid"
  done
}
wait_for() {
  local what=$1 seconds=$2
  shift 2
  for _ in $(seq 1 $((seconds * 2))); do
    "$@" >/dev/null 2>&1 && return
    sleep .5
  done
  echo "$what did not come up. What it said is in $ZWO_BENCH" >&2
  exit 1
}
put() { cmp -s "$1" "$2" || cp "$1" "$2"; }

sync() {
  local web=$ZWO_BENCH/web
  if [ ! -d "$ROOT/mobile/node_modules" ]; then
    echo 'Run "bun install" in mobile/ first.' >&2
    exit 1
  fi
  mkdir -p "$web"
  rsync -a --delete --exclude node_modules --exclude .expo --exclude android --exclude ios --exclude .env \
    --exclude /data/outbox.ts --exclude '/data/bench-*.ts' --exclude '/data/db/*.web.ts' --exclude /components/ui/text.tsx "$ROOT/mobile/" "$web/"
  [ -d "$web/node_modules" ] || cp -al "$ROOT/mobile/node_modules" "$web/node_modules" 2>/dev/null || cp -a "$ROOT/mobile/node_modules" "$web/"
  sed "s#from '@/data/db/messages'#from '@/data/bench-queue'#" "$ROOT/mobile/data/outbox.ts" >"$ZWO_BENCH/outbox.ts"
  put "$ZWO_BENCH/outbox.ts" "$web/data/outbox.ts"
  put "$HERE/queue.ts" "$web/data/bench-queue.ts"
  put "$HERE/secrets.web.ts" "$web/data/db/secrets.web.ts"
  put "$HERE/themes.web.ts" "$web/data/db/themes.web.ts"
  put "$ROOT/mobile/data/db/index.web.ts" "$web/data/db/index.web.ts"
  put "$HERE/letters.ts" "$web/data/bench-letters.ts"
  sed "s#style={withFace(style, font ?? active)} />;#style={larger(withFace(style, font ?? active), rest)} />;#; 1i import { larger } from '@/data/bench-letters';" \
    "$ROOT/mobile/components/ui/text.tsx" >"$ZWO_BENCH/text.tsx"
  grep -q 'style={larger' "$ZWO_BENCH/text.tsx" || echo 'Text has changed: large letters will not be seen.' >&2
  put "$ZWO_BENCH/text.tsx" "$web/components/ui/text.tsx"
  # The modules may be links to those of the app, so the file is replaced and not written over.
  local size=react-native-web/dist/exports/Dimensions/index.js
  sed "s/fontScale: 1,/fontScale: Number(globalThis.localStorage?.getItem('bench:letters') || 1),/" "$ROOT/mobile/node_modules/$size" >"$ZWO_BENCH/size.js"
  cmp -s "$ZWO_BENCH/size.js" "$web/node_modules/$size" || cp --remove-destination "$ZWO_BENCH/size.js" "$web/node_modules/$size"
}

case ${1:-up} in
  sync)
    sync
    exit
    ;;
  down)
    stop people web api
    docker stop zwo-bench-pg zwo-bench-redis >/dev/null 2>&1 || true
    exit
    ;;
esac

stop people web api
if [ -z "${POSTGRES_URL:-}" ]; then
  export POSTGRES_URL='postgres://zwo@localhost:55460/zwo?sslmode=disable'
  docker stop zwo-bench-pg >/dev/null 2>&1 || true
  docker run -d --rm --name zwo-bench-pg -p 127.0.0.1:55460:5432 --tmpfs /var/lib/postgresql/data \
    -e POSTGRES_USER=zwo -e POSTGRES_DB=zwo -e POSTGRES_HOST_AUTH_METHOD=trust postgres:17-alpine >/dev/null
  wait_for Postgres 40 docker exec zwo-bench-pg pg_isready -q -h 127.0.0.1 -U zwo
  docker run --rm --network host -v "$ROOT/server/migrations:/m:ro" migrate/migrate:v4.18.3 -path=/m -database "$POSTGRES_URL" up 2>&1 | tail -1
fi
if [ -z "${REDIS_URL:-}" ]; then
  export REDIS_URL=redis://localhost:56460/0
  docker stop zwo-bench-redis >/dev/null 2>&1 || true
  docker run -d --rm --name zwo-bench-redis -p 127.0.0.1:56460:6379 redis:7-alpine >/dev/null
fi

if command -v go >/dev/null; then
  (cd "$ROOT/server" && go build -o "$ZWO_BENCH/api" ./cmd/api)
else
  mkdir -p "$HOME/go"
  docker run --rm -u "$(id -u):$(id -g)" -e HOME=/tmp -e GOCACHE=/work/go-build -e GOFLAGS=-buildvcs=false -e CGO_ENABLED=0 \
    -v "$HOME/go:/go" -v "$ZWO_BENCH:/work" -v "$ROOT/server:/src" -w /src golang:1.26-alpine go build -o /work/api ./cmd/api
fi
# A new server each time also forgets how many people signed in: it lets ten in every ten minutes.
throwaway=$(openssl rand -hex 32)
start api env -C "$ROOT/server" APP_ENV=dev HTTP_ADDR=:$BENCH_API CORS_ALLOWED_ORIGINS=http://localhost:$BENCH_WEB MEDIA_DIR="$ZWO_BENCH/media" \
  LIVEKIT_URL="${LIVEKIT_URL:-ws://localhost:8099}" LIVEKIT_API_KEY="${LIVEKIT_API_KEY:-bench}" LIVEKIT_API_SECRET="${LIVEKIT_API_SECRET:-$throwaway}" \
  JWT_SECRET="$throwaway" OTP_PEPPER="$throwaway" MESSAGE_KEY="$throwaway" KEY_BACKUP_SECRET="$throwaway" "$ZWO_BENCH/api"
answers() { [ "$(curl -s -m 1 -o /dev/null -w '%{http_code}' localhost:$BENCH_API/api/webgames)" = 401 ]; }
wait_for 'The server' 20 answers

sync
# With CI set, Metro does not look at what "sync" changes.
start web env -u CI -C "$ZWO_BENCH/web" EXPO_NO_TELEMETRY=1 EXPO_PUBLIC_API_URL=http://localhost:$BENCH_API BROWSER=none bunx expo start --web --port "$BENCH_WEB"
wait_for 'The app' 40 grep -q 'Waiting on' "$ZWO_BENCH/web.log"
# The first bundle takes half a minute, and a browser would sit in front of it.
bundle=$(curl -s -m 60 localhost:$BENCH_WEB/ | grep -oE 'src="[^"]+"' | head -1 | sed 's/src="//;s/"//;s/&amp;/\&/g')
if ! curl -sf -m 180 -o /dev/null "localhost:$BENCH_WEB$bundle"; then
  echo "The app does not build: see $ZWO_BENCH/web.log" >&2
  exit 1
fi

start people node "$HERE/serve.mjs"
wait_for 'The two people' 90 grep -q '^ready' "$ZWO_BENCH/people.log"
echo "Ready. Steps go to localhost:$BENCH_STEPS, pictures to $ZWO_BENCH/shots."
