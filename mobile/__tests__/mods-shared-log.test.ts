import { expect, test } from 'bun:test';

import { beginning, readShared, sharedLog, told as toldTo, unanswered, writeAsk, writeShared, writeStates, type LogDoors, type Opened, type Sealed } from '@/data/mods/shared-log';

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
let clock = 2000;
function phone(s: ReturnType<typeof server>, more: Partial<LogDoors> = {}) {
  const told: Opened[] = [];
  const again: Opened[] = [];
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
      keep: (list) => {
        for (const it of list) {
          const at = disk.findIndex((d) => d.seq === it.seq);
          if (at < 0) disk.push(it);
          else disk[at] = it;
        }
      },
      later: () => {},
      ...more,
    },
    (list, anew) => void (anew ? again : told).push(...list),
    () => clock,
  );
  return { log, told, disk, again };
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
  expect(log.begins()).toBe(1);
});

test('what cannot be opened is passed over, and it is known that this phone came later', async () => {
  const s = server();
  s.rows.push({ seq: 1, sender: 'yara', body: 'old key', at: 1 });
  s.put(writeShared('mod', entry('b')));
  s.put('{"m":"mod","n":"votes"}');
  const { log, told } = phone(s);
  await log.sync();
  expect(told.map((t) => t.seq)).toEqual([2]);
  expect(log.begins()).toBe(2);
});

test('one that says nothing, at the beginning or in the middle, does not make a phone late', async () => {
  const s = server();
  s.put('nothing');
  s.put(writeShared('mod', entry('a')));
  const one = phone(s);
  await one.log.sync();
  expect(one.log.begins()).toBe(1);
  const two = phone(s, { kept: async () => one.disk });
  await two.log.sync();
  expect(two.log.begins()).toBe(1);
  s.first = 2;
  const three = phone(s);
  await three.log.sync();
  expect(three.log.begins()).toBe(2);
});

test('one whose key comes a moment later is opened then, and what came after it is done anew', async () => {
  const s = server();
  s.put(writeShared('mod', entry('a')));
  s.put(writeShared('mod', entry('b')));
  s.put(writeShared('mod', entry('c')));
  let key = false;
  const doors: Partial<LogDoors> = { open: async (it) => (it.seq === 2 && !key ? null : it.body.slice(7)) };
  const one = phone(s, doors);
  await one.log.sync();
  expect(one.told.map((t) => t.seq)).toEqual([1, 3]);
  expect(one.log.begins()).toBe(1);
  // The app was closed meanwhile: it is still known on the disk.
  const two = phone(s, { ...doors, kept: async () => one.disk });
  await two.log.sync();
  expect(two.again).toEqual([]);
  key = true;
  // Not again at once: less and less often.
  await two.log.sync();
  expect(two.again).toEqual([]);
  clock += 10_000;
  await two.log.sync();
  expect(two.again.map((t) => t.entry?.k)).toEqual(['b']);
  expect(two.log.of('mod').map((t) => t.entry?.k)).toEqual(['a', 'b', 'c']);
  await two.log.sync();
  expect(two.again).toHaveLength(1);
});

test('a chat that is filled on purpose does not fill the phone', async () => {
  const s = server();
  for (let i = 0; i < 300; i++) s.put(writeShared('mod', { ...entry(`e${i}`), x: ['x'.repeat(40_000)] }));
  const { log } = phone(s);
  await log.sync();
  expect(JSON.stringify(log.of('mod')).length).toBeLessThan(4.1 * 2 ** 20);
  expect(log.of('mod').at(-1)?.seq).toBe(300);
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

test('a mod begins from what this phone worked out, and a picture is only an answer to its own question', () => {
  const at = (seq: number, more: Partial<Opened>): Opened => ({ seq, id: 'mod', by: 'yara', at: seq, ...more });
  const picture = (upto: number, what: string) => ({ upto, states: { votes: what } });
  const list = [at(1, { entry: entry('a') }), at(2, { entry: entry('b') }), at(3, { states: picture(2, 'not asked') }), at(4, { entry: entry('c') }), at(5, { asks: true }), at(6, { states: picture(4, 'first') }), at(7, { states: picture(6, 'second') })];
  expect(beginning(list, null, String).map((x) => x.seq)).toEqual([1, 2, 4]);
  expect(beginning(list, picture(2, 'mine'), (u) => u.toUpperCase())).toEqual([{ ...entry('c'), seq: 4, at: 4, by: 'YARA' }]);
  // What somebody did themselves goes too, for the mod to know that it arrived.
  expect(beginning(list, picture(2, 'mine'), String, 'yara').map((x) => x.seq)).toEqual([1, 2, 4]);
  expect(toldTo(list, 'yara', 4)).toEqual(picture(4, 'first'));
  expect(toldTo(list, 'yara', 5)).toBeNull();
  expect(toldTo(list, 'kiala', 0)).toBeNull();
  expect(unanswered(list, 'me')).toBe(0);
  expect(unanswered(list.slice(0, 5), 'me')).toBe(5);
  expect(unanswered(list.slice(0, 5), 'yara')).toBe(0);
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
