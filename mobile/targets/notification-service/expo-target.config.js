/**
 * Notification Service Extension (#477): wakes for a message push, opens the
 * encrypted text with the keys the app copied into the shared keychain group
 * (data/push-keys.ts) and puts it in the notification.
 *
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = (config) => ({
  type: 'notification-service',
  name: 'NotificationService',
  displayName: 'ZwoSocial notifications',
  deploymentTarget: '15.1',
  entitlements: {
    // The keychain group the app writes the copied keys to; the same value as
    // PUSH_ACCESS_GROUP in data/push-keys-policy.ts.
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
