import { expect, mock, test } from 'bun:test';
import nacl from 'tweetnacl';

// A sealed group key that does not open comes back as the sentence shown in
// place of a message. That sentence was saved as the key, and the sender's
// messages in the group threw or stayed unreadable from then on.

const me = 'me';
const rui = 'rui';
const chat = 'grupo';
const secrets = new Map<string, string>();
let opens = '[encrypted message — missing keys]';

const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64url');

mock.module('@/data/auth-store', () => ({ getCurrentUser: () => ({ id: me }) }));
mock.module('@/data/db/secrets', () => ({
  getSecret: async (k: string) => secrets.get(k) ?? null,
  setSecret: async (k: string, v: string) => { secrets.set(k, v); },
}));
mock.module('@/data/db', () => ({ getDB: async () => { throw new Error('no_db'); } }));
mock.module('@/data/bot-store', () => ({ excludedFromGroupKey: async () => new Set() }));
mock.module('@/data/push-keys', () => ({ mirrorGroupKey: () => {} }));
mock.module('@/data/crypto/prng', () => ({}));
mock.module('@/data/api/groups', () => ({
  fetchSenderKeys: async () => ({ epoch: 1, keys: [{ user_id: rui, epoch: 1, ciphertext: 'soc1.x.y' }] }),
  getGroup: async () => ({ members: [] }),
  publishSenderKeys: async () => {},
  requestSenderKeys: async () => {},
}));
const primitives = await import('@/data/crypto/primitives');
mock.module('@/data/crypto/session', () => ({
  ...primitives,
  E2EEUnavailable: class extends Error {},
  asE2EEUnavailable: (e: unknown) => e,
  decryptFromPeer: async () => opens,
  encryptForPeerOrFail: async () => 'soc1.x.y',
  renewUnprovenSession: async () => false,
  forgetIdentityCheck: () => {},
  forgetIdentityChecks: () => {},
  keepUpWithAll: async () => ({ changed: new Set(), lost: new Set() }),
}));

const group = await import('@/data/crypto/group-session');

const key = nacl.randomBytes(32);
const sealed = nacl.secretbox(new TextEncoder().encode('olá'), primitives.nonceFromCounter(0), primitives.messageKey(key, 0));
const header = b64(new TextEncoder().encode(JSON.stringify({ v: 1, s: rui, e: 1, n: 0 })));
const envelope = `soc1g.${header}.${b64(sealed)}`;

test('a failed open is not kept as the key, and the real one is taken later', async () => {
  await group.syncGroupKeys(chat);
  expect(secrets.size).toBe(0);
  expect(await group.decryptFromGroup(chat, envelope)).toBeNull();

  opens = b64(key);
  await group.syncGroupKeys(chat);
  expect(await group.decryptFromGroup(chat, envelope)).toBe('olá');
});

test('a phone that already saved the sentence recovers', async () => {
  const [slot] = [...secrets.keys()];
  secrets.set(slot, JSON.stringify({ chatId: chat, epoch: 1, key: '[encrypted message — cannot decrypt]', sendN: 0 }));
  expect(await group.decryptFromGroup(chat, envelope)).toBeNull();
  await group.syncGroupKeys(chat);
  // Opened once already, in the test above: from here on it is history.
  expect(await group.decryptFromGroup(chat, envelope, { history: true })).toBe('olá');
});
