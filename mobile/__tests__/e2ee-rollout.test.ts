import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { randomBytes } from 'node:crypto';
import nacl from 'tweetnacl';

/**
 * What the signed identity (#760) must not cost the conversations people
 * already have: two phones and the real cryptography, with only the network
 * and the two stores replaced.
 */
const ana = '00000000-0000-4000-8000-00000000000a';
const bia = '00000000-0000-4000-8000-00000000000b';
const GROUP = 'grupo';
let current = ana;

const keychain = new Map<string, string>();
const secrets = new Map<string, string>();
const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64url');
const nameOf = (id: string) => (id === bia ? 'bia' : 'ana');
const idOf = (username: string) => (username === 'bia' ? bia : ana);

function phone() {
  const identity = nacl.box.keyPair();
  const signing = nacl.sign.keyPair();
  const spk = nacl.box.keyPair();
  const legacy = b64(identity.publicKey);
  return {
    identity,
    signing,
    spk,
    legacy,
    published: b64(new Uint8Array([...identity.publicKey, ...signing.publicKey])),
    signature: b64(nacl.sign.detached(spk.publicKey, signing.secretKey)),
  };
}
let phones: Record<string, ReturnType<typeof phone>> = {};
/** What the server has as each person's identity key. */
let published: Record<string, string> = {};
let bundleSignature: Record<string, string> = {};
let senderKeys: { user_id: string; epoch: number; ciphertext: string }[] = [];
let uploads: { identity_key: string }[] = [];

