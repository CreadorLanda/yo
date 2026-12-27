import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import type { Player, Room } from '@zwosocial/games';
import { track, type Track } from '../../../sdk/games/src/smooth';
import { Car, Driver, Race, STEP, WALL } from '../src/drive';
import { Friends, TOGETHER } from '../src/friends';
import { MAKES } from '../src/shape';
import { Way } from '../src/way';

const way = new Way(JSON.parse(readFileSync(new URL('../assets/way.json', import.meta.url), 'utf8')));

/** A room with as many phones as one wants, over a network that is late by `late` ms and more or less by `shaky`. */
function net(n: number, late: number, shaky: number) {
  let now = 0,
    seed = 7;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
    due: { t: number; go: () => void }[] = [],
    phones = Array.from({ length: n }, (_, me) => ({ me, kept: new Map<string, unknown>(), of: new Map<string, unknown>(), tracks: new Map<string, Track>(), hears: new Map<string, ((...a: never[]) => void)[]>(), said: 0, bytes: 0, away: new Set<number>() })),
    tell = (p: (typeof phones)[0], e: string, ...a: unknown[]) => p.hears.get(e)?.forEach((f) => (f as (...a: unknown[]) => void)(...a)),
    later = (go: () => void) => due.push({ t: now + late + r() * shaky, go });
  const rooms = phones.map((p) => {
    const players = phones.map((q) => ({ id: `p${q.me}`, name: `P${q.me}`, seat: q.me, isMe: q === p, isHost: q.me === 0, watching: false, color: '#fff', get away() { return p.away.has(q.me); }, get: (k: string, other?: unknown) => p.of.get(`${q.me} ${k}`) ?? other }));
    const me = Object.assign(players[p.me], {
      set(k: string, v: unknown) {
        p.of.set(`${p.me} ${k}`, v);
        p.said++;
        p.bytes += JSON.stringify(v).length;
        for (const q of phones)
          if (q !== p)
            later(() => {
              q.of.set(`${p.me} ${k}`, v);
              const id = `${p.me} ${k}`,
                t = q.tracks.get(id);
              if (t) t.push(v, now);
              else q.tracks.set(id, track(v, now));
              tell(q, 'player', rooms[q.me].players[p.me], k, v);
            });
      },
    });
    return {
      me, players, watchers: [], host: players[0], isHost: p.me === 0,
      on: (e: string, f: (...a: never[]) => void) => (p.hears.set(e, [...(p.hears.get(e) ?? []), f]), () => {}),
      set(k: string, v: unknown) {
        p.kept.set(k, v);
        tell(p, 'state', k, v, me);
        for (const q of phones) if (q !== p) later(() => (q.kept.set(k, v), tell(q, 'state', k, v, null)));
      },
      get: (k: string, other?: unknown) => p.kept.get(k) ?? other,
      smooth: (who: Player, k: string) => p.tracks.get(`${who.seat} ${k}`)?.read(now),
      time: () => 5e6 + now,
      leave() {},
    } as unknown as Room;
  });
  return {
    rooms, phones,
    pass(ms: number) {
      now += ms;
      for (const d of due.filter((d) => d.t <= now).sort((a, b) => a.t - b.t)) d.go();
      due.splice(0, due.length, ...due.filter((d) => d.t > now));
    },
  };
}
const deaf = { change() {}, go() {}, course() {}, car() {}, gone() {}, over() {} };

test('a friend is seen where they are, over the network of a phone', () => {
  const { rooms, phones, pass } = net(2, 70, 60),
    [a, b] = rooms.map((r) => new Friends(r, deaf));
  a.call();
  pass(200);
  expect(b.racing).toBe(true);
  const real = new Car(way, 1500, 0),
    seen = new Car(way, 1500, 0, 1),
    hands = new Driver(real, 0.8, 3),
    off: number[] = [],
    jumps: number[] = [];
  for (let i = 0; i < 60 * 60; i++) {
    for (let k = 0; k < 1 / 60 / STEP; k++) real.step(hands.think([real], 1), STEP);
    a.tell(real);
    pass(1000 / 60);
    const s = seen.s;
    b.move(b.room.players[0], seen, 1 / 60);
    if (i > 240) {
      off.push(Math.hypot(seen.x - real.x, seen.z - real.z));
      jumps.push(Math.abs(seen.s - s - seen.fwd / 60));
    }
  }
  off.sort((x, y) => x - y);
  jumps.sort((x, y) => x - y);
  const at = (l: number[], p: number) => l[Math.floor(l.length * p)];
  console.log(`off by ${at(off, 0.5).toFixed(2)} m, at most ${at(off, 0.99).toFixed(2)}; a step is wrong by ${at(jumps, 0.95).toFixed(3)} m; ${(phones[0].said / 60).toFixed(1)} a second, ${(phones[0].bytes / 60).toFixed(0)} letters`);
  expect(at(off, 0.5)).toBeLessThan(1);
  expect(at(off, 0.99)).toBeLessThan(2.5);
  expect(at(jumps, 0.95)).toBeLessThan(0.15);
  // What it costs whoever carries it.
  expect(phones[0].said / 60).toBeLessThan(11);
  expect(phones[0].bytes / 60).toBeLessThan(600);
});

test('a car that stands still says nothing', () => {
  const { rooms, phones, pass } = net(2, 40, 0),
    [a] = rooms.map((r) => new Friends(r, deaf)),
    c = new Car(way, 1500, 0);
  a.call();
  pass(100);
  for (let i = 0; i < 300; i++) (a.tell(c), pass(16));
  expect(phones[0].said).toBe(1);
});

