import { expect, mock, test } from 'bun:test';
import { randomBytes } from 'node:crypto';
import nacl from 'tweetnacl';

// Two people on one direct session (#676). Both hold the same root and both
// count from zero, so the old construction sealed Ana's message 0 and Bia's
// message 0 with the same key and the same nonce. These tests run the real
// session module as each of them in turn.

const ana = '00000000-0000-4000-8000-00000000000a';
const bia = '00000000-0000-4000-8000-00000000000b';
let current = ana;

const secureStore = new Map<string, string>();
secureStore.set('auth.access', 'access-token-for-test');
const encryptedSecrets = new Map<string, string>();

const toB64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64url');
const fromB64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64url'));

function signedParty() {
  const identity = nacl.box.keyPair();
  const signing = nacl.sign.keyPair();
  const spk = nacl.box.keyPair();
  const published = new Uint8Array(64);
  published.set(identity.publicKey, 0);
  published.set(signing.publicKey, 32);
  return {
    identity,
    signing,
    spk,
    published: toB64(published),
    signature: toB64(nacl.sign.detached(spk.publicKey, signing.secretKey)),
  };
}

const keys = {
  [ana]: signedParty(),
  [bia]: signedParty(),
};

mock.module('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => { secureStore.set(key, value); },
  deleteItemAsync: async (key: string) => { secureStore.delete(key); },
}));
mock.module('expo-crypto', () => ({
  // Not nacl.randomBytes: the app's PRNG shim routes that back through here.
  getRandomBytes: (size: number) => new Uint8Array(randomBytes(size)),
}));
mock.module('@/data/auth-store', () => ({
  getCurrentUser: () => ({ id: current }),
  bootstrapAuth: async () => ({ id: current }),
}));
mock.module('@/data/db/secrets', () => ({
  getSecret: async (key: string) => encryptedSecrets.get(key) ?? null,
  setSecret: async (key: string, value: string) => { encryptedSecrets.set(key, value); },
  deleteSecret: async (key: string) => { encryptedSecrets.delete(key); },
}));
mock.module('@/data/api/keys', () => ({
  MOST_IDENTITIES: 500,
  identitiesOf: async () => ({ identities: [] }),
  bundleForUsername: async (username: string) => {
    const k = keys[username === 'bia' ? bia : ana];
    return {
      identity_key: k.published,
      signed_pre_key: { key_id: 1, public_key: toB64(k.spk.publicKey), signature: k.signature },
      one_time_pre_key: null,
    };
  },
  identityForUsername: async () => { throw new Error('unexpected_identity_fetch'); },
  myKeyCount: async () => ({ one_time_remaining: 40 }),
  uploadKeys: async () => ({ one_time_remaining: 40 }),
}));
const realClient = require('../data/api/client');
mock.module('@/data/api/client', () => ({ ...realClient }));

for (const id of [ana, bia]) {
  encryptedSecrets.set(
    `e2ee.device_keys.v1.${id}`,
    JSON.stringify({
      identityPublic: toB64(keys[id].identity.publicKey),
      identitySecret: toB64(keys[id].identity.secretKey),
      signingPublic: toB64(keys[id].signing.publicKey),
      signingSecret: toB64(keys[id].signing.secretKey),
      signedPreKeyId: 1,
      signedPreKeyPublic: toB64(keys[id].spk.publicKey),
      signedPreKeySecret: toB64(keys[id].spk.secretKey),
      signedPreKeySignature: keys[id].signature,
      oneTimeSecrets: {},
      nextOtkId: 1,
    }),
  );
}

const session = await import('@/data/crypto/session');
const primitives = await import('@/data/crypto/primitives');

function as(id: string) {
  current = id;
  session.clearSessionCache();
}

function parse(envelope: string) {
  const [header, body] = envelope.slice('soc1.'.length).split('.');
  return {
    header: JSON.parse(Buffer.from(header, 'base64url').toString('utf8')) as {
      v: number;
      ik: string;
      n: number;
    },
    body: fromB64(body),
  };
}

function xor(a: Uint8Array, b: Uint8Array): Uint8Array {
  return a.map((byte, i) => byte ^ b[i]);
}

/** Ana opens the conversation; Bia answers with her own first message. */
async function conversation(fromAna: string, fromBia: string) {
  for (const k of [...secureStore.keys()]) if (k.startsWith('e2ee.session')) secureStore.delete(k);
  as(ana);
  const a0 = await session.encryptForPeerOrFail(bia, fromAna, { peerUsername: 'bia' });
  as(bia);
  expect(await session.decryptFromPeer(ana, a0)).toBe(fromAna);
  const b0 = await session.encryptForPeerOrFail(ana, fromBia, { peerUsername: 'ana' });
  const root = (await session.loadSession(ana))!.rootKey;
  return { a0, b0, root };
}

