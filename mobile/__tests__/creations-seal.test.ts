import { describe, expect, test } from 'bun:test';

import { hasExpired, isFolderOf, laterOffList, offReason, openOffList, openSeal, readKeys, treeHash, trusted, type OffList } from '../data/creations/seal';
import { base64, filesOf, hashOf, seal, sealBody, sign, signer } from './support/creations';

const FILES = { 'index.html': '<!doctype html>', 'art/a.png': 'a', 'zwo-game.json': '{}' };
const ours = signer(1);
const theirs = signer(2);
const keys = readKeys(base64(ours.publicKey));
const now = Date.parse('2026-12-26T00:00:00Z');
const open = (sealed: ReturnType<typeof seal>, more: Partial<Parameters<typeof openSeal>[1]> = {}) => openSeal(sealed, { id: 'ao.exemplo.corrida', channels: ['public'], keys, now, ...more });
const why = (r: ReturnType<typeof openSeal>) => (r.ok ? 'opened' : r.why);

test('a true seal opens, and says what was signed', () => {
  const r = open(seal(sealBody(FILES)));
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.seal).toMatchObject({ id: 'ao.exemplo.corrida', kind: 'game', release: '1.2.0', channel: 'public', creator: 'exemplo', age: 9, permissions: ['rooms'], expiresAt: null });
  expect([...r.seal.files.keys()].sort()).toEqual(['art/a.png', 'index.html', 'zwo-game.json']);
  expect(r.seal.files.get('art/a.png')).toEqual({ hash: hashOf('a'), size: 1 });
});

test('the tree hash is the one of the contract, worked out by hand', () => {
  // printf 'a/b.txt\0002\000<hash>\nindex.html\0001\000<hash>\n' | sha256sum, in the byte order of the paths.
  const file = (text: string) => ({ hash: hashOf(text), size: text.length });
  const lines = `B.txt\0${1}\0${hashOf('z')}\na-b.txt\0${2}\0${hashOf('hi')}\na/b.txt\0${2}\0${hashOf('ho')}\nindex.html\0${1}\0${hashOf('x')}\n`;
  expect(treeHash([['index.html', file('x')], ['a/b.txt', file('ho')], ['a-b.txt', file('hi')], ['B.txt', file('z')]])).toBe(hashOf(lines));
});

describe('what is forged does not open', () => {
  test('signed by somebody else, whatever name they give their key', () => {
    const forged = seal(sealBody(FILES), theirs);
    expect(why(open(forged))).toBe('key');
    expect(why(open({ ...forged, key: seal(sealBody(FILES)).key }))).toBe('signature');
  });
  test('one letter of the text changed, or the text of another seal', () => {
    const real = seal(sealBody(FILES));
    expect(why(open({ ...real, seal: real.seal.replace('"rooms"', '"network"') }))).toBe('signature');
    expect(why(open({ ...real, seal: `${real.seal} ` }))).toBe('signature');
    expect(why(open({ ...real, signature: seal(sealBody({ ...FILES, more: 'x' })).signature }))).toBe('signature');
    expect(why(open({ ...real, signature: 'AAAA' }))).toBe('signature');
  });
  test('something else that was signed by us, for another purpose', () => {
    const text = JSON.stringify(sealBody(FILES));
    const list = sign('zwo.revoked.v1', text);
    expect(why(open({ seal: text, signature: list.signature, key: list.key }))).toBe('signature');
  });
  test('a true seal of another creation, or of a version that is for testing', () => {
    expect(why(open(seal(sealBody(FILES, { id: 'ao.exemplo.outra' }))))).toBe('other');
    const beta = seal(sealBody(FILES, { channel: 'beta', expires_at: '2027-03-25T20:00:00Z' }));
    expect(why(open(beta))).toBe('other');
    expect(why(open(beta, { channels: ['beta'] }))).toBe('opened');
    expect(why(open(seal(sealBody(FILES, { channel: 'dev' })), { channels: ['public', 'beta'] }))).toBe('other');
  });
  test('a list of files that is not the one of the hash', () => {
    const body = sealBody(FILES);
    expect(why(open(seal({ ...body, files: { ...(body.files as object), 'extra.js': [hashOf('evil'), 4] } })))).toBe('tree');
    expect(why(open(seal({ ...body, files: { ...(body.files as object), 'index.html': [hashOf('evil'), 15] } })))).toBe('tree');
    expect(why(open(seal({ ...body, files: { ...(body.files as object), 'index.html': [hashOf(FILES['index.html']), 16] } })))).toBe('tree');
    expect(why(open(seal({ ...body, hash: 'f'.repeat(64) })))).toBe('tree');
  });
});

