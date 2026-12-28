import { Database } from 'bun:sqlite';
import { beforeEach, expect, mock, test } from 'bun:test';

import { isWhole, joinRange, newestJoined, readBefore, readRange, type HeldRange } from '@/data/held-range';
import { aboveFloor, mergeThread, staleCachedIds } from '@/data/message-sync';

const db = new Database(':memory:');
db.run('CREATE TABLE sync_cursors (stream TEXT PRIMARY KEY, cursor TEXT, synced_at TEXT)');
db.run('CREATE TABLE messages (chat_id TEXT, server_id INTEGER)');
const sql = { execute: async (q: string, args: never[] = []) => ({ rows: db.query(q).all(...args) }) };
mock.module('@/data/outbox-files', () => ({ whereNow: (uri: string) => uri }));
mock.module('@/data/db/index', () => ({ getDB: async () => ({ ...sql, transaction: async (f: (tx: typeof sql) => Promise<void>) => f(sql) }), destroyDB: async () => {} }));
const store = await import('@/data/db/messages');

beforeEach(() => void db.run('DELETE FROM sync_cursors'));

const PAGE = 50;
const ids = (list: { id: number }[]) => list.map((m) => m.id);
const upTo = (n: number, from = 1) => Array.from({ length: n - from + 1 }, (_, i) => ({ id: from + i }));

/** A chat in the server, a phone, and what each of its ways to read does, as the screen and the sync do it. */
function world(total: number) {
  const server = upTo(total);
  const disk = new Map<number, { id: number }>();
  let held: HeldRange | null = null;
  let shown: { id: string }[] = [];
  let screen = { joinedOnce: false, done: false };
  const w = {
    server,
    disk,
    asked: 0,
    offline: false,
    /** The connection falls after this many more requests. */
    left: Infinity,
    ask(f: (m: { id: number }) => boolean, end: 'new' | 'old') {
      w.asked += 1;
      if (w.offline || w.left-- <= 0) throw new TypeError('Network request failed');
      const all = server.filter(f);
      return (end === 'new' ? all.slice(-PAGE) : all.slice(0, PAGE)).reverse();
    },
    held: () => held,
    forget: () => (held = null),
    shown: () => shown.map((m) => Number(m.id)),
    /** Somebody writes, and this phone does not hear it. */
    writes: (n: number) => server.push(...upTo(server.length + n, server.length + 1)),
    /** One's own message, or one that comes live: on disk at once. */
    lands: () => (w.writes(1), disk.set(server.length, { id: server.length })),
    async opens() {
      const near = [...disk.values()].sort((a, b) => a.id - b.id);
      screen = { joinedOnce: false, done: false };
      shown = near.slice(-PAGE).map((m) => ({ id: String(m.id) }));
      await w.catchesUp();
    },
    async catchesUp() {
      const cached = [...disk.values()].sort((a, b) => a.id - b.id).slice(-PAGE * 2);
      let got;
      try {
        got = await newestJoined({ newest: async () => w.ask(() => true, 'new'), after: async (id) => w.ask((m) => m.id > id, 'old') }, held, PAGE);
      } catch {
        return;
      }
      const { messages, read, joined } = got;
      const whole = joined && read ? joinRange(held, read).from : (read?.from ?? 0);
      const floor = screen.joinedOnce && joined ? 0 : whole;
      screen.joinedOnce = true;
      if (floor > 0) screen.done = false;
      const stale = staleCachedIds(cached as never, messages as never, PAGE);
      stale.forEach((id) => disk.delete(id));
      shown = aboveFloor(mergeThread(shown, [...messages].reverse().map((m) => ({ id: String(m.id) })), stale, PAGE), floor);
      messages.forEach((m) => disk.set(m.id, m));
      if (read) held = joinRange(held, read);
    },
    async scrollsUp() {
      if (screen.done || !shown.length) return false;
      const oldest = Math.min(...w.shown());
      const near = [...disk.values()].filter((m) => m.id < oldest).sort((a, b) => a.id - b.id).slice(-PAGE);
      let page: { id: number }[] | null = null;
      if (!isWhole(near, oldest, held, PAGE)) {
        try {
          page = w.ask((m) => m.id < oldest, 'new');
        } catch {
          if (!near.length) return false;
        }
      }
      if (page) {
        if (page.length < PAGE) screen.done = true;
        page.forEach((m) => disk.set(m.id, m));
        held = joinRange(held, readBefore(page, oldest, PAGE));
      }
      const older = page ? [...page].reverse() : near;
      shown = [...older.map((m) => ({ id: String(m.id) })), ...shown];
      return older.length > 0;
    },
    async readsAll() {
      while (await w.scrollsUp());
      return w.shown();
    },
  };
  return w;
}

