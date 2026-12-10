/**
 * Stop expo-task-manager from restoring tasks at boot.
 *
 * Its `TaskBroadcastReceiver` listens for `BOOT_COMPLETED` and re-registers
 * every task that was running. If live location sharing was on, that makes
 * expo-location start `LocationTaskService`, a location foreground service,
 * straight from the boot broadcast. Apps targeting Android 15 may not start
 * that type of foreground service from `BOOT_COMPLETED`, and Play flags it.
 *
 * Nothing here needs to survive a reboot: live location ending when the phone
 * restarts is the intended behaviour, and the push background task registers
 * again on the next FCM wake. So the receiver keeps its own action and
 * `MY_PACKAGE_REPLACED`, and loses `BOOT_COMPLETED`.
 *
 * The library's receiver is replaced as a whole in the app manifest: removing
 * one action from a library's intent filter is not something the manifest
 * merger can target reliably, because intent filters have no key to match on.
 * expo-notifications' own boot receiver only reschedules notifications and
 * is left alone.
 */
const { withAndroidManifest } = require('expo/config-plugins');

const RECEIVER = 'expo.modules.taskManager.TaskBroadcastReceiver';
const KEPT_ACTIONS = [
  'expo.modules.taskManager.TaskBroadcastReceiver.INTENT_ACTION',
  'android.intent.action.MY_PACKAGE_REPLACED',
];

module.exports = function withNoBootTaskRestore(config) {
  return withAndroidManifest(config, (cfg) => {
    const manifest = cfg.modResults.manifest;
    manifest.$ = { ...manifest.$, 'xmlns:tools': 'http://schemas.android.com/tools' };

    const application = manifest.application?.[0];
    if (!application) throw new Error('with-no-boot-task-restore: no <application> in the manifest');

    application.receiver = (application.receiver ?? []).filter(
      (r) => r.$?.['android:name'] !== RECEIVER,
    );
    application.receiver.push({
      $: {
        'android:name': RECEIVER,
        'android:exported': 'false',
        'tools:node': 'replace',
      },
      'intent-filter': [
        { action: KEPT_ACTIONS.map((name) => ({ $: { 'android:name': name } })) },
      ],
    });
    return cfg;
  });
};
