#!/usr/bin/env node
/**
 * Keeps the development client out of release builds.
 *
 * `expo-dev-client` was linked into the Play build too: the dev launcher,
 * the dev menu, and ML Kit barcode scanning with its model, several MB that
 * nobody installing from the store can use. Autolinking reads its exclude
 * list only from package.json, so this runs as EAS's pre-install hook and adds
 * the dev-client packages to it, for the profiles that set
 * EXCLUDE_DEV_CLIENT=1 in eas.json (preview and production).
 *
 * It edits the build machine's copy only. The development profile, and
 * `bun run dev` here, still get the dev client.
 */
const fs = require('fs');
const path = require('path');

if (process.env.EXCLUDE_DEV_CLIENT !== '1') {
  console.log('[exclude-dev-client] not requested for this profile, leaving the dev client in');
  process.exit(0);
}

const DEV_CLIENT_PACKAGES = [
  'expo-dev-client',
  'expo-dev-launcher',
  'expo-dev-menu',
  'expo-dev-menu-interface',
];

const file = path.join(__dirname, '..', 'package.json');
const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
pkg.expo = pkg.expo ?? {};
pkg.expo.autolinking = pkg.expo.autolinking ?? {};
const exclude = new Set(pkg.expo.autolinking.exclude ?? []);
for (const name of DEV_CLIENT_PACKAGES) exclude.add(name);
pkg.expo.autolinking.exclude = [...exclude];
fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`);
console.log(`[exclude-dev-client] excluded from autolinking: ${DEV_CLIENT_PACKAGES.join(', ')}`);