test('our own message lands before what was missed is asked for, and nothing is missing', async () => {
  const w = world(100);
  await w.opens();
  w.writes(199);
  w.lands();
  await w.opens();
  expect(w.shown().filter((id) => id > 100)).toEqual(ids(upTo(300, 101)));
  expect(await w.readsAll()).toEqual(ids(upTo(300)));
});

test('a phone that has a hole from before finds it on scrolling up', async () => {
  const w = world(300);
  for (const m of [...upTo(100, 40), { id: 300 }]) w.disk.set(m.id, m);
  await w.opens();
  expect(w.shown()).toEqual(ids(upTo(300, 251)));
  expect(await w.readsAll()).toEqual(ids(upTo(300)));
});

test('more was missed than is walked through: the screen has no hole, and goes on from where it is', async () => {
  const w = world(100);
  await w.opens();
  w.writes(2000);
  await w.opens();
  expect(w.shown()).toEqual(ids(upTo(2100, 2051)));
  expect(await w.readsAll()).toEqual(ids(upTo(2100)));
});

test('the network goes in the middle of the walk', async () => {
  const w = world(100);
  await w.opens();
  w.writes(200);
  w.left = 2;
  await w.opens();
  expect(w.shown()).toEqual(ids(upTo(300, 251)));
  w.left = Infinity;
  expect(await w.readsAll()).toEqual(ids(upTo(300)));
});

test('what is known to be whole is read from disk, without asking', async () => {
  const w = world(400);
  await w.opens();
  await w.readsAll();
  await w.opens();
  w.asked = 0;
  for (let i = 0; i < 6; i++) await w.scrollsUp();
  expect(w.asked).toBe(0);
  expect(w.shown()).toEqual(ids(upTo(400, 51)));
});

test('without a network, what is on the phone is there', async () => {
  const w = world(200);
  await w.opens();
  await w.readsAll();
  w.offline = true;
  await w.opens();
  expect(await w.readsAll()).toEqual(ids(upTo(200)));
});

test('whatever happens before, a chat that is read to its beginning is whole', async () => {
  let seed = 7;
  const luck = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648), Math.floor((seed / 2147483648) * n));
  for (let round = 0; round < 400; round++) {
    const w = world(1 + luck(260));
    for (let step = 0; step < 14; step++) {
      w.offline = luck(5) === 0;
      w.left = luck(4) === 0 ? luck(4) : Infinity;
      await [() => w.writes(luck(180)), w.lands, w.opens, w.opens, w.catchesUp, w.scrollsUp, () => (luck(12) === 0 ? w.forget() : undefined)][luck(7)]();
      // What is said to be whole is.
      const r = w.held();
      if (r) for (const m of w.server) if (m.id >= r.from && m.id <= r.to && !w.disk.has(m.id)) throw new Error(`round ${round}, step ${step}: ${m.id} is missing from ${JSON.stringify(r)}`);
    }
    w.offline = false;
    w.left = Infinity;
    await w.opens();
    expect(await w.readsAll()).toEqual(ids(w.server));
  }
});

test('the range is kept in the database, joined to what was there, and goes with the chat', async () => {
  expect(await store.loadHeldRange('c')).toBeNull();
  await store.noteRead('c', { from: 50, to: 100 });
  await store.noteRead('c', { from: 100, to: 130 });
  await store.noteRead('outra', { from: 1, to: 2 });
  expect(await store.loadHeldRange('c')).toEqual({ from: 50, to: 130 });
  await store.noteRead('c', { from: 10, to: 20 });
  expect(await store.loadHeldRange('c')).toEqual({ from: 50, to: 130 });
  await store.noteRead('c', { from: 200, to: 250 });
  expect(await store.loadHeldRange('c')).toEqual({ from: 200, to: 250 });
  await store.clearCachedChat('c');
  expect(await store.loadHeldRange('c')).toBeNull();
  expect(await store.loadHeldRange('outra')).toEqual({ from: 1, to: 2 });
  for (const bad of [null, '', '{}', '{"from":5,"to":1}', '{"from":-1,"to":1}', '17']) expect(readRange(bad)).toBeNull();
});
