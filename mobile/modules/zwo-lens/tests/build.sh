#!/usr/bin/env bash
# Builds the drawing core for this computer (Linux, x86-64), to try it without a phone.
#
#   tests/build.sh <folder>     leaves `draw` and `core_test` there
#
# Skia comes ready made from the releases of rust-skia, one version after the one of React Native
# Skia (139 was never released there), with the headers of that same version. Both are kept in the
# folder. It wants clang, EGL and GLES (apt install clang libegl-dev libgles-dev libegl-mesa0).
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=${1:?say where to build}
mkdir -p "$OUT"
OUT=$(cd "$OUT" && pwd)

fetch() {
  [ -f "$OUT/$1" ] || curl -sSfL --retry 3 -o "$OUT/$1" "$2"
  echo "$3  $OUT/$1" | sha256sum -c --quiet
}
fetch skia.tar.gz https://github.com/rust-skia/skia-binaries/releases/download/0.88.0/skia-binaries-38fd2e759f27f399c0c5-x86_64-unknown-linux-gnu-egl-gl-pdf-svg-textlayout-vulkan-wayland-webpd-webpe-x11.tar.gz \
  44b802eb5cbef0301200a60997a2b12d12a74d00f5ad27d0ca047c3f814d820e
fetch headers.tar.gz https://codeload.github.com/rust-skia/skia/tar.gz/m140-0.87.4 \
  9621605487589d6cd321db99876521559f434db92eb12324a25c41f91dafa1c4
[ -f "$OUT/lib/libskia.a" ] || { mkdir -p "$OUT/lib" && tar xzf "$OUT/skia.tar.gz" -C "$OUT/lib" --strip-components=1; }
[ -d "$OUT/skia/include" ] || { mkdir -p "$OUT/skia" && tar xzf "$OUT/headers.tar.gz" -C "$OUT/skia" --strip-components=1 --wildcards '*/include/*' '*/modules/skcms/*'; }

FLAGS="-std=c++20 -O2 -g -Wall -Wextra -Werror -Wno-unused-parameter -fno-rtti -DSK_GANESH -DSK_GL ${SANITIZE:+-fsanitize=$SANITIZE -fno-omit-frame-pointer}"
CORE="$HERE/../cpp"
mkdir -p "$OUT/o"
for f in program lens card card-gl worn drawer; do
  clang++ $FLAGS -I"$OUT/skia" -I"$CORE" -c "$CORE/$f.cpp" -o "$OUT/o/$f.o" &
done
wait
for t in draw core_test; do
  [ -f "$HERE/$t.cpp" ] || continue
  # What is in Skia and nobody calls is left out, as in the app.
  clang++ $FLAGS -I"$OUT/skia" -I"$CORE" -I"$HERE" "$HERE/$t.cpp" "$OUT"/o/*.o "$OUT/lib/libskia.a" -Wl,--gc-sections -lEGL -lGLESv2 -lGL -lfreetype -lfontconfig -lpthread -ldl -o "$OUT/$t"
done
