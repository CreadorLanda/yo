import { expect, mock, test } from 'bun:test';
import { randomBytes } from 'node:crypto';
import nacl from 'tweetnacl';

const ana = '00000000-0000-4000-8000-00000000000a';
const bia = '00000000-0000-4000-8000-00000000000b';
let current = ana;

const secureStore = new Map<string, string>();
const encryptedSecrets = new Map<string, string>();
const toB64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64url');

function party() {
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

const keys: Record<string, ReturnType<typeof party>> = {
  [ana]: party(),
  [bia]: party(),
};

let bundleHook: ((username: string) => unknown) | null = null;
let identityNow = keys[bia].published;

mock.module('expo-secure-store', () => ({
  getItemAsync: async (key: string) => secureStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => {
    secureStore.set(key, value);
  },
  deleteItemAsync: async (key: string) => {
    secureStore.delete(key);
  },
}));
mock.module('expo-crypto', () => ({
  getRandomBytes: (size: number) => new Uint8Array(randomBytes(size)),
}));
mock.module('@/data/auth-store', () => ({
  getCurrentUser: () => ({ id: current }),
  bootstrapAuth: async () => ({ id: current }),
}));
mock.module('@/data/db/secrets', () => ({
  getSecret: async (key: string) => encryptedSecrets.get(key) ?? null,
  setSecret: async (key: string, value: string) => {
    encryptedSecrets.set(key, value);
  },
  deleteSecret: async (key: string) => {
    encryptedSecrets.delete(key);
  },
}));
mock.module('@/data/api/keys', () => ({
  MOST_IDENTITIES: 500,
  identitiesOf: async () => ({ identities: [] }),
  bundleForUsername: async (username: string) => {
    if (bundleHook) return bundleHook(username);
    const k = keys[username === 'bia' ? bia : ana];
    return {
      identity_key: k.published,
      signed_pre_key: { key_id: 1, public_key: toB64(k.spk.publicKey), signature: k.signature },
      one_time_pre_key: null,
    };
  },
  identityForUsername: async () => ({ identity_key: identityNow }),
  myKeyCount: async () => ({ one_time_remaining: 40 }),
  uploadKeys: async () => ({ one_time_remaining: 40 }),
}));
mock.module('@/data/api/client', () => ({ ApiError: class extends Error {} }));
mock.module('@/data/push-keys', () => ({ mirrorDirectSession: () => {}, clearPushKeys: () => {} }));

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
const identity = await import('@/data/crypto/identity');

function as(id: string) {
  current = id;
  session.clearSessionCache();
}

function resetSessions() {
  for (const k of [...secureStore.keys()]) if (k.startsWith('e2ee.session')) secureStore.delete(k);
  session.clearSessionCache();
  bundleHook = null;
}

test('MITM que troca o SPK e mantém a identity falha a assinatura e o handshake é recusado', async () => {
  resetSessions();
  as(ana);
  const attackerSpk = nacl.box.keyPair();
  bundleHook = () => ({
    identity_key: keys[bia].published,
    signed_pre_key: {
      key_id: 1,
      public_key: toB64(attackerSpk.publicKey),
      signature: keys[bia].signature,
    },
    one_time_pre_key: null,
  });
  await expect(session.encryptForPeerOrFail(bia, 'oi', { peerUsername: 'bia' })).rejects.toThrow();
  expect(await session.loadSession(bia)).toBeNull();
});

test('bundle com signature vazia ou assinatura corrompida é recusado', async () => {
  resetSessions();
  as(ana);
  bundleHook = () => ({
    identity_key: keys[bia].published,
    signed_pre_key: { key_id: 1, public_key: toB64(keys[bia].spk.publicKey), signature: '' },
    one_time_pre_key: null,
  });
  await expect(session.establishSessionAsInitiator(bia, 'bia')).rejects.toThrow('spk_signature_invalid');

  const bad = keys[bia].signature.slice(0, -2) + 'aa';
  bundleHook = () => ({
    identity_key: keys[bia].published,
    signed_pre_key: { key_id: 1, public_key: toB64(keys[bia].spk.publicKey), signature: bad },
    one_time_pre_key: null,
  });
  await expect(session.establishSessionAsInitiator(bia, 'bia')).rejects.toThrow('spk_signature_invalid');
  expect(identity.verifySpkSignature(keys[bia].published, toB64(keys[bia].spk.publicKey), '')).toBe(false);
});

test('replay do mesmo envelope soc1. é rejeitado; fora de ordem dentro da janela abre', async () => {
  resetSessions();
  as(ana);
  const m0 = await session.encryptForPeerOrFail(bia, 'zero', { peerUsername: 'bia' });
  const m1 = await session.encryptForPeerOrFail(bia, 'um', { peerUsername: 'bia' });
  const m2 = await session.encryptForPeerOrFail(bia, 'dois', { peerUsername: 'bia' });

  as(bia);
  expect(await session.decryptFromPeer(ana, m2)).toBe('dois');
  expect(await session.decryptFromPeer(ana, m0)).toBe('zero');
  expect(await session.decryptFromPeer(ana, m1)).toBe('um');
  expect(await session.decryptFromPeer(ana, m1)).toBe('[encrypted message — replay rejected]');
});

test('ping-pong replay A→B→A→B no mesmo n é sempre rejeitado', async () => {
  resetSessions();
  as(ana);
  const envelopeA = await session.encryptForPeerOrFail(ana, 'nota-a', { peerUsername: 'ana' });
  await session.clearSession(ana);
  session.clearSessionCache();
  const envelopeB = await session.encryptForPeerOrFail(ana, 'nota-b', { peerUsername: 'ana' });
  expect(envelopeA).not.toBe(envelopeB);

  expect(await session.decryptFromPeer(ana, envelopeA)).toBe('nota-a');
  expect(await session.decryptFromPeer(ana, envelopeB)).toBe('nota-b');
  expect(await session.decryptFromPeer(ana, envelopeA)).toBe('[encrypted message — replay rejected]');
  expect(await session.decryptFromPeer(ana, envelopeB)).toBe('[encrypted message — replay rejected]');
  expect(await session.decryptFromPeer(ana, envelopeA)).toBe('[encrypted message — replay rejected]');
});

test('mudança de identity key do par activa o aviso', async () => {
  resetSessions();
  as(ana);
  await session.encryptForPeerOrFail(bia, 'olá', { peerUsername: 'bia' });
  identityNow = keys[bia].published;
  expect(await session.ensurePeerIdentityCurrent(bia, 'bia')).toBe(false);

  const rotated = party();
  identityNow = rotated.published;
  expect(await session.ensurePeerIdentityCurrent(bia, 'bia')).toBe(true);
  // The bundle is still of the other identity: nothing is sealed until the two agree.
  const before = keys[bia];
  await expect(session.encryptForPeerOrFail(bia, 'x', { peerUsername: 'bia' })).rejects.toThrow('e2ee_unavailable');
  keys[bia] = rotated;
  await session.encryptForPeerOrFail(bia, 'x', { peerUsername: 'bia' });
  expect((await session.loadSession(bia))?.peerIdentityPublic).toBe(rotated.published);
  keys[bia] = before;
});
