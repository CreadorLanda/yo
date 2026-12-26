/**
 * Rooms where anything happens, with what this package makes of each step. Godot and Unity keep the room in a language of
 * their own, and are held to the very same answers (sdk/godot/tests, sdk/unity/Tests~).
 *
 *   bun tests/stories.ts <file> [how many]
 */
import { writeFileSync } from 'node:fs';
import { roomOf, type Here } from '../src/room';
import { join, type Op } from '../src/ops';
import type { Player, RoomEvents, Smooth } from '../src/types';

/** The same luck for the same seed (mulberry32). */
function luck(seed: number) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const whole = (n: number) => Math.floor(next() * n);
  return { next, whole, one: <T>(all: readonly T[]): T => all[whole(all.length)], chance: (much: number) => next() < much };
}
type Luck = ReturnType<typeof luck>;

const IDS = ['a', 'b', 'c', 'd', 'e'];
const KEYS = ['at', 'round', 'board', 'turn'];
const near = (l: Luck) => Math.round(l.next() * 400000 - 200000) / 1000 + 0.0005;
function value(l: Luck, key: string): unknown {
  if (l.chance(0.12)) return null;
  if (key === 'turn') return { id: l.one(IDS), seat: l.whole(5), count: l.whole(30) };
  if (key === 'at') return l.chance(0.7) ? [near(l), near(l)] : l.chance(0.5) ? near(l) : { x: near(l), y: near(l), name: l.one(['ão', 'x']) };
  return l.one<() => unknown>([
    () => l.whole(9),
    () => near(l),
    () => l.one(['go', 'a "quote"', 'ção ✓ 😀', '']),
    () => l.chance(0.5),
    () => Array.from({ length: l.whole(4) }, () => l.whole(5)),
    () => ({ pits: [l.whole(4), l.whole(4)], over: l.chance(0.5), deep: { x: null, y: [near(l)] } }),
  ])();
}
type Someone = { id: string; name: string; look?: string; seat: number | null };
const LOOKS = [undefined, '1.s2h3k1f0t2b1o0w0.5B3DF5.FFB90F', '1.s1h7k0f1t8b0o4w5n10.D9553F.F1E7D2'];
function people(l: Luck): Someone[] {
  const seats = [0, 1, 2, 3, 4].sort(() => l.next() - 0.5);
  return IDS.filter((id) => id === 'a' || l.chance(0.55)).map((id, i) => ({
    id,
    name: l.one(['Nzinga', 'Kiluanji', 'Zé']),
    look: l.one(LOOKS),
    seat: l.chance(id === 'a' ? 0.93 : 0.8) ? seats[i] : null,
  }));
}
const some = (l: Luck, keys: readonly string[]) =>
  Object.fromEntries(keys.filter(() => l.chance(0.4)).map((key) => [key, value(l, key)] as const).filter(([, v]) => v !== null));
function here(l: Luck, clock: number): Here {
  const all = people(l);
  const sits = all.filter((p) => p.seat !== null).sort((a, b) => a.seat! - b.seat!);
  return {
    me: 'a',
    people: all,
    host: sits[0]?.id ?? null,
    state: some(l, KEYS),
    mine: Object.fromEntries(all.filter(() => l.chance(0.7)).map((p) => [p.id, some(l, ['at', 'round'])])),
    seed: l.whole(2 ** 32),
    clock,
  };
}

type Step = { at: number; hear?: unknown[][]; set?: [string, unknown]; mine?: [string, unknown]; send?: unknown[]; next?: string | null };
type Seen = { fired: unknown[][]; posted: Op[]; seen: unknown };

