#!/usr/bin/env bash
# Builds the engine of the mods: engine.c and QuickJS to engine.wasm, and that to the C in ../cpp/box.
#
#   core/build.sh            writes both
#   core/build.sh --check    builds them somewhere else and compares: what is here has to be what comes out
#
# Every tool and QuickJS itself come from their own release pages on GitHub, at one version and with the
# sum they have to have. The same input gives the same bytes, on any Linux with an x86-64 processor.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$(cd "$HERE/.." && pwd)
CACHE=${ZWO_ENGINE_CACHE:-$HOME/.cache/zwo-engine}

QUICKJS=0.19.0
QUICKJS_SUM=755a7a2f1c432402e31d7b7e903be09ce30d73a3be6ed4c9f219e1c0621946c7
WASI=33
WASI_SUM=0ba8b5bfaeb2adf3f29bab5841d76cf5318ab8e1642ea195f88baba1abd47bce
WABT=1.0.40
WABT_SUM=1a3f53f2122cb1db7c6876c0c8c54408fba9345a26cb24b0c0258ac2151bb2ca

fetch() {
  local file=$1 sum=$2 url=$3
  mkdir -p "$CACHE"
  [ -f "$CACHE/$file" ] || curl -fsSL --retry 3 -o "$CACHE/$file.part" "$url" && [ -f "$CACHE/$file" ] || mv "$CACHE/$file.part" "$CACHE/$file"
  echo "$sum  $CACHE/$file" | sha256sum -c --quiet - || {
    rm -f "$CACHE/$file"
    echo "$file is not the one it was: refused." >&2
    exit 1
  }
}
unpack() {
  local folder=$CACHE/$1 file=$CACHE/$2
  [ -f "$folder/.done" ] && return
  rm -rf "$folder"
  mkdir -p "$folder"
  case $file in
    *.zip) unzip -qo "$file" -d "$folder" ;;
    *) tar xzf "$file" -C "$folder" --strip-components=1 ;;
  esac
  touch "$folder/.done"
}

fetch "quickjs-$QUICKJS.zip" "$QUICKJS_SUM" "https://github.com/quickjs-ng/quickjs/releases/download/v$QUICKJS/quickjs-amalgam.zip"
fetch "wasi-sdk-$WASI.tar.gz" "$WASI_SUM" "https://github.com/WebAssembly/wasi-sdk/releases/download/wasi-sdk-$WASI/wasi-sdk-$WASI.0-x86_64-linux.tar.gz"
fetch "wabt-$WABT.tar.gz" "$WABT_SUM" "https://github.com/WebAssembly/wabt/releases/download/$WABT/wabt-$WABT-linux-x64.tar.gz"
unpack "quickjs-$QUICKJS" "quickjs-$QUICKJS.zip"
unpack "wasi-sdk-$WASI" "wasi-sdk-$WASI.tar.gz"
unpack "wabt-$WABT" "wabt-$WABT.tar.gz"

to=$OUT
if [ "${1:-}" = --check ]; then
  to=$(mktemp -d)
  trap 'rm -rf "$to"' EXIT
  mkdir -p "$to/cpp/box"
fi

SDK=$CACHE/wasi-sdk-$WASI
# 4 MB to begin with and never more than 32. The stack of C, 1 MB, is in there too, below everything
# else: what runs over it falls off the box and not into the data.
(cd "$HERE" && "$SDK/bin/clang" --target=wasm32-wasip1 --sysroot="$SDK/share/wasi-sysroot" -mexec-model=reactor -O2 \
  -D_GNU_SOURCE -DNDEBUG -D_WASI_EMULATED_PROCESS_CLOCKS -D_WASI_EMULATED_SIGNAL -Wno-unused-function -Wno-int-conversion \
  -ffile-prefix-map="$CACHE"=. -I"$CACHE/quickjs-$QUICKJS" engine.c -o "$to/engine.wasm" \
  -lwasi-emulated-process-clocks -lwasi-emulated-signal -lm \
  -Wl,--initial-memory=4194304 -Wl,--max-memory=33554432 -Wl,-z,stack-size=1048576 -Wl,--stack-first -Wl,--strip-all)
node "$HERE/box.mjs" "$CACHE/wabt-$WABT/bin/wasm2c" "$to/engine.wasm" "$to/cpp/box"

if [ "$to" != "$OUT" ]; then
  cmp "$to/engine.wasm" "$OUT/engine.wasm"
  for f in "$to"/cpp/box/*; do cmp "$f" "$OUT/cpp/box/$(basename "$f")"; done
  echo 'What is here is what comes out.'
fi
