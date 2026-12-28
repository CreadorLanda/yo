import { beforeEach, expect, mock, test } from 'bun:test';
import { randomBytes } from 'node:crypto';
import nacl from 'tweetnacl';

/**
 * Somebody comes back with other keys, on a new phone or with the app installed
 * again, and has to read and be read at once (#812). Three phones and the real
 * cryptography, with only the network and the two stores replaced.
 */
const ana = '00000000-0000-4000-8000-00000000000a';
const bia = '00000000-0000-4000-8000-00000000000b';
const caio = '00000000-0000-4000-8000-00000000000c';
const GROUP = 'grupo';
let current = ana;

const keychain = new Map<string, string>();
const secrets = new Map<string, string>();
const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString('base64url');
const NAMES: Record<string, string> = { [ana]: 'ana', [bia]: 'bia', [caio]: 'caio' };
const nameOf = (id: string) => NAMES[id];
const idOf = (username: string) => Object.keys(NAMES).find((id) => NAMES[id] === username)!;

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
let senderKeys: { user_id: string; to: string; epoch: number; ciphertext: string }[] = [];
let epoch = 1;
/** A server from before knows nothing of many identities at once. */
let old = false;
let offline = false;
/** A name that is somebody else's now. */
let taken: Record<string, string> = {};
let asked = { one: 0, many: 0 };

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
class ApiError extends Error {
  constructor(readonly status: number, readonly code: string) {
    super(code);
  }
}
mock.module('@/data/api/client', () => ({ ApiError }));
mock.module('@/data/api/keys', () => ({
  MOST_IDENTITIES: 500,
  bundleForUsername: async (username: string) => {
    const id = taken[username] ?? idOf(username);
    return {
      user_id: id,
      identity_key: published[id],
      signed_pre_key: { key_id: 1, public_key: b64(phones[id].spk.publicKey), signature: bundleSignature[id] },
      one_time_pre_key: null,
    };
  },
  identityForUsername: async (username: string) => {
    asked.one += 1;
    if (offline) throw new TypeError('Network request failed');
    const id = taken[username] ?? idOf(username);
    return { user_id: id, identity_key: published[id] };
  },
  identitiesOf: async (ids: string[]) => {
    asked.many += 1;
    if (offline) throw new TypeError('Network request failed');
    if (old) throw new ApiError(404, 'not_found');
    return { identities: ids.map((id) => ({ user_id: id, identity_key: published[id] })) };
  },
  myKeyCount: async () => ({ one_time_remaining: 40 }),
  uploadKeys: async () => ({ one_time_remaining: 40 }),
}));
const members = [ana, bia, caio].map((id) => ({ user_id: id, username: nameOf(id) }));
mock.module('@/data/api/groups', () => ({
  fetchSenderKeys: async () => ({ epoch, keys: senderKeys.filter((k) => k.to === current) }),
  getGroup: async () => ({ members }),
  publishSenderKeys: async (_chat: string, at: number, entries: { user_id: string; ciphertext: string }[]) => {
    if (at !== epoch) throw new ApiError(409, 'stale_key_epoch');
    for (const e of entries) {
      senderKeys = senderKeys.filter((k) => !(k.user_id === current && k.to === e.user_id && k.epoch === at));
      senderKeys.push({ user_id: current, to: e.user_id, epoch: at, ciphertext: e.ciphertext });
    }
  },
  requestSenderKeys: async () => {},
}));

const session = await import('@/data/crypto/session');
const group = await import('@/data/crypto/group-session');
const device = await import('@/data/crypto/device-keys');
const replay = await import('@/data/crypto/replay');

const keysAt = (id: string) => `e2ee.device_keys.v1.${id}`;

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
async function as(id: string) {
  current = id;
  session.clearSessionCache();
  group.clearGroupKeyCache();
  await device.loadDeviceKeys();
}
const says = async (from: string, to: string, text: string) => (await as(from), session.encryptForPeerOrFail(to, text, { peerUsername: nameOf(to) }));
const hears = async (who: string, from: string, box: string) => (await as(who), session.decryptFromPeer(from, box, { history: true }));

