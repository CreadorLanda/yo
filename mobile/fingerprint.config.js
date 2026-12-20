/**
 * Leave the development client out of the runtime fingerprint.
 *
 * Release builds drop expo-dev-client from autolinking (see
 * scripts/exclude-dev-client.js), but only on the build machine. Everywhere
 * else the fingerprint is computed with it linked: by eas-cli before the
 * build, and by the OTA workflow when it publishes an update. If the dev
 * client counted, the build would fail its runtime version check, and if it
 * passed, no update published from CI would match the store build.
 *
 * Ignoring it is safe because no JavaScript in the app imports it. An update
 * runs the same way whether the binary carries the dev launcher or not.
 */

/** @type {import('expo/fingerprint').Config} */

const DEV_CLIENT_PACKAGES = [
  'expo-dev-client',
  'expo-dev-launcher',
  'expo-dev-menu',
  'expo-dev-menu-interface',
];

module.exports = {
  ignorePaths: DEV_CLIENT_PACKAGES.map((name) => `node_modules/${name}/**/*`),
  fileHookTransform(source, chunk) {
    if (source.type !== 'contents' || !source.id.startsWith('expoAutolinkingConfig:') || chunk == null) {
      return chunk;
    }
    const config = JSON.parse(chunk.toString());
    config.modules = config.modules.filter((m) => !DEV_CLIENT_PACKAGES.includes(m.packageName));
    return JSON.stringify(config);
  },
};
