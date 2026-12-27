import { beforeEach, describe, expect, mock, test } from 'bun:test';

import type { Installed } from '../data/creations/installed';
import { phone, signed, who } from './support/phone';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;
phone();
mock.module('expo-localization', () => ({ getLocales: () => [{ languageCode: 'pt' }] }));
mock.module('expo-router', () => ({ router: { push() {} } }));
// The version is on the phone already: nothing is brought, looked for or drawn.
mock.module('../data/creations/flow', () => ({ bringCreation: async () => null, haveCreation: async () => null, sayCannot() {} }));
mock.module('../data/creations/install', () => ({ examine: async () => null, versionOf() {} }));
mock.module('../data/creations/updates', () => ({ acceptMore: async () => false, lookForUpdate: async () => {}, waitsFor: () => false }));
mock.module('../data/web-games/store', () => ({ loadWebGames: async () => {}, webGame: () => undefined }));
mock.module('../data/web-games/creators', () => ({ gameOf: (it: Installed) => it }));
mock.module('../data/toast-store', () => ({ showToast() {} }));

const store = await import('../data/creations/installed');
const { allowTests, devMode, forgetDevMode } = await import('../data/creations/dev-mode');
const { wipeNotes, loadNotes } = await import('../data/creations/notes');
const { dismissDialog, openDialog, resetDialogs } = await import('../data/dialog-store');
const { gameOfTable } = await import('../data/web-games/table-game');

const beta = {
  id: 'ao.tina.batata', kind: 'game', category: 'party', by: { handle: 'tina', name: 'Tina', verified: false }, since: 1, used: 1,
  release: '1.0.0', build: 'beta-1', hash: 'a'.repeat(64), channel: 'beta', sealed: { seal: '{}', signature: `${'A'.repeat(86)}==`, key: '00000000' }, manifest: '{}',
  url: 'https://api.example/m/x/', name: 'Batata quente', about: { pt: 'x', en: 'x' }, age: 4, size: 1, ends: null, network: [],
  permissions: ['rooms'], grants: {}, shown: { picture: true },
} as unknown as Installed;
const web = { id: beta.id, build: 'beta-1', name: 'Batata quente', seats: 8, channel: 'beta', by: 'Tina' } as const;

const touch = async (at: 'cancel' | 'yes') => {
  await Promise.resolve();
  const d = openDialog()!;
  const b = d.buttons.find((x) => (x.style === 'cancel') === (at === 'cancel'))!;
  dismissDialog(d.id);
  b.onPress?.();
};

beforeEach(async () => {
  resetDialogs();
  store.resetInstalled();
  await wipeNotes();
  forgetDevMode();
  signed.in = true;
  who.id = 'tina';
  await loadNotes();
  await store.loadInstalled();
  store.putInstalled(beta);
});

describe('the game of a table of a version under test', () => {
  test('where tests are on it opens with no question', async () => {
    allowTests(true);
    expect((await gameOfTable(web))?.build).toBe('beta-1');
    expect(openDialog()).toBeNull();
  });

  test('where they are off the person is asked, and not told that the test is over', async () => {
    const asked = gameOfTable(web);
    await touch('cancel');
    expect(await asked).toBeNull();
    expect(devMode().tests).toBe(false);
    const again = gameOfTable(web);
    await touch('yes');
    expect((await again)?.build).toBe('beta-1');
    expect(devMode()).toEqual({ mode: false, tests: true });
  });
});