const writes = async (from: string, text: string) => (await as(from), group.encryptForGroup(GROUP, text, members, await group.groupEpoch(GROUP)));
/** As the app does: what does not open is tried again after asking the server for keys. */
async function reads(who: string, box: string): Promise<string | null> {
  await as(who);
  const at = await group.decryptFromGroup(GROUP, box, { history: true });
  if (at != null) return at;
  await group.syncGroupKeys(GROUP);
  return group.decryptFromGroup(GROUP, box, { history: true });
}

/** Another phone: nothing of what was on the old one, and other keys. `tells`: this server puts the groups in a new epoch. */
function newPhone(id: string, tells = true) {
  for (const store of [keychain, secrets]) for (const k of [...store.keys()]) if (k.includes(`v1.${id}`)) store.delete(k);
  install(id);
  if (tells) epoch += 1;
}

beforeEach(async () => {
  await device.clearDeviceKeys();
  replay.clearLiveEnvelopes();
  keychain.clear();
  secrets.clear();
  senderKeys = [];
  phones = {};
  published = {};
  bundleSignature = {};
  epoch = 1;
  old = offline = false;
  taken = {};
  for (const id of [ana, bia, caio]) install(id);
  // They know each other: every session was answered.
  for (const [a, b] of [[ana, bia], [ana, caio], [bia, caio]]) {
    await hears(b, a, await says(a, b, 'olá'));
    await hears(a, b, await says(b, a, 'olá'));
  }
  for (const from of [ana, bia, caio]) {
    const box = await writes(from, `${nameOf(from)} 0`);
    for (const who of [ana, bia, caio]) expect(await reads(who, box)).toBe(`${nameOf(from)} 0`);
  }
  asked = { one: 0, many: 0 };
});

test('on a new phone, somebody is read by the whole group and reads it, whoever writes first', async () => {
  for (const first of [bia, ana]) {
    newPhone(bia);
    for (const from of [first, ...[ana, bia, caio].filter((i) => i !== first)]) {
      const box = await writes(from, 'aqui');
      for (const who of [ana, bia, caio]) expect(`${nameOf(who)}: ${await reads(who, box)}`).toBe(`${nameOf(who)}: aqui`);
    }
  }
});

test('a group is asked about in one request', async () => {
  newPhone(bia);
  await writes(ana, 'aqui');
  expect(asked).toEqual({ one: 0, many: 1 });
});

test('what was written before the new phone is still open for the others', async () => {
  const before = await writes(bia, 'antes');
  expect(await reads(ana, before)).toBe('antes');
  newPhone(bia);
  await reads(ana, await writes(bia, 'depois'));
  expect(await reads(ana, before)).toBe('antes');
});

test('with a server from before, the group is as it was, and answering a request opens it', async () => {
  old = true;
  newPhone(bia, false);
  const box = await writes(bia, 'aqui');
  // The same epoch, and another key of the same person: it is taken, beside the old one.
  expect(await reads(ana, box)).toBe('aqui');
  expect(await reads(caio, box)).toBe('aqui');
  // Ana has a session with the new phone now, because its key came in one.
  const answer = await writes(ana, 'e aqui');
  expect(await reads(bia, answer)).toBeNull();
  await as(ana);
  await group.answerKeyRequest(GROUP, bia);
  expect(await reads(bia, answer)).toBe('e aqui');
});

test('somebody who only reads asks, and is answered for the phone they have', async () => {
  newPhone(bia, false);
  const box = await writes(ana, 'aqui');
  expect(await reads(bia, box)).toBeNull();
  await as(ana);
  await group.answerKeyRequest(GROUP, bia);
  expect(await reads(bia, box)).toBe('aqui');
});

test('two keys of one person in one epoch both open, and neither is a replay of the other', async () => {
  const one = await writes(bia, 'do primeiro');
  await reads(ana, one);
  newPhone(bia, false);
  const two = await writes(bia, 'do segundo');
  await as(ana);
  await group.syncGroupKeys(GROUP);
  // Live, where the same counter under one key would be refused.
  expect(await group.decryptFromGroup(GROUP, two)).toBe('do segundo');
  expect(await group.decryptFromGroup(GROUP, two)).toBeNull();
  expect(await group.decryptFromGroup(GROUP, one, { history: true })).toBe('do primeiro');
});