describe('a seal that is signed and makes no sense is not one', () => {
  const bent: [string, Record<string, unknown>][] = [
    ['another format', { format: 'zwo.revoked' }],
    ['a version this app does not know', { version: 2 }],
    ['a kind there is not', { kind: 'app' }],
    ['a channel there is not', { channel: 'private' }],
    ['no age', { age_rating: '18+' }],
    ['a release that is not three numbers', { release: '1.2' }],
    ['no build', { build: '*' }],
    ['an id with a way out', { id: '../../etc' }],
    ['a creator with a space', { creator: 'a b c' }],
    ['a date that is none', { sealed_at: 'yesterday' }],
    ['a date in no zone', { sealed_at: '2026-12-25 20:00:00' }],
    ['an end that is none', { expires_at: 'never' }],
    ['an end that is a number', { expires_at: 99999999999999 }],
    ['permissions that are not a list', { permissions: 'rooms' }],
    ['a negative size', { size: -1 }],
  ];
  for (const [what, more] of bent) test(what, () => expect(why(open(seal(sealBody(FILES, more))))).toBe('shape'));
  test('text that is not JSON, and JSON that is not a seal', () => {
    expect(why(open(seal('{')))).toBe('shape');
    expect(why(open(seal('[]')))).toBe('shape');
    expect(why(open(seal('null')))).toBe('shape');
  });
  test('paths that lead out, two that are one on an iPhone, and none at all', () => {
    const file = [hashOf('x'), 1];
    for (const path of ['../x', '/x', 'a//b', '.hidden', 'a/../b', 'a\\b', 'é.png', `${'a/'.repeat(9)}b`, 'a'.repeat(201)])
      expect(why(open(seal(sealBody({}, { files: { ...filesOf(FILES), [path]: file } }))))).toBe('shape');
    expect(why(open(seal(sealBody({}, { files: { ...filesOf(FILES), 'INDEX.html': file } }))))).toBe('shape');
    expect(why(open(seal(sealBody({}))))).toBe('shape');
    expect(why(open(seal(sealBody({}, { files: { 'a.js': [hashOf('x')] } }))))).toBe('shape');
    expect(why(open(seal(sealBody({}, { files: { 'a.js': [hashOf('x'), 1.5] } }))))).toBe('shape');
  });
  test('more files than a package may have', () => {
    const many = Object.fromEntries(Array.from({ length: 2001 }, (_, i) => [`f${i}`, 'x']));
    expect(why(open(seal(sealBody(many))))).toBe('shape');
  });
});

test('a file with the name of what every object has is a file like the others', () => {
  const body = JSON.stringify(sealBody(FILES)).replace('"files":{', `"files":{"__proto__":["${hashOf('p')}",1],"constructor":["${hashOf('c')}",1],`);
  const files = new Map([...Object.entries(filesOf(FILES)), ['__proto__', [hashOf('p'), 1]], ['constructor', [hashOf('c'), 1]]] as [string, [string, number]][]);
  const hash = treeHash([...files].map(([path, [h, size]]) => [path, { hash: h, size }]));
  const r = open(seal(body.replace(/"hash":"[a-f0-9]{64}"/, `"hash":"${hash}"`)));
  expect(why(r)).toBe('opened');
  if (r.ok) expect(r.seal.files.get('__proto__')).toEqual({ hash: hashOf('p'), size: 1 });
});

describe('a version for testing ends', () => {
  const beta = (expires_at: unknown) => seal(sealBody(FILES, { channel: 'beta', expires_at }));
  const at = (time: string) => why(open(beta('2027-03-25T20:00:00Z'), { channels: ['beta'], now: Date.parse(time) }));
  test('on its day, to the second', () => {
    expect(at('2027-03-25T19:59:59Z')).toBe('opened');
    expect(at('2027-03-25T20:00:00Z')).toBe('expired');
    expect(hasExpired({ expiresAt: 100 }, 100)).toBe(true);
    expect(hasExpired({ expiresAt: null }, 1e15)).toBe(false);
  });
  test('and cannot be one with no end, or with one far away', () => {
    expect(why(open(beta(null), { channels: ['beta'] }))).toBe('shape');
    expect(why(open(beta('2036-01-01T00:00:00Z'), { channels: ['beta'] }))).toBe('shape');
  });
});

