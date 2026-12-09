import { expect, test } from 'bun:test';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { addLiveKitSetup } = require('../plugins/with-livekit-setup');

// The shape of Expo SDK 54's MainApplication.kt, down to the lines around onCreate.
const TEMPLATE = `package app.yo.messenger

import android.app.Application
import android.content.res.Configuration

class MainApplication : Application(), ReactApplication {

  override fun onCreate() {
    super.onCreate()
    DefaultNewArchitectureEntryPoint.releaseLevel = ReleaseLevel.STABLE
    loadReactNative(this)
  }
}
`;

test('LiveKit setup runs right after super.onCreate, before React Native starts (#299)', () => {
  const out = addLiveKitSetup(TEMPLATE);
  expect(out).toContain('import com.livekit.reactnative.LiveKitReactNative');
  const superAt = out.indexOf('super.onCreate()');
  const setupAt = out.indexOf('LiveKitReactNative.setup(this)');
  const reactAt = out.indexOf('DefaultNewArchitectureEntryPoint');
  expect(superAt).toBeGreaterThan(-1);
  expect(setupAt).toBeGreaterThan(superAt);
  expect(setupAt).toBeLessThan(reactAt);
});

test('running the plugin twice adds nothing the second time', () => {
  const once = addLiveKitSetup(TEMPLATE);
  expect(addLiveKitSetup(once)).toBe(once);
  expect(once.match(/LiveKitReactNative\.setup\(this\)/g)).toHaveLength(1);
  expect(once.match(/import com\.livekit\.reactnative\.LiveKitReactNative/g)).toHaveLength(1);
});

test('a template it does not recognise fails the build instead of silently skipping', () => {
  expect(() => addLiveKitSetup('class MainApplication {}')).toThrow(/with-livekit-setup/);
});

test('the plugin is registered', async () => {
  const config = JSON.parse(await Bun.file('app.json').text());
  expect(config.expo.plugins).toContain('./plugins/with-livekit-setup');
});
