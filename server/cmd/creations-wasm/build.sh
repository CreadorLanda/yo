#!/bin/sh
# Makes the check of the command line: sdk/cli/vendor/check.wasm, and the few
# lines of Go that start it in JavaScript. The same source and the same Go give
# the same bytes, so anybody can see that what npm carries is what is here.
#
#   server/cmd/creations-wasm/build.sh [folder]
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=${1:-$here/../../../sdk/cli/vendor}
mkdir -p "$out"
out=$(cd "$out" && pwd)
cd "$here"
GOOS=js GOARCH=wasm CGO_ENABLED=0 go build -trimpath -buildvcs=false -ldflags='-s -w -buildid=' -o "$out/check.wasm" .
cp "$(go env GOROOT)/lib/wasm/wasm_exec.js" "$out/wasm_exec.js"
chmod 644 "$out/check.wasm" "$out/wasm_exec.js"
wc -c "$out/check.wasm"