describe('which keys are trusted', () => {
  const built = base64(ours.publicKey);
  test('the ones built into the app, and then nothing the server says', () => {
    const both = trusted({ built, told: [base64(theirs.publicKey)], development: true });
    expect(both.size).toBe(1);
    expect(why(open(seal(sealBody(FILES), theirs), { keys: both }))).toBe('key');
  });
  test('a build for the stores with none trusts nobody', () => {
    const none = trusted({ built: undefined, told: [built], development: false });
    expect(none.size).toBe(0);
    expect(why(open(seal(sealBody(FILES)), { keys: none }))).toBe('key');
  });
  test('only a development build takes them from the server', () => {
    expect(why(open(seal(sealBody(FILES)), { keys: trusted({ built: '', told: [built], development: true }) }))).toBe('opened');
  });
  test('several, in either alphabet, and what is no key is left out', () => {
    const url = base64(theirs.publicKey).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
    expect(readKeys(` ${built} ,${url},AAAA,not a key,`).size).toBe(2);
    expect(readKeys(null).size).toBe(0);
    expect(readKeys([1, null, built]).size).toBe(1);
  });
});

test('the page of a game is known by the hash in its address', () => {
  const hash = 'ab'.repeat(32);
  const s = { id: 'ao.exemplo.corrida', hash };
  expect(isFolderOf(`https://api.example/g/ao.exemplo.corrida/${hash}-r1/`, s)).toBe(true);
  expect(isFolderOf(`https://api.example/m/ao.exemplo.corrida/${hash}/`, s)).toBe(true);
  expect(isFolderOf(`https://api.example/g/ao.exemplo.corrida/${'cd'.repeat(32)}-r1/`, s)).toBe(false);
  expect(isFolderOf(`https://api.example/g/ao.exemplo.outra/${hash}-r1/`, s)).toBe(false);
  expect(isFolderOf(`https://api.example/g/ao.exemplo.corrida/${hash}-r1/index.html`, s)).toBe(false);
});

describe('the list of what is off', () => {
  const list = (body: unknown, by = ours, purpose = 'zwo.revoked.v1') => {
    const { text, signature, key } = sign(purpose, JSON.stringify(body), by);
    return { list: text, signature, key };
  };
  const body = (seq: number, items: unknown[] = []) => ({ seq, at: '2026-12-25T20:00:00Z', items });
  const build = '0b1f2c3d-0000-4000-8000-000000000001';

  test('says why one version, or all of them, is off', () => {
    const off = openOffList(list(body(3, [{ id: 'ao.exemplo.corrida', build, reason: 'Pedia o PIN.' }, { id: 'ao.mau.tudo', build: '*', reason: 'Conta fechada' }])), keys);
    expect(offReason(off, 'ao.exemplo.corrida', build)).toBe('Pedia o PIN.');
    expect(offReason(off, 'ao.exemplo.corrida', build.replace('1', '2'))).toBeNull();
    expect(offReason(off, 'ao.mau.tudo', 'whatever')).toBe('Conta fechada');
    expect(offReason(off, 'ao.outra.coisa', build)).toBeNull();
    expect(offReason(null, 'ao.mau.tudo', build)).toBeNull();
  });
  test('is not taken from anybody else, nor a seal for a list', () => {
    expect(openOffList(list(body(9), theirs), keys)).toBeNull();
    expect(openOffList(list(body(9), ours, 'zwo.seal.v1'), keys)).toBeNull();
    const real = list(body(3));
    expect(openOffList({ ...real, list: real.list.replace('3', '9') }, keys)).toBeNull();
  });
  test('with one line that cannot be read, it is not a list', () => {
    for (const bad of [null, { id: 'x' }, { id: '../x', build: '*' }, { id: 'ao.a.b', build: '' }, { id: 'ao.a.b' }])
      expect(openOffList(list(body(4, [bad])), keys)).toBeNull();
    for (const bad of [{ seq: -1 }, { seq: '4' }, { at: 'now' }, { items: {} }]) expect(openOffList(list({ ...body(4), ...bad }), keys)).toBeNull();
  });
  test('only goes forward: an older one, or another with the same number, changes nothing', () => {
    const was: OffList = { seq: 5, at: 1, items: [{ id: 'ao.mau.tudo', build: '*', reason: '' }] };
    expect(laterOffList(was, { seq: 4, at: 9, items: [] })).toBe(was);
    expect(laterOffList(was, { seq: 5, at: 9, items: [] })).toBe(was);
    expect(laterOffList(was, null)).toBe(was);
    const next = { seq: 6, at: 2, items: [] };
    expect(laterOffList(was, next)).toBe(next);
    expect(laterOffList(null, was)).toBe(was);
  });
});
