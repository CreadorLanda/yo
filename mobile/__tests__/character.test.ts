import { beforeEach, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { anyLook, isLook, lookFor, readLook, withChoice, writeLook } from '../data/character/look';
import { readCard } from '../data/web-games/who';

const disk = new Map<string, string>();
mock.module('../data/web-games/keep', () => ({ readKept: (n: string) => disk.get(n) ?? null, keep: (n: string, t: string) => void disk.set(n, t), wipeKept: () => disk.clear() }));
let who: string | null = 'ana';
mock.module('../data/auth-store', () => ({ getCurrentUser: () => (who ? { id: who } : null) }));
/** The account, and whether there is a network to it. */
let account: string | undefined;
let online = true;
let slow: Promise<void> | null = null;
const sent: string[] = [];
class ApiError extends Error {
  constructor(public status: number, public code: string, message?: string, public data?: Record<string, unknown>) {
    super(message ?? code);
  }
}
mock.module('../data/api/client', () => ({ ApiError }));
let front: ((state: string) => void)[] = [];
mock.module('react-native', () => ({ AppState: { addEventListener: (_: string, l: (state: string) => void) => (front.push(l), { remove() {} }) } }));
/** As the server does: a turn that is taken is refused, with the one that stays. */
let turn = 0;
let asks = 0;
let loses = false;
/** Another phone of theirs. */
const elsewhere = (look: string) => void ([account, turn] = [look, turn + 1]);
mock.module('../data/api/users', () => ({
  me: async () => { if (!online) throw new Error('offline'); asks++; return { id: 'ana', look: account, look_turn: turn }; },
  patchMe: async ({ look, look_turn }: { look: string; look_turn: number }) => {
    await slow;
    if (!online) throw new Error('offline');
    sent.push(look);
    if (look_turn <= turn) throw new ApiError(409, 'older', undefined, { look: account, look_turn: turn });
    [account, turn] = [look, look_turn];
    if (loses) throw new Error('the answer was lost');
    return { id: 'ana', look, look_turn };
  },
}));

// Each store that a test opens listens to it: whoever closed the app does not.
let hears: (() => void)[] = [];
mock.module('../data/connection', () => ({ connection: { get online() { return online; }, subscribe: (l: () => void) => void hears.push(l) } }));
const network = (yes: boolean) => { online = yes; hears.forEach((l) => l()); };

type Store = typeof import('../data/character/store');
let store: Store;
let times = 0;
const opensAgain = async () => void (store = (await import(`../data/character/store?${++times}`)) as Store);
const settled = () => new Promise((r) => setTimeout(r, 5));
const A = '1.s2h7k1f3t8b0o4w4n10.D9553F.F1E7D2';
const B = '1.s1h3k0f1t2b2o1w0n7.0587AC.F6D56B';
const FACE = 'data:image/webp;base64,AAAA';

beforeEach(async () => {
  disk.clear();
  [who, account, online, slow] = ['ana', undefined, true, null];
  [turn, asks, loses] = [0, 0, false];
  front = [];
  sent.length = 0;
  hears = [];
  await opensAgain();
});

test('the look that the app reads is the one of the kit, letter by letter', () => {
  const kit = readFileSync(path.join(import.meta.dir, '../../sdk/world/src/look.ts'), 'utf8').replace(/^import type.*\n/, '');
  const app = readFileSync(path.join(import.meta.dir, '../data/character/look.ts'), 'utf8').replace(/^\/\/.*\ntype Both.*\n/, '');
  expect(app).toBe(kit);
});

test('a look is a version, choices and two colours, and nothing else gets by', () => {
  expect(isLook(A)).toBe(true);
  expect(writeLook(readLook(A))).toBe(A);
  for (const v of ['', '2' + A.slice(1), A + '\n', A.toLowerCase(), A + '.x', '1.<b>.D9553F.F1E7D2', `1.${'s222'.repeat(17)}.D9553F.F1E7D2`, null, 7, {}]) expect(isLook(v)).toBe(false);
  for (const id of ['ana', 'beto', 'x'.repeat(80), '']) expect(isLook(writeLook(lookFor(id)))).toBe(true);
});

test('what a newer app wrote is drawn without what is not known, and written back as it came', () => {
  // A hair, a hat and two letters that are not here yet.
  const newer = '1.s2h222k1f3t8b0o4w99n10x4y1.D9553F.F1E7D2';
  const it = readLook(newer);
  expect([it.hair, it.wear, it.top]).toEqual([1, 0, 8]);
  expect(writeLook(it)).toBe(newer);
  expect(isLook(writeLook(it))).toBe(true);
  // Something else is chosen: only that is another one.
  expect(writeLook(withChoice(it, { top: 2 }))).toBe(newer.replace('t8', 't2'));
  expect(writeLook(withChoice(it, { hair: 1 }))).toBe(newer.replace('h222', 'h1'));
  expect(writeLook({ ...it, hair: 5 })).toBe(newer.replace('h222', 'h5'));
  // One at random over them: what is not known here stays.
  const { newer: kept } = withChoice(it, anyLook(() => 0.5));
  expect(Object.keys(kept ?? {}).sort()).toEqual(['x', 'y']);
  // However much somebody writes, it is a look.
  const most = `1.${[...'abcdegijlmpqruvx'].map((l) => `${l}999`).join('')}.D9553F.F1E7D2`;
  expect(isLook(most)).toBe(true);
  expect(isLook(writeLook(readLook(most)))).toBe(true);
});

test('who made none is the one that comes out of their id, always the same', async () => {
  const first = store.myLook();
  expect(isLook(first)).toBe(true);
  await opensAgain();
  expect(store.myLook()).toBe(first);
  who = 'beto';
  expect(store.myLook()).not.toBe(first);
  expect(store.hasMet()).toBe(false);
});

test('what is made goes to the account, and is there with no network', async () => {
  store.setMyLook(A, FACE);
  await settled();
  expect(sent).toEqual([A]);
  expect(store.myFace()).toBe(FACE);
  online = false;
  await opensAgain();
  expect([store.myLook(), store.myFace(), store.hasMet()]).toEqual([A, FACE, true]);
});

test('made without a network it goes by itself when there is one again', async () => {
  network(false);
  store.setMyLook(A);
  await settled();
  expect(sent).toEqual([]);
  network(true);
  await settled();
  network(true);
  await settled();
  expect(sent).toEqual([A]);
});

test('made without a network it waits, and nothing older takes its place', async () => {
  account = B;
  online = false;
  store.setMyLook(A);
  await settled();
  await opensAgain();
  expect(store.myLook()).toBe(A);
  online = true;
  await store.freshenLook();
  expect([account, store.myLook()]).toEqual([A, A]);
  await store.freshenLook();
  expect(sent).toEqual([A]);
});

test('changed while it was on its way, the last one is the one that stays', async () => {
  let go!: () => void;
  slow = new Promise((r) => (go = r));
  store.setMyLook(A);
  store.setMyLook(B);
  go();
  await settled();
  expect(account).toBe(B);
  expect(store.myLook()).toBe(B);
});

test('another phone made one: it comes here, and the picture of the old one goes', async () => {
  store.setMyLook(A, FACE);
  await settled();
  elsewhere(B);
  await opensAgain();
  await store.freshenLook();
  expect([store.myLook(), store.myFace()]).toEqual([B, undefined]);
  // What is none is not taken from anybody.
  account = 'nonsense';
  await opensAgain();
  await store.freshenLook();
  expect(isLook(store.myLook())).toBe(true);
});

test('signing out, or in as somebody else, leaves nothing', async () => {
  store.setMyLook(A, FACE);
  await settled();
  who = 'beto';
  expect(store.myLook()).not.toBe(A);
  expect(store.myFace()).toBeUndefined();
  disk.clear();
  store.resetCharacter();
  who = 'ana';
  expect(store.myLook()).not.toBe(A);
});

test('only a small picture of this very look is kept', () => {
  store.setMyLook(A, 'https://x/y.webp');
  expect(store.myFace()).toBeUndefined();
  store.setMyFace(B, FACE);
  expect(store.myFace()).toBeUndefined();
  store.setMyFace(A, `data:image/webp;base64,${'A'.repeat(50_000)}`);
  expect(store.myFace()).toBeUndefined();
  store.setMyFace(A, FACE);
  expect(store.myFace()).toBe(FACE);
});

test('what another phone says of its person: a look, or nothing', () => {
  expect(readCard(JSON.stringify({ name: 'Ana', picture: true, look: A }))).toEqual({ name: 'Ana', picture: true, look: A });
  for (const look of ['<img>', 'x'.repeat(5000), { s: 1 }, null]) expect(readCard(JSON.stringify({ name: 'Ana', look }))).toEqual({ name: 'Ana', picture: false });
});

test('two phones: what was made without a network before another one made theirs does not come back', async () => {
  network(false);
  store.setMyLook(A, FACE);
  await settled();
  elsewhere(B);
  network(true);
  await settled();
  expect([store.myLook(), account, turn]).toEqual([B, B, 1]);
  // And from there this phone goes on.
  store.setMyLook(A);
  await settled();
  expect([account, turn]).toEqual([A, 2]);
  await opensAgain();
  network(true);
  await settled();
  expect(sent).toEqual([A, A]);
});

test('the answer was lost: it is there, and stays', async () => {
  loses = true;
  store.setMyLook(A, FACE);
  await settled();
  loses = false;
  network(true);
  await settled();
  expect([store.myLook(), store.myFace(), account, turn]).toEqual([A, FACE, A, 1]);
});

test('made anew while a refused one was on its way, the last one is theirs', async () => {
  elsewhere(B);
  let go = () => {};
  slow = new Promise((r) => (go = r));
  store.setMyLook(A);
  const last = A.replace('t8', 't2');
  store.setMyLook(last);
  go();
  await settled();
  expect([store.myLook(), account, turn]).toEqual([last, last, 2]);
});

test('the app comes to the front, and has what another phone made', async () => {
  await store.freshenLook();
  elsewhere(B);
  await store.freshenLook();
  expect(store.myLook()).not.toBe(B);
  const real = Date.now;
  Date.now = () => real() + 31_000;
  front.forEach((l) => l('background'));
  front.forEach((l) => l('active'));
  await settled();
  Date.now = real;
  expect([store.myLook(), asks]).toEqual([B, 2]);
});