test('the epoch went on while nobody listened: the message goes in the new one', async () => {
  epoch = 2;
  await as(ana);
  expect(await group.groupEpoch(GROUP)).toBe(2);
  epoch = 3;
  const box = await group.encryptForGroup(GROUP, 'aqui', members, 2);
  expect(await reads(bia, box)).toBe('aqui');
  expect(JSON.parse(Buffer.from(box.split('.')[1], 'base64url').toString()).e).toBe(3);
});

test('one to one, without opening the chat', async () => {
  newPhone(bia);
  const box = await says(ana, bia, 'da notificação');
  expect(await hears(bia, ana, box)).toBe('da notificação');
  expect(await hears(ana, bia, await says(bia, ana, 'li'))).toBe('li');
  // The chat still says that the keys changed, the next time it is opened, and once.
  await as(ana);
  expect(await session.ensurePeerIdentityCurrent(bia, 'bia')).toBe(true);
  expect(await session.ensurePeerIdentityCurrent(bia, 'bia')).toBe(false);
});

test('what they said before the new phone still opens', async () => {
  const before = await says(bia, ana, 'antes');
  await hears(ana, bia, before);
  newPhone(bia);
  await says(ana, bia, 'olá outra vez');
  expect(await hears(ana, bia, before)).toBe('antes');
});

test('somebody is asked about once in a while, and at once when the server says so', async () => {
  await as(ana);
  const send = () => session.encryptForPeerOrFail(bia, 'x', { peerUsername: 'bia' });
  for (let i = 0; i < 5; i++) await send();
  expect(asked.one).toBe(1);
  newPhone(bia);
  await as(ana);
  await send();
  expect(asked.one).toBe(2);
  group.onKeysChanged(bia);
  await send();
  expect(asked.one).toBe(3);
});

test('without a network the session stays, and the next one asks', async () => {
  await as(ana);
  offline = true;
  const box = await session.encryptForPeerOrFail(bia, 'sem rede', { peerUsername: 'bia' });
  offline = false;
  await session.encryptForPeerOrFail(bia, 'x', { peerUsername: 'bia' });
  expect(asked.one).toBe(2);
  expect(await hears(bia, ana, box)).toBe('sem rede');
});

// What a review of all this found.

const counterOf = (box: string) => JSON.parse(Buffer.from(box.split('.')[1], 'base64url').toString()).n as number;

test('a key request answered while writing uses no counter twice', async () => {
  await as(ana);
  const e = await group.groupEpoch(GROUP);
  const boxes: string[] = [];
  const answering = group.answerKeyRequest(GROUP, bia);
  for (let i = 0; i < 5; i++) boxes.push(await group.encryptForGroup(GROUP, 'm' + i, members, e));
  await answering;
  for (let i = 5; i < 8; i++) boxes.push(await group.encryptForGroup(GROUP, 'm' + i, members, e));
  const ns = boxes.map(counterOf);
  expect(new Set(ns).size).toBe(ns.length);
});

test('a key request does not take back that the keys changed', async () => {
  newPhone(bia);
  await writes(ana, 'aqui');
  await as(ana);
  expect((await session.loadSession(bia))?.identityChanged).toBe(true);
  await group.answerKeyRequest(GROUP, bia);
  expect(await session.ensurePeerIdentityCurrent(bia, 'bia')).toBe(true);
});

test('reading what the old phone said does not leave the new one without a session', async () => {
  const before = await says(bia, ana, 'antes');
  newPhone(bia);
  await writes(ana, 'aqui');           // follows, seals in the group
  await hears(ana, bia, before);       // an unread message of the old phone
  const box = await says(ana, bia, 'directa');
  expect(await hears(bia, ana, box)).toBe('directa');
});

test('nor in a group', async () => {
  const before = await says(bia, ana, 'antes');
  newPhone(bia);
  await says(ana, bia, 'da notificação');   // sent; bia has not opened that chat
  await hears(ana, bia, before);
  const box = await writes(ana, 'grupo');
  expect(await reads(bia, box)).toBe('grupo');
});