/** One thing that happens. */
function step(l: Luck, at: number, wrote: [string, unknown][]): Step {
  const who = () => l.one(IDS);
  const key = l.one(KEYS);
  const roll = l.next();
  if (roll < 0.16) return { at, set: [key, value(l, key)] };
  if (roll < 0.24) return { at, mine: ['at', value(l, 'at')] };
  if (roll < 0.3) return { at, send: [value(l, 'round'), l.chance(0.3) ? [who()] : null, l.chance(0.3)] };
  if (roll < 0.34) return { at, next: l.chance(0.3) ? who() : null };
  const events: unknown[][] = [];
  for (let n = 1 + l.whole(3); n > 0; n--)
    events.push(
      l.one<() => unknown[]>([
        () => ['in', { id: who(), name: 'Yara', look: l.one(LOOKS), seat: l.chance(0.8) ? l.whole(5) : null }],
        () => (l.chance(0.5) ? ['out', who(), true] : ['out', who()]),
        () => ['seat', who(), l.chance(0.8) ? l.whole(5) : null],
        () => ['host', who()],
        () => ['msg', who(), value(l, 'round')],
        () => ['set', key, value(l, key), who()],
        // What this phone wrote comes back, now or late.
        () => (wrote.length ? ['set', ...l.one(wrote), 'a'] : ['clock', at * 1.001 + 5]),
        () => ['mine', who(), 'at', value(l, 'at')],
        () => ['mine', who(), 'at', [near(l), near(l)]],
        () => ['mine', who(), 'at', [near(l), near(l)]],
        () => ['clock', at + l.whole(50)],
        () => (l.chance(0.15) ? ['here', here(l, at)] : ['back', { missed: l.chance(0.5) }]),
        () => (l.chance(0.02) ? ['end', 'closed'] : ['nobody knows this one', 1]),
      ])(),
    );
  return { at, hear: events };
}

const EVENTS = ['join', 'leave', 'away', 'seat', 'person', 'host', 'message', 'state', 'player', 'turn', 'back', 'end'] as const;

/** Lives through one, and writes down what is told, what is sent, and what there is to be seen after each step. */
async function live(seed: number) {
  const l = luck(seed);
  const began = 1000 + l.whole(1000);
  let now = began;
  performance.now = () => now;
  const first = here(l, 5000 + l.whole(100));
  const posted: Op[] = [];
  let fired: unknown[][] = [];
  const { room, hear } = roomOf(structuredClone(first), (ops) => posted.push(...ops), () => {});
  const turns = l.chance(0.6) ? room.turns() : null;
  const plain = (it: unknown) => (it && typeof it === 'object' && 'isMe' in it ? (it as Player).id : (it ?? null));
  for (const event of EVENTS) room.on(event, ((...given: unknown[]) => fired.push([event, ...given.map(plain)])) as RoomEvents[typeof event]);
  const look = (): unknown => ({
    players: room.players.map((p) => p.id),
    watchers: room.watchers.map((p) => p.id).sort(),
    away: room.players.filter((p) => p.away).map((p) => p.id),
    host: room.host?.id ?? null,
    isHost: room.isHost,
    all: room.all(),
    own: Object.fromEntries(room.players.map((p) => [p.id, p.get('at') ?? null])),
    smooth: room.players.map((p) => room.smooth<Smooth>(p, 'at', 0)),
    turn: turns ? [turns.player?.id ?? null, turns.count] : null,
    time: room.time(),
    random: [room.random('x'), room.random()],
  });
  const opened = look();
  const steps: (Step & Seen)[] = [];
  const wrote: [string, unknown][] = [];
  const warn = console.warn;
  console.warn = () => {};
  for (let n = 0; n < 60; n++) {
    now += l.chance(0.1) ? 1200 : 16 + l.whole(60);
    const it = step(l, now, wrote);
    fired = [];
    posted.length = 0;
    if (it.hear) hear(structuredClone(it.hear));
    if (it.set) {
      room.set(...it.set);
      wrote.push(it.set);
    }
    if (it.mine) room.me.set(...it.mine);
    if (it.send) {
      const [data, to, fast] = it.send as [unknown, string[] | null, boolean];
      const there = [...room.players, ...room.watchers].filter((p) => to?.includes(p.id));
      room.send(data, { ...(to ? { to: there } : {}), ...(fast ? { fast } : {}) });
    }
    if (it.next !== undefined && turns) turns.next(room.players.find((p) => p.id === it.next));
    // What the game did is told and sent when it is done with what it was doing.
    for (let i = 0; i < 9; i++) await Promise.resolve();
    // A browser sends as soon as the game is done with one thing, and an engine at the end of a frame. It comes to the same.
    const sent: Op[] = [];
    for (const op of structuredClone(posted)) join(sent, op);
    steps.push({ ...it, fired, posted: sent, seen: look() });
  }
  console.warn = warn;
  return { now: began, first, turns: !!turns, opened, steps };
}

export async function stories(many: number) {
  const real = performance.now;
  const all = [];
  for (let seed = 1; seed <= many; seed++) all.push({ seed, ...(await live(seed)) });
  performance.now = real;
  return all;
}

if (import.meta.main) {
  const [file, many = '60'] = process.argv.slice(2);
  writeFileSync(file, JSON.stringify(await stories(Number(many))));
}
