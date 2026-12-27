import { expect, test } from 'bun:test';
import { turned } from '../src/physics';
import { from, pack, Track, unpack, type Moment } from '../src/track';

/** Somebody who runs in an eight, and jumps now and then. */
const real = (t: number): Moment => {
  const [x, z] = [Math.sin(t * 1.1) * 5, Math.sin(t * 2.2) * 2.5];
  const [vx, vz] = [Math.cos(t * 1.1) * 5.5, Math.cos(t * 2.2) * 5.5];
  const p = t % 2;
  const y = p < 0.72 ? 8 * p - 11.1 * p * p : 0;
  return { t, x, y: Math.max(0, y), z, turn: (Math.atan2(vx, vz) * 180) / Math.PI, vx, vy: y > 0 ? 8 - 22.2 * p : 0, vz, doing: y > 0 ? 'jump' : 'run', on: -1, put: 0, floor: Math.max(0, y) };
};
const none = () => null;
/** Sends it over a network, draws it at 60 a second, and says how far it is from where they were `behind` before. */
function play(delay: () => number, seconds = 12) {
  const track = new Track();
  const [mail, off, speeds]: [{ at: number; m: Moment }[], number[], number[]] = [[], [], []];
  let was: Moment | null = null;
  for (let i = 0; i < seconds * 60; i++) {
    const now = i / 60;
    if (i % 3 === 0) mail.push({ at: now + delay(), m: unpack(pack(real(now)))! });
    for (const it of mail.filter((x) => x.at <= now)) track.push(it.m, now);
    for (let k = mail.length - 1; k >= 0; k--) if (mail[k].at <= now) mail.splice(k, 1);
    const seen = track.read(now, none);
    if (!seen || now < 2) continue;
    const it = real(now - track.behind);
    off.push(Math.hypot(seen.x - it.x, seen.y - it.y, seen.z - it.z));
    if (was) speeds.push(Math.hypot(seen.x - was.x, seen.z - was.z) * 60 - Math.hypot(it.vx, it.vz));
    was = seen;
  }
  off.sort((a, b) => a - b);
  return { most: off[off.length - 1], usual: off[Math.floor(off.length * 0.9)], jerk: Math.max(...speeds.map(Math.abs)), behind: track.behind };
}
let seed = 3;
const luck = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);

test('on a good network they are drawn where they were a tenth of a second ago, to a few centimetres', () => {
  const it = play(() => 0.03);
  expect(it.behind).toBeLessThan(0.11);
  expect(it.usual).toBeLessThan(0.02);
  expect(it.most).toBeLessThan(0.12);
  expect(it.jerk).toBeLessThan(1);
});

test('on a bad one they are drawn later, and still without jolts', () => {
  const it = play(() => 0.08 + luck() * 0.16);
  expect(it.behind).toBeLessThan(0.4);
  expect(it.usual).toBeLessThan(0.05);
  expect(it.jerk).toBeLessThan(4);
});

test('when nothing comes they go on a little and stop, and do not fall through the ground', () => {
  const track = new Track();
  for (let i = 0; i <= 20; i++) track.push({ ...real(2.1), t: i * 0.05, x: i * 0.3, y: 1, vx: 6, vy: -4, floor: 1, doing: 'fall' }, i * 0.05 + 0.03);
  const later = [1.2, 1.5, 3].map((t) => track.read(t, none)!);
  expect(later[2].x).toBeLessThan(6 + 6 * 0.22);
  expect(later[2].x).toBe(later[1].x);
  expect(later[2].y).toBeCloseTo(0, 5);
});

test('whoever is put somewhere else is not seen flying there', () => {
  const track = new Track();
  for (let i = 0; i < 10; i++) track.push({ ...real(0), t: i * 0.05, x: i < 5 ? 0 : 50, vx: 0, put: i < 5 ? 0 : 1 }, i * 0.05 + 0.02);
  for (let i = 0; i < 40; i++) expect([0, 50]).toContain(Math.round(track.read(0.1 + i * 0.01, none)!.x));
});

test('on a raft they are where the raft is now, and not where it was', () => {
  const track = new Track();
  const raft = (t: number) => ({ x: t * 4, y: 1, z: 0, q: turned(t * 60) });
  for (let i = 0; i < 20; i++) {
    const t = i * 0.05;
    const c = raft(t);
    // Standing at the north-east corner of it.
    const at = { x: c.x + Math.sin(t * Math.PI / 3) * 1, y: 1.2, z: Math.cos(t * Math.PI / 3) * 1 };
    const said = from(at, { x: 0, y: 0, z: 0 }, 30, c);
    expect(said.at.z).toBeCloseTo(1, 5);
    track.push(unpack(pack({ t, ...said.at, turn: said.turn, vx: 0, vy: 0, vz: 0, doing: 'stand', on: 7, put: 0, floor: 0 }))!, t + 0.05);
  }
  const c = raft(1);
  const seen = track.read(1, (on) => (on === 7 ? c : null))!;
  expect(seen.x).toBeCloseTo(c.x + Math.sin(Math.PI / 3), 1);
  expect(seen.y).toBeCloseTo(1.2, 2);
});

test('whoever stood still and goes is not seen creeping before it', () => {
  const track = new Track();
  track.push({ ...real(0), t: 0, x: 0, vx: 0, vz: 0, y: 0, vy: 0 }, 0.03);
  track.push({ ...real(0), t: 5, x: 0.3, vx: 6, vz: 0, y: 0, vy: 0 }, 5.03);
  expect(track.read(5.0, none)!.x).toBeLessThan(0.05);
});

test('nonsense from another phone is not somebody', () => {
  const good = pack(real(1));
  expect(unpack(good)).not.toBeNull();
  for (const bad of [null, 'x', [], [1, 2], good.map(String), good.map((v, i) => (i === 1 ? 1e9 : v)), good.map((v, i) => (i === 8 ? 99 : v)), good.map((v, i) => (i === 9 ? 1.5 : v)), good.map((v, i) => (i === 2 ? NaN : v))]) expect(unpack(bad)).toBeNull();
  expect(JSON.stringify(good).length).toBeLessThan(70);
});
