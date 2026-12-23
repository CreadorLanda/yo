import { beforeEach, expect, mock, test } from 'bun:test';

import { markAppEntered, markAppLeft, whenAppEntered } from '@/data/app-entered';
import { makeReadableWhileLocked, type LockedReadableStore } from '@/data/locked-readable';

// The real one loads React Native, which does not run here.
mock.module('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItemAsync: async () => null,
  setItemAsync: async () => {},
  deleteItemAsync: async () => {},
}));

const { MAX_CALL_KEYS, nextIndex } = await import('@/data/crypto/call-key-store');
const { readsAsLocked } = await import('@/data/phone-lock');

/**
 * An iPhone whose app is closed, and maybe locked, when a call or a tap on a
 * notification starts it (#402, #116).
 */
const read = (file: string) => Bun.file(file).text();
const refuse = async () => {
  throw new Error('errSecInteractionNotAllowed');
};

test('a refused read means locked only on an iPhone that is not on screen', async () => {
  expect(await readsAsLocked('ios', 'background', refuse)).toBe(true);
  expect(await readsAsLocked('ios', 'background', async () => null)).toBe(false);
  // Broken storage in front of the person must not be waited on for ever.
  expect(await readsAsLocked('ios', 'active', refuse)).toBe(false);
  expect(await readsAsLocked('android', 'background', refuse)).toBe(false);
});

/** A keychain that, like Apple's, keeps the rule an item was created with. */
function keychain(items: Record<string, string>) {
  const data = new Map(Object.entries(items).map(([k, v]) => [k, { v, whileLocked: false }]));
  let failSets = 0;
  const store: LockedReadableStore = {
    get: async (k) => data.get(k)?.v ?? null,
    set: async (k, v) => {
      if (failSets > 0) {
        failSets -= 1;
        throw new Error('busy');
      }
      const old = data.get(k);
      data.set(k, { v, whileLocked: old ? old.whileLocked : true });
    },
    remove: async (k) => void data.delete(k),
  };
  return { data, store, failNext: (n: number) => (failSets = n) };
}

test('an old session becomes readable while locked, with the same values', async () => {
  const { data, store } = keychain({ access: 'a', refresh: 'r' });
  await makeReadableWhileLocked(store, ['access', 'refresh', 'user'], 'done');
  expect(data.get('access')).toEqual({ v: 'a', whileLocked: true });
  expect(data.get('refresh')).toEqual({ v: 'r', whileLocked: true });
  expect(data.has('user')).toBe(false);
  expect(data.get('done')?.v).toBe('1');
});

test('it is moved once, and one failed write does not sign the person out', async () => {
  const { data, store, failNext } = keychain({ access: 'a' });
  failNext(1);
  await makeReadableWhileLocked(store, ['access'], 'done');
  expect(data.get('access')?.v).toBe('a');
  let removed = 0;
  await makeReadableWhileLocked(
    { ...store, remove: async () => void (removed += 1) },
    ['access'],
    'done',
  );
  expect(removed).toBe(0);
});

test('a locked phone moves nothing', async () => {
  const { data, store } = keychain({ access: 'a' });
  await expect(makeReadableWhileLocked({ ...store, get: refuse }, ['access'], 'done')).rejects.toThrow();
  expect(data.get('access')?.v).toBe('a');
});

beforeEach(() => markAppLeft());

test('what opens a screen waits for the chat list, in order, and then runs at once', () => {
  const ran: string[] = [];
  whenAppEntered(() => ran.push('tap'));
  const forget = whenAppEntered(() => ran.push('call that ended'));
  whenAppEntered(() => ran.push('call'));
  forget();
  expect(ran).toEqual([]);
  markAppEntered();
  expect(ran).toEqual(['tap', 'call']);
  whenAppEntered(() => ran.push('later'));
  expect(ran).toEqual(['tap', 'call', 'later']);
});

test('signing out drops what waited for the old account', () => {
  const ran: string[] = [];
  whenAppEntered(() => ran.push('old'));
  markAppLeft();
  markAppEntered();
  expect(ran).toEqual([]);
});

test('call keys: the newest chats are kept and the rest named for removal', () => {
  const old = Array.from({ length: MAX_CALL_KEYS }, (_, i) => `old-${i}`);
  const { index, dropped } = nextIndex(old, ['new', 'old-3']);
  expect(index).toHaveLength(MAX_CALL_KEYS);
  expect(index.slice(0, 3)).toEqual(['new', 'old-3', 'old-0']);
  expect(dropped).toEqual([`old-${MAX_CALL_KEYS - 1}`]);
});

test('the session is written readable while locked everywhere it is written', async () => {
  for (const file of ['data/auth-store.ts', 'data/api/client.ts']) {
    const writes = (await read(file)).match(/setItemAsync\((ACCESS_KEY|REFRESH_KEY|USER_KEY)[^;\n]*/g) ?? [];
    expect(writes.length).toBeGreaterThan(0);
    for (const w of writes) expect(w).toContain('SESSION_STORAGE');
  }
});

test('the app is not mounted on a locked phone, and the call is beside it', async () => {
  const layout = await read('app/_layout.tsx');
  const root = layout.slice(layout.indexOf('export default function RootLayout'), layout.indexOf('function App()'));
  expect(root).toContain('{unlocked ? <App /> : null}');
  expect(root).toContain('<CallHost />');
  // Once: a second one would run a second call.
  expect(layout.match(/<CallHost \/>/g)).toHaveLength(1);
});

test('only the call goes out while locked', async () => {
  const calls = await read('data/api/calls.ts');
  for (const path of ['call/token', 'call/hangup', 'call/decline']) {
    expect(calls).toMatch(new RegExp(`${path}.*WHILE_LOCKED`));
  }
  expect(await read('components/call/call-runner.tsx')).toContain('listChats({}, { whileLocked: true })');
});

test('the tap that opened a closed app is asked for, and a message tap opens its chat', async () => {
  const push = await read('data/push.ts');
  expect(push).toContain('getLastNotificationResponse()');
  expect(push).toContain('router.push(`/chat/${chatId}`)');
});

test('Swift and TypeScript agree on what the call center says', async () => {
  const swift = await read('modules/voip-calls/ios/VoipCallCenter.swift');
  const ts = await read('modules/voip-calls/index.ts');
  for (const name of ['answer', 'decline', 'hangup', 'audio_on', 'audio_off', 'token']) {
    expect(swift).toContain(`"${name}"`);
    expect(ts).toContain(`'${name}'`);
  }
});
