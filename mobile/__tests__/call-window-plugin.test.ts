import { expect, mock, test } from 'bun:test';

test('the app says to Android that it can be a small window, and is not opened anew for it', () => {
  type Config = { modResults: { activity: { $: Record<string, string> } } };
  mock.module('expo/config-plugins', () => ({
    AndroidConfig: { Manifest: { getMainActivityOrThrow: (m: Config['modResults']) => m.activity } },
    withAndroidManifest: (c: Config, change: (c: Config) => Config) => change(c),
  }));
  const plugin = require('../plugins/with-call-window') as (c: Config) => Config;
  const was: Config = { modResults: { activity: { $: { 'android:configChanges': 'keyboard|orientation|uiMode' } } } };
  const { $ } = plugin(was).modResults.activity;
  expect($['android:supportsPictureInPicture']).toBe('true');
  expect($['android:configChanges'].split('|').sort()).toEqual(['keyboard', 'orientation', 'screenLayout', 'screenSize', 'smallestScreenSize', 'uiMode']);
  expect((require('../app.json') as { expo: { plugins: unknown[] } }).expo.plugins).toContain('./plugins/with-call-window');
});
