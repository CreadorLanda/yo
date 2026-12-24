/**
 * Notification Service Extension (#477): wakes for a message push, opens the
 * encrypted text with the keys the app copied into the shared keychain group
 * (data/push-keys.ts) and puts it in the notification.
 *
 * @type {import('@bacons/apple-targets/app.plugin').ConfigFunction}
 */
module.exports = () => ({
  type: 'notification-service',
  name: 'NotificationService',
  displayName: 'ZwoSocial notifications',
  deploymentTarget: '15.1',
  entitlements: {
    // The keychain group the app writes the copied keys to (PUSH_ACCESS_GROUP in
    // data/push-keys-policy.ts), and only that one: the app's own group holds
    // the session. A keychain group needs nothing on the Apple portal, unlike an
    // app group, which only the holder of an individual account can create.
    'keychain-access-groups': ['$(AppIdentifierPrefix)app.yo.messenger.push'],
  },
});
