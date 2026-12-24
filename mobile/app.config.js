/**
 * app.json, plus one switch.
 *
 * IOS_NOTIFICATION_EXTENSION=0 builds the iPhone app without the notification
 * service extension (#477): no extra target to sign, no shared keychain group.
 * An iPhone then shows the generic "New message" instead of the decrypted text,
 * and everything else is the same. Use it if a build fails on the extension's
 * signing.
 *
 * Set it in the environment of the build (`IOS_NOTIFICATION_EXTENSION=0 eas
 * build -p ios`) or under `env` of a profile in eas.json.
 */
const APPLE_TARGETS = '@bacons/apple-targets';
const KEYCHAIN_GROUPS = 'keychain-access-groups';

function withoutExtension(config) {
  // Without the list the app keeps its own group, which is the first one in it.
  const { [KEYCHAIN_GROUPS]: _groups, ...entitlements } = config.ios?.entitlements ?? {};
  return {
    ...config,
    ios: { ...config.ios, entitlements },
    plugins: (config.plugins ?? []).filter((p) => (Array.isArray(p) ? p[0] : p) !== APPLE_TARGETS),
  };
}

module.exports = ({ config }) =>
  process.env.IOS_NOTIFICATION_EXTENSION === '0' ? withoutExtension(config) : config;
module.exports.withoutExtension = withoutExtension;