test('a first key that comes again opens nothing twice', async () => {
  const one = await writes(bia, 'do primeiro');
  await as(ana);
  expect(await group.decryptFromGroup(GROUP, one)).toBe('do primeiro');
  const env1 = senderKeys.find((k) => k.user_id === bia && k.to === ana)!;
  newPhone(bia, false);
  const two = await writes(bia, 'do segundo');
  await as(ana);
  await group.syncGroupKeys(GROUP);
  expect(await group.decryptFromGroup(GROUP, two)).toBe('do segundo');
  expect(await group.decryptFromGroup(GROUP, one)).toBeNull();
  senderKeys = senderKeys.filter((k) => !(k.user_id === bia && k.to === ana));
  senderKeys.push(env1);
  await group.syncGroupKeys(GROUP);
  expect(await group.decryptFromGroup(GROUP, one)).toBeNull();
});

test('nor is anything new refused for it', async () => {
  let last = '';
  for (let i = 0; i < 70; i++) last = await writes(bia, 'x' + i);
  await as(ana);
  expect(await group.decryptFromGroup(GROUP, last)).toBe('x69');
  const env1 = senderKeys.find((k) => k.user_id === bia && k.to === ana)!;
  newPhone(bia, false);
  const two = await writes(bia, 'do segundo');
  const three = await writes(bia, 'terceiro');
  await as(ana);
  await group.syncGroupKeys(GROUP);
  expect(await group.decryptFromGroup(GROUP, two)).toBe('do segundo');
  senderKeys = senderKeys.filter((k) => !(k.user_id === bia && k.to === ana));
  senderKeys.push(env1);
  await group.syncGroupKeys(GROUP);
  expect(await group.decryptFromGroup(GROUP, three)).toBe('terceiro');
});

test('the chat is opened while a message is being sealed', async () => {
  newPhone(bia);
  await as(ana);
  const [box] = await Promise.all([
    session.encryptForPeerOrFail(bia, 'um', { peerUsername: 'bia' }),
    session.ensurePeerIdentityCurrent(bia, 'bia'),
  ]);
  expect(await hears(bia, ana, box)).toBe('um');
  const answer = await says(bia, ana, 'resposta');
  expect(await hears(ana, bia, answer)).toBe('resposta');
});

test('what was missed is asked about again with the new epoch', async () => {
  await as(ana);
  await session.encryptForPeerOrFail(bia, 'x', { peerUsername: 'bia' });
  newPhone(bia);
  current = ana; group.invalidateGroupEpoch(GROUP); // socket was closed; learned by stale_group_epoch
  const box = await group.encryptForGroup(GROUP, 'aqui', members, await group.groupEpoch(GROUP));
  expect(await reads(bia, box)).toBe('aqui');
});

test('the chat is opened first, and what the old phone said still opens', async () => {
  const before = await says(bia, ana, 'antes');
  newPhone(bia);
  await as(ana);
  expect(await session.ensurePeerIdentityCurrent(bia, 'bia')).toBe(true);
  expect(await hears(ana, bia, before)).toBe('antes');
});

test('somebody else has their name now: nothing is sealed for the wrong person', async () => {
  taken = { bia: caio };
  const box = await says(ana, bia, 'só para a Bia');
  expect(await hears(bia, ana, box)).toBe('só para a Bia');
  await as(ana);
  await session.clearSession(bia);
  await expect(session.encryptForPeerOrFail(bia, 'x', { peerUsername: 'bia' })).rejects.toThrow('peer_unknown');
});

test('the server cannot give another identity in the bundle without a word', async () => {
  await as(ana);
  await session.clearSession(bia);
  await session.encryptForPeerOrFail(bia, 'x', { peerUsername: 'bia' });
  const real = published[bia];
  phones[bia] = phone();
  [published[bia], bundleSignature[bia]] = [phones[bia].published, phones[bia].signature];
  expect(await session.renewUnprovenSession(bia, async () => 'bia')).toBe(true);
  expect(real).not.toBe(published[bia]);
  expect(await session.ensurePeerIdentityCurrent(bia, 'bia')).toBe(true);
});
