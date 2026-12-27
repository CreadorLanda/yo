#!/usr/bin/env bash
# The box and the engine, built and attacked.
#
#   tests/run.sh              on this computer
#   tests/run.sh --checked    the same, with the compiler watching every step that the C takes: slower, and it
#                             finds what an attack would only sometimes show
#   tests/run.sh --threads    the engine alone, with the compiler watching who touches what at the same time
#   tests/run.sh --android    in the phone or the emulator that adb sees, with the compiler of ANDROID_NDK_HOME
#   tests/run.sh --ios        in the iPhone simulator that is open, on a Mac
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=${ZWO_ENGINE_OUT:-$(mktemp -d)}
mkdir -p "$OUT"
cd "$HERE/.."

C=(${CC:-clang})
CPP=(${CXX:-clang++})
FLAGS=(-O2 -DNDEBUG)
LINK=(-lm)
TESTS=(box_test engine_test)
on() { "$OUT/$1"; }
case ${1:-} in
  --checked) FLAGS=(-O1 -g -fsanitize=address,undefined -fno-sanitize=alignment,function -fno-sanitize-recover=undefined) ;;
  --threads)
    FLAGS=(-O1 -g -fsanitize=thread)
    TESTS=(engine_test)
    ;;
  --android)
    abi=$(adb shell getprop ro.product.cpu.abi | tr -d '\r')
    case $abi in
      x86_64) target=x86_64-linux-android24 ;;
      arm64-v8a) target=aarch64-linux-android24 ;;
      *) echo "No build for $abi." >&2 && exit 1 ;;
    esac
    host=$(uname -s | tr '[:upper:]' '[:lower:]')-x86_64
    C=("$ANDROID_NDK_HOME/toolchains/llvm/prebuilt/$host/bin/clang" "--target=$target")
    CPP=("$ANDROID_NDK_HOME/toolchains/llvm/prebuilt/$host/bin/clang++" "--target=$target")
    LINK=(-lm -static-libstdc++)
    on() {
      adb push "$OUT/$1" "/data/local/tmp/$1" >/dev/null
      adb shell "chmod 755 /data/local/tmp/$1 && /data/local/tmp/$1"
    }
    ;;
  --ios)
    sdk=$(xcrun --sdk iphonesimulator --show-sdk-path)
    C=(xcrun --sdk iphonesimulator clang -target "$(uname -m)-apple-ios15.1-simulator" -isysroot "$sdk")
    CPP=(xcrun --sdk iphonesimulator clang++ -target "$(uname -m)-apple-ios15.1-simulator" -isysroot "$sdk")
    LINK=(-framework Security)
    on() { xcrun simctl spawn booted "$OUT/$1"; }
    ;;
  '') ;;
  *) sed -n '2,10p' "$0" && exit 2 ;;
esac
[ "$(uname -s)" = Linux ] && [ "${1:-}" != --android ] && LINK+=(-lpthread)

for n in 0 1 2 3; do "${C[@]}" "${FLAGS[@]}" -w -Icpp/box -c "cpp/box/box_$n.c" -o "$OUT/box_$n.o" & done
"${C[@]}" "${FLAGS[@]}" -Wall -Wno-parentheses -Icpp/box -c cpp/box.c -o "$OUT/box.o" &
wait
for name in "${TESTS[@]}"; do
  if [ "$name" = box_test ]; then
    "${C[@]}" "${FLAGS[@]}" -Wall -Icpp/box -c tests/box_test.c -o "$OUT/$name.o"
    "${CPP[@]}" "${FLAGS[@]}" "$OUT/$name.o" "$OUT/box.o" "$OUT"/box_[0-3].o "${LINK[@]}" -o "$OUT/$name"
  else
    "${CPP[@]}" "${FLAGS[@]}" -std=c++20 -Wall -Icpp -Icpp/box tests/engine_test.cpp cpp/mod-engine.cpp "$OUT/box.o" "$OUT"/box_[0-3].o "${LINK[@]}" -o "$OUT/$name"
  fi
  on "$name"
done
