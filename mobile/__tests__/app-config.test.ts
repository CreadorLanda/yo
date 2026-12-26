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

test('by default the extension and its keychain group are built', () => {
  delete process.env.IOS_NOTIFICATION_EXTENSION;
  const c = make({ config: appJson.expo });
  expect(plugins(c)).toContain('@bacons/apple-targets');
  // The app's own group first: new items go to the first one, and the session
  // must not land in the group the extension reads.
  expect(c.ios.entitlements['keychain-access-groups']).toEqual([
    '$(AppIdentifierPrefix)app.yo.messenger',
    '$(AppIdentifierPrefix)app.yo.messenger.push',
  ]);
  // Only the holder of an individual Apple account can create an app group.
  expect(c.ios.entitlements['com.apple.security.application-groups']).toBeUndefined();
});

test('IOS_NOTIFICATION_EXTENSION=0 drops the target and the keychain group, nothing else', () => {
  process.env.IOS_NOTIFICATION_EXTENSION = '0';
  const c = make({ config: appJson.expo });
  expect(plugins(c)).not.toContain('@bacons/apple-targets');
  expect(plugins(c)).toContain('expo-secure-store');
  expect(c.ios.entitlements['keychain-access-groups']).toBeUndefined();
  expect(c.ios.bundleIdentifier).toBe('app.yo.messenger');
  expect(c.android.package).toBe('app.yo.messenger');
});

test('the switch leaves the source config untouched', () => {
  const before = JSON.stringify(appJson.expo);
  make.withoutExtension(appJson.expo);
  expect(JSON.stringify(appJson.expo)).toBe(before);
});

test('the app writes the keys where the extension reads them', async () => {
  const { PUSH_ACCESS_GROUP, PUSH_KEYCHAIN_SERVICE } = await import('@/data/push-keys-policy');
  const swift = await Bun.file('targets/notification-service/NotificationService.swift').text();
  const target = require('../targets/notification-service/expo-target.config.js')();
  const own = '$(AppIdentifierPrefix)';
  const group = PUSH_ACCESS_GROUP.replace(`${appJson.expo.ios.appleTeamId}.`, own);
  expect(appJson.expo.ios.entitlements['keychain-access-groups']).toContain(group);
  expect(target.entitlements['keychain-access-groups']).toEqual([group]);
  expect(swift).toContain(`static let group = "${PUSH_ACCESS_GROUP}"`);
  // The library adds a suffix to the service; without it nothing is ever found.
  const store = await Bun.file('node_modules/expo-secure-store/ios/SecureStoreModule.swift').text();
  expect(store).toContain('service.append(":\\(requireAuthentication ? "auth" : "no-auth")")');
  expect(swift).toContain(`static let service = "${PUSH_KEYCHAIN_SERVICE}:no-auth"`);
});

test('a app aparece na lista de apps para onde outra app envia', async () => {
  const { android, ios } = appJson.expo;
  // Tudo o que se possa enviar, um ou vários: o ecrã diz depois o que não pode seguir.
  expect(android.intentFilters.map((f) => [f.action, f.category, f.data])).toEqual([
    ['SEND', ['DEFAULT'], [{ mimeType: '*/*' }]],
    ['SEND_MULTIPLE', ['DEFAULT'], [{ mimeType: '*/*' }]],
  ]);
  // Num iPhone é "Abrir com": qualquer ficheiro, entregue como cópia.
  const types = ios.infoPlist.CFBundleDocumentTypes.flatMap((d) => d.LSItemContentTypes);
  for (const type of ['public.image', 'public.movie', 'public.data', 'app.zwosocial.wastickers']) expect(types).toContain(type);
  expect(ios.infoPlist.LSSupportsOpeningDocumentsInPlace).toBe(false);
  // O módulo que recebe os ficheiros só existe no Android.
  const module = (await Bun.file('modules/shared-files/expo-module.config.json').json()) as { platforms: string[] };
  expect(module.platforms).toEqual(['android']);
});
