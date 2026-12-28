import { expect, mock, test } from 'bun:test';
import nacl from 'tweetnacl';

const me = 'me';
const rui = 'rui';
const chat = 'grupo';
const secrets = new Map<string, string>();
const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64url');

mock.module('@/data/auth-store', () => ({ getCurrentUser: () => ({ id: me }) }));
mock.module('@/data/db/secrets', () => ({
  getSecret: async (k: string) => secrets.get(k) ?? null,
  setSecret: async (k: string, v: string) => {
    secrets.set(k, v);
  },
}));
mock.module('@/data/db', () => ({ getDB: async () => { throw new Error('no_db'); } }));
mock.module('@/data/bot-store', () => ({ excludedFromGroupKey: async () => new Set() }));
mock.module('@/data/push-keys', () => ({ mirrorGroupKey: () => {} }));
mock.module('@/data/crypto/prng', () => ({}));
mock.module('@/data/api/groups', () => ({
  fetchSenderKeys: async () => ({ epoch: 1, keys: [] }),
  getGroup: async () => ({ members: [] }),
  publishSenderKeys: async () => {},
  requestSenderKeys: async () => {},
}));
const primitives = await import('@/data/crypto/primitives');
mock.module('@/data/crypto/session', () => ({
  ...primitives,
  E2EEUnavailable: class extends Error {},
  asE2EEUnavailable: (e: unknown) => e,
  decryptFromPeer: async () => null,
  encryptForPeerOrFail: async () => 'soc1.x.y',
  renewUnprovenSession: async () => false,
  forgetIdentityCheck: () => {},
  forgetIdentityChecks: () => {},
  keepUpWithAll: async () => ({ changed: new Set(), lost: new Set() }),
}));

const group = await import('@/data/crypto/group-session');

function envelope(key: Uint8Array, n: number, text: string) {
  const boxed = nacl.secretbox(new TextEncoder().encode(text), primitives.nonceFromCounter(n), primitives.messageKey(key, n));
  const header = b64(new TextEncoder().encode(JSON.stringify({ v: 1, s: rui, e: 1, n })));
  return `soc1g.${header}.${b64(boxed)}`;
}

test('replay de envelope de grupo soc1g. com o mesmo remetente, época e nonce é rejeitado', async () => {
  const key = nacl.randomBytes(32);
  secrets.set(`e2ee.group.v1.${me}.${chat}.${rui}.1`, JSON.stringify({ chatId: chat, epoch: 1, key: b64(key), sendN: 0 }));
  const first = envelope(key, 0, 'olá');
  expect(await group.decryptFromGroup(chat, first)).toBe('olá');
  expect(await group.decryptFromGroup(chat, first)).toBeNull();
  const second = envelope(key, 1, 'outra');
  expect(await group.decryptFromGroup(chat, second)).toBe('outra');
});