mock.module('expo-secure-store', () => ({
  getItemAsync: async (k: string) => keychain.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void keychain.set(k, v),
  deleteItemAsync: async (k: string) => void keychain.delete(k),
}));
mock.module('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(randomBytes(n)) }));
mock.module('@/data/auth-store', () => ({
  getCurrentUser: () => ({ id: current }),
  bootstrapAuth: async () => ({ id: current }),
}));
// As the real one, every read and write takes a moment.
const moment = () => new Promise((r) => setTimeout(r, 0));
mock.module('@/data/db/secrets', () => ({
  getSecret: async (k: string) => {
    await moment();
    return secrets.get(k) ?? null;
  },
  setSecret: async (k: string, v: string) => {
    await moment();
    secrets.set(k, v);
  },
  deleteSecret: async (k: string) => void secrets.delete(k),
}));
mock.module('@/data/db', () => ({ getDB: async () => { throw new Error('no_db'); } }));
mock.module('@/data/bot-store', () => ({ excludedFromGroupKey: async () => new Set() }));
mock.module('@/data/push-keys', () => ({ mirrorDirectSession: () => {}, mirrorGroupKey: () => {}, clearPushKeys: () => {} }));
mock.module('@/data/api/client', () => ({ ApiError: class extends Error {} }));
mock.module('@/data/api/keys', () => ({
  MOST_IDENTITIES: 500,
  identitiesOf: async () => ({ identities: [] }),
  bundleForUsername: async (username: string) => {
    const id = idOf(username);
    return {
      identity_key: published[id],
      signed_pre_key: { key_id: 1, public_key: b64(phones[id].spk.publicKey), signature: bundleSignature[id] },
      one_time_pre_key: null,
    };
  },
  identityForUsername: async (username: string) => ({ identity_key: published[idOf(username)] }),
  myKeyCount: async () => ({ one_time_remaining: 40 }),
  uploadKeys: async (body: { identity_key: string }) => {
    uploads.push(body);
    return { one_time_remaining: 40 };
  },
}));
mock.module('@/data/api/groups', () => ({
  fetchSenderKeys: async () => ({ epoch: 1, keys: senderKeys.filter((k) => k.user_id !== current) }),
  getGroup: async () => ({ members: [] }),
  publishSenderKeys: async (_chat: string, epoch: number, entries: { ciphertext: string }[]) => {
    senderKeys.push(...entries.map((e) => ({ user_id: current, epoch, ciphertext: e.ciphertext })));
  },
  requestSenderKeys: async () => {},
}));

const session = await import('@/data/crypto/session');
const group = await import('@/data/crypto/group-session');
const device = await import('@/data/crypto/device-keys');
const replay = await import('@/data/crypto/replay');

const keysAt = (id: string) => `e2ee.device_keys.v1.${id}`;
const sessionAt = (self: string, peer: string) => [...keychain.keys()].find((k) => k.endsWith(`${self}.${peer}`))!;

function install(id: string, p = phone()) {
  phones[id] = p;
  published[id] = p.published;
  bundleSignature[id] = p.signature;
  secrets.set(
    keysAt(id),
    JSON.stringify({
      identityPublic: p.legacy,
      identitySecret: b64(p.identity.secretKey),
      signingPublic: b64(p.signing.publicKey),
      signingSecret: b64(p.signing.secretKey),
      signedPreKeyId: 1,
      signedPreKeyPublic: b64(p.spk.publicKey),
      signedPreKeySecret: b64(p.spk.secretKey),
      signedPreKeySignature: p.signature,
      oneTimeSecrets: {},
      nextOtkId: 1,
    }),
  );
}

/** Pick up someone's phone. */
function as(id: string) {
  current = id;
  session.clearSessionCache();
}
const says = (to: string, text: string) => session.encryptForPeerOrFail(to, text, { peerUsername: nameOf(to) });
const opens = (chat: string) => session.ensurePeerIdentityCurrent(chat, nameOf(chat));

beforeEach(async () => {
  await device.clearDeviceKeys();
  replay.clearLiveEnvelopes();
  keychain.clear();
  secrets.clear();
  senderKeys = [];
  uploads = [];
  phones = {};
  published = {};
  bundleSignature = {};
  install(ana);
  install(bia);
  as(ana);
});

describe('o aviso de mudança de identidade', () => {
  test('não aparece só porque a outra pessoa atualizou a app', async () => {
    await says(bia, 'olá');
    // The session as the version before this one stored it.
    const at = sessionAt(ana, bia);
    const old = { ...JSON.parse(keychain.get(at)!), peerIdentityPublic: phones[bia].legacy };
    keychain.set(at, JSON.stringify(old));
    session.clearSessionCache();

    expect(await opens(bia)).toBe(false);
    expect((await session.loadSession(bia))?.rootKey).toBe(old.rootKey);
    // From here on the signing half is known too, and a change of it is told.
    published[bia] = b64(new Uint8Array([...phones[bia].identity.publicKey, ...nacl.sign.keyPair().publicKey]));
    expect(await opens(bia)).toBe(true);
  });

  test('não aparece a quem recebeu a primeira mensagem, e a conversa continua a abrir', async () => {
    const first = await says(bia, 'olá');
    as(bia);
    expect(await session.decryptFromPeer(ana, first)).toBe('olá');
    const reply = await says(ana, 'oi');
    expect(await opens(ana)).toBe(false);

    as(ana);
    expect(await session.decryptFromPeer(bia, reply)).toBe('oi');
    // Ana knows Bia has the session by now, so this carries no handshake.
    const next = await says(bia, 'tudo bem?');
    as(bia);
    expect(await session.decryptFromPeer(ana, next)).toBe('tudo bem?');
  });

  test('não aparece nas mensagens guardadas', async () => {
    await says(ana, 'nota');
    expect(await opens(ana)).toBe(false);
  });

  test('aparece uma vez quando a outra pessoa reinstalou e escreveu primeiro', async () => {
    await says(bia, 'olá');
    install(bia);
    keychain.delete(sessionAt(bia, ana));
    as(bia);
    const fromNewPhone = await says(ana, 'telemóvel novo');

    as(ana);
    expect(await session.decryptFromPeer(bia, fromNewPhone)).toBe('telemóvel novo');
    expect(await opens(bia)).toBe(true);
    expect(await opens(bia)).toBe(false);
    expect(await session.loadSession(bia)).not.toBeNull();
  });
});

describe('uma chave de grupo', () => {
  const members = [{ user_id: ana, username: 'ana' }, { user_id: bia, username: 'bia' }];

  test('abre mesmo depois de muitas mensagens diretas da mesma pessoa', async () => {
    const inGroup = await group.encryptForGroup(GROUP, 'olá grupo', members, 1);
    const direct: string[] = [];
    for (let i = 0; i < 80; i += 1) direct.push(await says(bia, `m${i}`));

    as(bia);
    for (const [i, m] of direct.entries()) expect(await session.decryptFromPeer(ana, m)).toBe(`m${i}`);
    await group.syncGroupKeys(GROUP);
    expect(await group.decryptFromGroup(GROUP, inGroup)).toBe('olá grupo');
  });

  test('nunca usa o mesmo contador duas vezes, mesmo a ler a própria mensagem ao enviar', async () => {
    const counter = (envelope: string) =>
      JSON.parse(Buffer.from(envelope.slice('soc1g.'.length).split('.')[0], 'base64url').toString()).n as number;
    let last = await group.encryptForGroup(GROUP, 'm0', members, 1);
    const used = [counter(last)];
    for (let i = 1; i < 12; i += 1) {
      // The chat list opens our last message while the next is on its way,
      // each time a little later into it.
      const listed = last;
      const [next] = await Promise.all([
        group.encryptForGroup(GROUP, `m${i}`, members, 1),
        (async () => {
          for (let k = 0; k < i; k += 1) await moment();
          await group.decryptFromGroup(GROUP, listed, { history: true });
        })(),
      ]);
      last = next;
      used.push(counter(last));
    }
    expect(new Set(used).size).toBe(used.length);
  });
});

test('uma sessão continua a caber no porta-chaves', async () => {
  for (let i = 0; i < 70; i += 1) {
    as(ana);
    const m = await says(bia, `a${i}`);
    as(bia);
    await session.decryptFromPeer(ana, m);
    const r = await says(ana, `b${i}`);
    as(ana);
    await session.decryptFromPeer(bia, r);
  }
  expect(keychain.get(sessionAt(ana, bia))!.length).toBeLessThan(2048);
});

test('um telemóvel de antes ganha uma só chave de assinatura, a que publica', async () => {
  const carla = '00000000-0000-4000-8000-00000000000c';
  const { legacy, identity, spk } = phone();
  secrets.set(
    keysAt(carla),
    JSON.stringify({
      identityPublic: legacy,
      identitySecret: b64(identity.secretKey),
      signedPreKeyId: 1,
      signedPreKeyPublic: b64(spk.publicKey),
      signedPreKeySecret: b64(spk.secretKey),
      signedPreKeySignature: 'mac',
      oneTimeSecrets: {},
      nextOtkId: 1,
      uploadedAt: new Date().toISOString(),
    }),
  );
  current = carla;
  // The first screen: rows being opened while the keys are published.
  const seen = await Promise.all([
    device.loadDeviceKeys(),
    device.ensureKeysPublished(),
    device.loadDeviceKeys(),
    device.getPublishedIdentity().then(() => device.loadDeviceKeys()),
  ]);
  const stored = JSON.parse(secrets.get(keysAt(carla))!) as { signingPublic: string };
  expect(new Set(seen.map((m) => m?.signingPublic))).toEqual(new Set([stored.signingPublic]));
  expect(uploads.map((u) => u.identity_key)).toEqual([await device.getPublishedIdentity()]);
});

test('quem ainda tem a app antiga é dito como tal, e nada é enviado', async () => {
  published[bia] = phones[bia].legacy;
  bundleSignature[bia] = 'bWFj';
  await expect(says(bia, 'olá')).rejects.toMatchObject({ reason: 'peer_outdated' });
  expect(await session.loadSession(bia)).toBeNull();
});

test('o mesmo envelope só é repetição quando chega como outra mensagem', () => {
  expect(replay.acceptLiveEnvelope('soc1.x.y', 7)).toBe(true);
  expect(replay.acceptLiveEnvelope('soc1.x.y', 7)).toBe(true);
  expect(replay.acceptLiveEnvelope('soc1.x.y', 8)).toBe(false);
});

test('o número de segurança é igual nos dois telemóveis', () => {
  const a = phones[ana];
  const b = phones[bia];
  // Whoever started the session holds the other's whole identity; the other holds the half an envelope names.
  expect(device.safetyNumber(a.legacy, b.published)).toBe(device.safetyNumber(b.legacy, a.legacy));
  expect(device.safetyNumber(a.legacy, b.legacy)).not.toBe(device.safetyNumber(a.legacy, phone().legacy));
});
