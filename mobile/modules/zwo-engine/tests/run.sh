#!/usr/bin/env bash
# The box, built and attacked on this computer. With --checked, the compiler also watches every step
# that the C takes, which is slower and finds what an attack would only sometimes show.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=${ZWO_ENGINE_OUT:-$(mktemp -d)}
FLAGS=(-O2 -DNDEBUG)
[ "${1:-}" = --checked ] && FLAGS=(-O1 -g -fsanitize=address,undefined -fno-sanitize=alignment,function -fno-sanitize-recover=undefined)
cd "$HERE/.."
mkdir -p "$OUT"
for n in 0 1 2 3; do ${CC:-clang} "${FLAGS[@]}" -w -Icpp/box -c "cpp/box/box_$n.c" -o "$OUT/box_$n.o" & done
wait
${CC:-clang} "${FLAGS[@]}" -Wall -Wno-parentheses -Icpp/box cpp/box.c tests/box_test.c "$OUT"/box_?.o -lm -lpthread -o "$OUT/box_test"
"$OUT/box_test"
