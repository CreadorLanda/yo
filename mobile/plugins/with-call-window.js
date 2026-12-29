/**
 * Lets the app shrink to a small window over the others during a call (Android).
 *
 * The activity has to say that it can, and to take the change of size itself:
 * otherwise Android would open it anew, and the call would begin again.
 */
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

const TAKES = ['screenSize', 'smallestScreenSize', 'screenLayout', 'orientation'];

module.exports = function withCallWindow(config) {
  return withAndroidManifest(config, (cfg) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults);
    activity.$['android:supportsPictureInPicture'] = 'true';
    const has = (activity.$['android:configChanges'] ?? '').split('|').filter(Boolean);
    activity.$['android:configChanges'] = [...new Set([...has, ...TAKES])].join('|');
    return cfg;
  });
};
