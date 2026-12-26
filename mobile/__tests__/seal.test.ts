import { beforeEach, describe, expect, mock, test } from 'bun:test';
import nacl from 'tweetnacl';

import { bytesToB64url } from '@/data/crypto/encoding';
import { openWith } from '@/data/crypto/seal';

/**
 * What the server closed and only a phone of the person opens (#337). The
 * sealed text was made by the server's half: seal_test.go has the same one.
 */
const SEALED =
  'zs1.nDoW091iBrSd8OUmSRJfxJC_mQUbZmLUbrSEKQVmKWoZIyQu6NbD2ufaBVhjMApbAhNzP13u8cNksu2eOTG4sghentBUToaooJkn-3D_LZXr1zdQxMhj0pSHw1CxrQfm3LigDfzyRI5sXPQzEVGXxWWjYosniLecDHl4xSOhZkYZ_AfFNpcOCmqzkoy5rVGr0c3mklB5ZMIAf8arNCcwYfiUDxtZUhvQJi0_uU4CDHNhAZhV0ZU_SPT8HyGQ';
const pair = (byte: number) => {
  const secret = new Uint8Array(32).fill(byte);
  return { identityPublic: bytesToB64url(nacl.scalarMult.base(secret)), identitySecret: bytesToB64url(secret) };
};
const phone = pair(7);
const other = pair(5);

let me: { id: string } | null = { id: 'ana' };
let keys: object | null = null;
let retired: object[] = [];
const kept = new Map<string, string>();
const shown: { title: string; body: string; data: object }[] = [];
let state = 'background';
let onScreen: string | null = null;
mock.module('react-native', () => ({ AppState: { get currentState() { return state; } } }));
mock.module('expo-notifications', () => ({ scheduleNotificationAsync: async (n: { content: (typeof shown)[number] }) => shown.push(n.content) }));
mock.module('@/i18n', () => ({ t: (k: string) => k, getLocale: () => 'pt' }));
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => me, bootstrapAuth: async () => me }));
mock.module('@/data/crypto/device-keys', () => ({ loadDeviceKeys: async () => keys, retiredKeySets: async () => retired }));
mock.module('@/data/db/secrets', () => ({
  getSecret: async (k: string) => kept.get(k) ?? null,
  setSecret: async (k: string, v: string) => void kept.set(k, v),
  deleteSecret: async (k: string) => void kept.delete(k),
}));
mock.module('@/data/inbox-store', () => ({ inboxOnScreen: () => onScreen }));

const { allWithWords, forgetWords, openWords, withWords } = await import('@/data/inbox-words');
const { inboxWordsFor, presentInboxNotification } = await import('@/data/inbox-notification');

const row = (id: string, sealed?: string) => ({
  id, app: 'instagram', name: id, last_at: '2026-12-25T10:00:00Z', mine: false, unread: 1, muted: false, archived: false, ...(sealed ? { sealed } : {}),
});

beforeEach(() => {
  forgetWords();
  kept.clear();
  shown.length = 0;
  me = { id: 'ana' };
  keys = phone;
  retired = [];
  state = 'background';
  onScreen = null;
});

describe('opening', () => {
  test('the phone it was closed for reads it, and no other', () => {
    expect(openWith(SEALED, phone.identityPublic, phone.identitySecret)).toBe('Olá! Ainda há a azul? 💙');
    expect(openWith(SEALED, other.identityPublic, other.identitySecret)).toBeNull();
  });

  test('anything else is nothing, and never an error', () => {
    const changed = SEALED.slice(0, -4) + (SEALED.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    for (const bad of ['', 'olá', 'zs1.', 'zs1.%%%', SEALED.slice(0, 90), SEALED.slice(4), changed]) {
      expect(openWith(bad, phone.identityPublic, phone.identitySecret)).toBeNull();
    }
  });

  test('one closed before the keys were restored opens with the older ones', async () => {
    keys = other;
    expect(await openWords(SEALED)).toBeNull();
    retired = [phone];
    expect(await openWords(SEALED)).toBe('Olá! Ainda há a azul? 💙');
  });
});

describe('the list', () => {
  test('has its words, and what could not be opened has none', async () => {
    const out = await allWithWords([row('a', SEALED), row('b'), row('c', 'zs1.AAAA')]);
    expect(out.map((x) => x.text)).toEqual(['Olá! Ainda há a azul? 💙', '', '']);
    expect(out.some((x) => 'sealed' in x)).toBe(false);
  });

  test('one opened once is not opened again, even after a restart', async () => {
    await withWords(row('a', SEALED));
    await Bun.sleep(1600);
    expect(kept.size).toBe(1);
    const saved = new Map(kept);
    forgetWords();
    expect(kept.size).toBe(0);
    for (const [k, v] of saved) kept.set(k, v);
    keys = null;
    expect((await withWords(row('a', SEALED))).text).toBe('Olá! Ainda há a azul? 💙');
    // Someone else who signs in here has nothing of it.
    me = { id: 'rui' };
    expect((await withWords(row('a', SEALED))).text).toBe('');
  });
});

describe('the notification', () => {
  const push = { type: 'inbox.message', thread_id: 't1', app: 'instagram', name: 'Rui', sealed: SEALED };

  test('is written on the phone', async () => {
    expect(await presentInboxNotification(push)).toBe(true);
    expect(shown[0]).toMatchObject({ title: 'Rui · Instagram', body: 'Olá! Ainda há a azul? 💙', data: { type: 'inbox.message', thread_id: 't1', app: 'instagram' } });
  });

  test('says there is one when it cannot be opened, and leaves the rest to the server', async () => {
    keys = other;
    expect(await inboxWordsFor(push)).toEqual({ title: 'Rui · Instagram', body: 'push.new_message' });
    // A photo has its line already, and several at once are no conversation.
    expect(await presentInboxNotification({ ...push, sealed: undefined })).toBe(false);
    expect(await presentInboxNotification({ ...push, thread_id: undefined })).toBe(false);
    expect(await presentInboxNotification({ ...push, type: 'message.new' })).toBe(false);
    expect(shown).toEqual([]);
  });

  test('is not needed with the app open, on that conversation, or signed out', async () => {
    state = 'active';
    expect(await presentInboxNotification(push)).toBe(false);
    state = 'background';
    onScreen = 't1';
    expect(await presentInboxNotification(push)).toBe(false);
    onScreen = null;
    me = null;
    expect(await presentInboxNotification(push)).toBe(false);
    expect(shown).toEqual([]);
  });
});
