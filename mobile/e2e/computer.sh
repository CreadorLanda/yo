#!/usr/bin/env bash
# The command line that a creator would install, built from this checkout.
set -euo pipefail
cd "$(dirname "$0")/../.."
for at in sdk/games sdk/mod sdk/world sdk/cli; do (cd "$at" && bun install --frozen-lockfile >/dev/null); done
server/cmd/creations-wasm/build.sh
(cd sdk/games && bun run build) && (cd sdk/mod && node build.mjs) && (cd sdk/cli && node build.mjs)
(cd mods && bun install --frozen-lockfile >/dev/null)
node sdk/cli/dist/zwo.mjs --version