test('what comes from another phone is looked at first', () => {
  const { rooms, pass } = net(2, 0, 0),
    [a, b] = rooms.map((r) => new Friends(r, deaf)),
    c = new Car(way, 1500, 0);
  for (const bad of [null, 7, ['1', 2, []], [1, Infinity, ['p0']], [1, 2, 'p0'], { round: 1 }]) {
    a.room.set('go', bad);
    pass(1);
    expect(b.go).toBeNull();
  }
  a.room.set('go', [1, 5e6, ['p0', 'p1', 3, ...Array(40).fill('x')]]);
  pass(1);
  expect(b.go!.ids.length).toBe(TOGETHER);
  for (const bad of ['x', [], [1, 2, 3], Array(9).fill(NaN), Array(9).fill('9'), [1e9, 1e9, 1e9, 1e9, 1e9, 1e9, 1e9, 1e9, 1], [-1e9, -1e9, 0, -1e9, -5, -5, 0, 0, 1]]) {
    a.room.me.set('at', bad);
    a.room.me.set('end', bad);
    a.room.me.set('car', bad);
    pass(1);
    b.move(b.room.players[0], c, 1 / 60);
    expect(Number.isFinite(c.x + c.z + c.yaw + c.fwd + c.wheel)).toBe(true);
    expect(Math.abs(c.off)).toBeLessThanOrEqual(WALL);
    expect(MAKES).toContain(b.makeOf(b.room.players[0]));
    expect(b.results).toHaveLength(2);
  }
});

test('five friends: each place of the grid once, everybody arrives, and all phones say the same', () => {
  const { rooms, pass } = net(5, 50, 40),
    all = rooms.map((r) => new Friends(r, deaf));
  all.forEach((f, i) => f.room.me.set('car', MAKES[i].id));
  pass(200);
  all[0].call();
  pass(200);
  const ids = all[0].go!.ids,
    races = all.map((f, i) => new Race(way, () => {}, 0.5, MAKES[i], { makes: ids.filter((_, k) => k !== i).map((id) => f.makeOf(f.who(id)!)), places: [i, ...ids.map((_, k) => k).filter((k) => k !== i)] }));
  expect(new Set(races.map((r) => r.me.s)).size).toBe(5);
  expect(races[3].ghosts.map((c) => c.s)).toEqual([70, 61, 52, 34].map((s) => s + way.courses[0].from));
  const hands = races.map((r, i) => new Driver(r.me, 0.2 + i * 0.15, i + 2));
  pass(4600);
  races.forEach((r) => r.go());
  for (let i = 0; i < 60 * 420 && !all.every((f) => f.over); i++) {
    races.forEach((r, k) => {
      for (let j = 0; j < 1 / 60 / STEP; j++) r.step({ ...hands[k].think(r.cars, 1) });
      all[k].tell(r.me);
      ids.filter((_, q) => q !== k).forEach((id, q) => all[k].move(all[k].who(id)!, r.ghosts[q], 1 / 60));
      if (r.me.finished && !all[k].timeOf(`p${k}`)) all[k].end(Math.round(r.me.finished * 1000));
    });
    pass(1000 / 60);
  }
  pass(300);
  const said = all.map((f) => f.results.map((r) => r.id).join());
  expect(new Set(said).size).toBe(1);
  expect(all[2].results.every((r) => r.ms > 60_000)).toBe(true);
});

test('a new race: nobody is where the last one ended, and nobody who left takes the victory along', () => {
  const { rooms, pass } = net(2, 30, 0),
    [a, b] = rooms.map((r) => new Friends(r, deaf)),
    c = new Car(way, 4900, 0),
    seen = new Car(way, 861, 0, 1);
  a.call();
  pass(100);
  c.fwd = 3;
  a.tell(c);
  a.end(70_000);
  pass(200);
  expect(b.results.map((r) => [r.id, r.ms])).toEqual([['p0', 70_000], ['p1', 0]]);
  // They leave: what they did stays.
  (b.room.players as Player[]).splice(0, 1);
  expect(b.first).toBe(70_000);
  expect(b.results[0].id).toBe('p0');
  expect(b.over).toBe(false);
  b.end(0);
  expect(b.over).toBe(true);
  (b.room.players as Player[]).unshift(rooms[1].host!);
  a.call();
  pass(200);
  expect(b.go!.round).toBe(2);
  expect(b.results.every((r) => r.ms === 0)).toBe(true);
  b.move(b.room.players[0], seen, 1 / 60);
  expect(seen.s).toBe(861);
});

test('a race for much later is not believed, and whoever comes back to one did not arrive', () => {
  const { rooms, pass } = net(2, 0, 0),
    [a, b] = rooms.map((r) => new Friends(r, deaf));
  a.room.set('go', [1, 5e6 + 3_600_000, ['p0', 'p1'], 'bends']);
  pass(1);
  expect(b.go).toBeNull();
  a.room.set('go', [1, 5e6 + 4000, ['p0', 'p1'], 'whole']);
  pass(1);
  expect(b.go!.course).toBe('whole');
  a.end(500_000);
  pass(1);
  expect(a.over).toBe(false);
  new Friends(rooms[1], deaf);
  pass(1);
  expect(a.over).toBe(true);
});