test('as duas direcções da mesma sessão não partilham chave nem nonce', async () => {
  // Same length on purpose: with a shared key and nonce, the XOR of the two
  // ciphertexts was exactly the XOR of the two messages.
  const fromAna = 'encontro às 15h no café';
  const fromBia = 'combinado, levo o livro';
  const { a0, b0, root } = await conversation(fromAna, fromBia);
  const a = parse(a0);
  const b = parse(b0);

  expect(a.header.n).toBe(0);
  expect(b.header.n).toBe(0);
  expect(a.header.v).toBe(2);
  expect(b.header.v).toBe(2);
  expect(a.header.ik).not.toBe(b.header.ik);

  const rootBytes = fromB64(root);
  const keyA = primitives.directMessageKey(rootBytes, a.header.ik, 0);
  const keyB = primitives.directMessageKey(rootBytes, b.header.ik, 0);
  expect(toB64(keyA)).not.toBe(toB64(keyB));
  expect(toB64(a.body.subarray(0, 24))).not.toBe(toB64(b.body.subarray(0, 24)));

  const plainXor = xor(new TextEncoder().encode(fromAna), new TextEncoder().encode(fromBia));
  const ctA = a.body.subarray(24 + 16);
  const ctB = b.body.subarray(24 + 16);
  expect(toB64(xor(ctA, ctB))).not.toBe(toB64(plainXor));
});

test('cada lado lê as mensagens dos dois, as suas incluídas', async () => {
  const { a0, b0 } = await conversation('olá Bia', 'olá Ana');
  as(ana);
  expect(await session.decryptFromPeer(bia, b0)).toBe('olá Ana');
  // Our own sent messages come back from history and must still open.
  expect(await session.decryptFromPeer(bia, a0)).toBe('olá Bia');
  as(bia);
  expect(await session.decryptFromPeer(ana, b0)).toBe('olá Ana');
});

test('a chave de um lado não abre o que o outro enviou', async () => {
  const { a0, b0, root } = await conversation('primeira', 'resposta');
  const b = parse(b0);
  // Bia's message read as if Ana had sealed it: Ana's key for the same n.
  const forged = { ...b.header, ik: parse(a0).header.ik };
  expect(primitives.openDirect(b.body, fromB64(root), forged)).toBeNull();
  expect(primitives.openDirect(b.body, fromB64(root), { ...b.header, v: 3 })).toBeNull();
});

test('mensagens v1 já guardadas continuam a abrir', async () => {
  const { root } = await conversation('antes', 'depois');
  const rootBytes = fromB64(root);
  const n = 7;
  const boxed = nacl.secretbox(
    new TextEncoder().encode('mensagem antiga'),
    primitives.nonceFromCounter(n),
    primitives.messageKey(rootBytes, n),
  );
  const header = { v: 1, ik: toB64(keys[bia].identity.publicKey), n: 7 };
  const legacy = `soc1.${toB64(new TextEncoder().encode(JSON.stringify(header)))}.${toB64(boxed)}`;
  as(ana);
  expect(await session.decryptFromPeer(bia, legacy)).toBe('mensagem antiga');
});

test('o chat contigo nunca repete nonce, mesmo depois de perder a sessão', async () => {
  as(ana);
  const first = await session.encryptForPeerOrFail(ana, 'nota', { peerUsername: 'ana' });
  await session.clearSession(ana);
  session.clearSessionCache();
  const again = await session.encryptForPeerOrFail(ana, 'nota', { peerUsername: 'ana' });

  const a = parse(first);
  const b = parse(again);
  // The deterministic self root restarts its counter at 0 after the loss.
  expect(a.header.n).toBe(b.header.n);
  expect(a.header.v).toBe(2);
  // Same key, same counter, same text: only a fresh nonce tells them apart.
  expect(toB64(a.body)).not.toBe(toB64(b.body));
  expect(toB64(a.body.subarray(0, 24))).not.toBe(toB64(b.body.subarray(0, 24)));
  expect(await session.decryptFromPeer(ana, first)).toBe('nota');
  expect(await session.decryptFromPeer(ana, again)).toBe('nota');
});

// A reinstall leaves the old one-time keys on the server. Whoever starts a
// session with one of them seals messages the other side can never open, and
// repeats the same handshake every time.
test('uma sessão que o outro lado nunca provou recomeça; uma provada não', async () => {
  for (const k of [...secureStore.keys()]) if (k.startsWith('e2ee.session')) secureStore.delete(k);
  as(ana);
  const a0 = await session.encryptForPeerOrFail(bia, 'primeira', { peerUsername: 'bia' });
  const before = (await session.loadSession(bia))!;
  expect(before.handshake).toBeTruthy();

  expect(await session.renewUnprovenSession(bia, async () => 'bia')).toBe(true);
  const after = (await session.loadSession(bia))!;
  expect(after.rootKey).not.toBe(before.rootKey);
  expect(after.pastRoots).toContain(before.rootKey);

  const a1 = await session.encryptForPeerOrFail(bia, 'segunda', { peerUsername: 'bia' });
  // Our own message under the old root still opens here.
  expect(await session.decryptFromPeer(bia, a0)).toBe('primeira');
  as(bia);
  expect(await session.decryptFromPeer(ana, a1)).toBe('segunda');
  const b0 = await session.encryptForPeerOrFail(ana, 'resposta', { peerUsername: 'ana' });

  as(ana);
  expect(await session.decryptFromPeer(bia, b0)).toBe('resposta');
  // Bia answered under it: proven, so it is left alone.
  expect(await session.renewUnprovenSession(bia, async () => 'bia')).toBe(false);
});
