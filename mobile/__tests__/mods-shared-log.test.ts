import { expect, test } from 'bun:test';

import { beginning, readShared, sharedLog, writeAsk, writeShared, writeStates, type LogDoors, type Opened, type Sealed } from '@/data/mods/shared-log';

const entry = (k: string) => ({ n: 'votes', a: 'vote', x: [k], k });
const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r));
};

function server(first = 1) {
  const rows: Sealed[] = [];
  return {
    rows,
    put(text: string, sender = 'yara') {
      const it = { seq: rows.length + 1, sender, body: `sealed:${text}`, at: 1000 + rows.length };
      rows.push(it);
      return it;
    },
    get first() {
      return first;
    },
    set first(v: number) {
      first = v;
    },
  };
}
function phone(s: ReturnType<typeof server>, more: Partial<LogDoors> = {}) {
  const told: Opened[] = [];
  const disk: Opened[] = [];
  const log = sharedLog(
    {
      after: async (seq) => ({ entries: s.rows.filter((r) => r.seq > seq && r.seq >= s.first).slice(0, 200), first: s.first }),
      add: async (body) => {
        const it = s.put(body.slice(7), 'me');
        return { seq: it.seq, at: it.at };
      },
      seal: async (text) => `sealed:${text}`,
      open: async (it) => (it.body.startsWith('sealed:') ? it.body.slice(7) : null),
      kept: async () => disk.slice(),
      keep: (list) => void disk.push(...list),
      ...more,
    },
    (list) => void told.push(...list),
  );
  return { log, told, disk };
}

test('each entry goes out once and in order, however it came', async () => {
  const s = server();
  for (let i = 0; i < 450; i++) s.put(writeShared('mod', entry(`e${i}`)));
  const { log, told } = phone(s);
  const a = log.sync();
  // The socket is faster than the answer, and says some of them twice.
  const late = [s.put(writeShared('mod', entry('late1'))), s.put(writeShared('mod', entry('late2')))];
  log.hear(late[1]);
  log.hear(late[0]);
  log.hear(late[0]);
  await a;
  await settle();
  expect(told.map((t) => t.seq)).toEqual(Array.from({ length: 452 }, (_, i) => i + 1));
  const next = s.put(writeShared('mod', entry('now')));
  log.hear(next);
  await settle();
  expect(told.at(-1)?.entry?.k).toBe('now');
  expect(told).toHaveLength(453);
});

test('one that was missed on the way is asked for', async () => {
  const s = server();
  s.put(writeShared('mod', entry('a')));
  const { log, told } = phone(s);
  await log.sync();
  s.put(writeShared('mod', entry('lost')));
  log.hear(s.put(writeShared('mod', entry('c'))));
  await settle();
  expect(told.map((t) => t.entry?.k)).toEqual(['a', 'lost', 'c']);
  expect(log.missing()).toBe(false);
});

test('what cannot be opened is passed over, and it is known that something is missing', async () => {
  const s = server();
  s.rows.push({ seq: 1, sender: 'yara', body: 'old key', at: 1 });
  s.put(writeShared('mod', entry('b')));
  s.put('{"m":"mod","n":"votes"}');
  const { log, told } = phone(s);
  await log.sync();
  expect(told.map((t) => t.seq)).toEqual([2]);
  expect(log.missing()).toBe(true);
});

test('the disk has it the next time, and only the new ones are fetched', async () => {
  const s = server();
  s.put(writeShared('mod', entry('a')));
  const one = phone(s);
  await one.log.sync();
  s.put(writeShared('mod', entry('b')));
  const asked: number[] = [];
  const two = phone(s, { kept: async () => one.disk, after: async (seq) => (asked.push(seq), { entries: s.rows.filter((r) => r.seq > seq), first: 1 }) });
  await two.log.sync();
  expect(asked[0]).toBe(1);
  expect(two.told.map((t) => t.entry?.k)).toEqual(['b']);
  expect(two.log.of('mod').map((t) => t.entry?.k)).toEqual(['a', 'b']);
});

test('no network: nothing is lost, and the next time goes on', async () => {
  const s = server();
  s.put(writeShared('mod', entry('a')));
  let down = true;
  const p = phone(s, { after: async (seq) => { if (down) throw new Error('offline'); return { entries: s.rows.filter((r) => r.seq > seq), first: 1 }; } });
  await expect(p.log.sync()).rejects.toThrow('offline');
  down = false;
  p.log.hear(s.put(writeShared('mod', entry('b'))));
  await settle();
  expect(p.told.map((t) => t.entry?.k)).toEqual(['a', 'b']);
});

test('a mod begins from the newest picture that it knows', () => {
  const at = (seq: number, more: Partial<Opened>): Opened => ({ seq, id: 'mod', by: 'yara', at: seq, ...more });
  const list = [at(1, { entry: entry('a') }), at(2, { entry: entry('b') }), at(3, { states: { upto: 2, states: { votes: 'two' } } }), at(4, { entry: entry('c') }), at(5, { asks: true })];
  expect(beginning(list, null, (u) => u.toUpperCase())).toEqual({ from: { upto: 2, states: { votes: 'two' } }, list: [{ ...entry('c'), seq: 4, at: 4, by: 'YARA' }] });
  expect(beginning(list, { upto: 4, states: { votes: 'mine' } }, String).from?.states).toEqual({ votes: 'mine' });
  expect(beginning(list.slice(0, 2), null, String)).toEqual({ list: [{ ...entry('a'), seq: 1, at: 1, by: 'yara' }, { ...entry('b'), seq: 2, at: 2, by: 'yara' }] });
});

test('what another phone wrote is read, or it is nothing', () => {
  const it = { seq: 9, sender: 's', at: 1 };
  expect(readShared(writeShared('m', entry('k')), it)?.entry).toEqual(entry('k'));
  expect(readShared(writeAsk('m'), it)?.asks).toBe(true);
  expect(readShared(writeStates('m', 8, { a: 1 }), it)?.states).toEqual({ upto: 8, states: { a: 1 } });
  // A picture of what has not happened yet.
  expect(readShared(writeStates('m', 9, { a: 1 }), it)).toBeNull();
  for (const bad of [null, '', '[]', '{}', '{"m":1}', '{"m":"m","n":"a","a":"b","x":{},"k":"k"}', `{"m":"${'x'.repeat(65)}","ask":true}`]) expect(readShared(bad, it)).toBeNull();
});
