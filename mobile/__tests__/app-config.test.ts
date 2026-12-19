import { afterEach, expect, test } from 'bun:test';

import appJson from '../app.json';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const make = require('../app.config.js') as ((a: { config: unknown }) => any) & { withoutExtension: (c: unknown) => any };

const plugins = (c: any) => (c.plugins as unknown[]).map((p) => (Array.isArray(p) ? p[0] : p));
const saved = process.env.IOS_NOTIFICATION_EXTENSION;
afterEach(() => {
  if (saved === undefined) delete process.env.IOS_NOTIFICATION_EXTENSION;
  else process.env.IOS_NOTIFICATION_EXTENSION = saved;
});

test('by default the extension and its app group are built', () => {
  delete process.env.IOS_NOTIFICATION_EXTENSION;
  const c = make({ config: appJson.expo });
  expect(plugins(c)).toContain('@bacons/apple-targets');
  expect(c.ios.entitlements['com.apple.security.application-groups']).toEqual(['group.app.yo.messenger']);
});

test('IOS_NOTIFICATION_EXTENSION=0 drops the target and the app group, nothing else', () => {
  process.env.IOS_NOTIFICATION_EXTENSION = '0';
  const c = make({ config: appJson.expo });
  expect(plugins(c)).not.toContain('@bacons/apple-targets');
  expect(plugins(c)).toContain('expo-secure-store');
  expect(c.ios.entitlements['com.apple.security.application-groups']).toBeUndefined();
  expect(c.ios.bundleIdentifier).toBe('app.yo.messenger');
  expect(c.android.package).toBe('app.yo.messenger');
});

test('the switch leaves the source config untouched', () => {
  const before = JSON.stringify(appJson.expo);
  make.withoutExtension(appJson.expo);
  expect(JSON.stringify(appJson.expo)).toBe(before);
});
