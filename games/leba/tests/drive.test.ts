import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { Car, Driver, LOCK, Race, STEP, turned, WALL, type Heard, type Steer } from '../src/drive';
import { MAKES, RALLY } from '../src/shape';
import { clamp, Way } from '../src/way';

const way = new Way(JSON.parse(readFileSync(new URL('../assets/way.json', import.meta.url), 'utf8')));
const D = (o: Partial<Steer> = {}): Steer => ({ turn: 0, brake: 0, gas: 1, gear: 'D', ...o });
const run = (c: Car, w: Steer, seconds: number, tell?: (e: Heard) => void) => {
  for (let i = 0; i < seconds / STEP; i++) c.step(w, STEP, tell);
  return c;
};

test('in D it goes, in N and P it does not, and in R it goes back', () => {
  expect(run(new Car(way, 40, 0), D(), 3).fwd).toBeGreaterThan(15);
  expect(Math.abs(run(new Car(way, 40, 0), D({ gear: 'P' }), 3).fwd)).toBeLessThan(0.1);
  expect(run(new Car(way, 40, 0), D({ gear: 'N' }), 1).fwd).toBeLessThan(2);
  const back = run(new Car(way, 60, 0), D({ gear: 'R' }), 3);
  expect(back.fwd).toBeLessThan(-4);
  expect(back.s).toBeLessThan(56);
});

test('the brake stops it and does not send it back', () => {
  const c = run(new Car(way, 40, 0), D(), 3);
  run(c, D({ gas: 0, brake: 1 }), 4);
  expect(Math.abs(c.fwd)).toBeLessThan(0.05);
});

test('the lever waits: from forward to back only when it hardly moves', () => {
  const c = run(new Car(way, 40, 0), D(), 3);
  c.step(D({ gear: 'R' }), STEP);
  expect(c.gear).toBe('D');
});

test('nose into the rock it stays there, and only R takes it out', () => {
  const heard: string[] = [],
    c = new Car(way, 120, 0);
  c.fwd = 16;
  c.yaw += 1.15;
  run(c, D(), 1.5, (e) => heard.push(e.kind));
  expect(heard).toContain('stuck');
  const s = c.s;
  run(c, D(), 2);
  expect(Math.abs(c.s - s)).toBeLessThan(4);
  expect(Math.abs(c.fwd)).toBeLessThan(2.5);
  const off = Math.abs(c.off);
  run(c, D({ gear: 'R' }), 1.6);
  expect(Math.abs(c.off)).toBeLessThan(off - 1.5);
});

test('nobody ever leaves the road, whatever they do', () => {
  let seed = 3;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 12; k++) {
    const c = new Car(way, 40 + k * 1990, 0);
    for (let i = 0; i < 40; i++) {
      run(c, D({ turn: r() * 2 - 1, gas: r(), brake: r() < 0.2 ? r() : 0, gear: r() < 0.15 ? 'R' : 'D' }), 0.4);
      expect(Math.abs(c.off) + RALLY.half * 0.95).toBeLessThan(WALL + 0.3);
      expect(Number.isFinite(c.x + c.z + c.yaw + c.fwd)).toBe(true);
    }
  }
});

test('flat out and hands off, no bend is taken', () => {
  const c = new Car(way, 1500, 0);
  let hits = 0;
  run(c, D(), 25, (e) => e.kind === 'hit' && hits++);
  expect(hits).toBeGreaterThan(0);
});

test('the others get down, in a time that can be beaten, and from the worst to the best', () => {
  const times = [0.1, 0.5, 0.95].map((skill) => {
    const c = new Car(way, 840, 0),
      d = new Driver(c, skill, 1);
    let t = 0;
    while (c.s < way.courses[0].to && t < 600) {
      c.step(d.think([c], 1), STEP);
      t += STEP;
    }
    return t;
  });
  console.log('seconds', times.map((t) => t.toFixed(1)).join(' '));
  expect(times[0]).toBeLessThan(400);
  expect(times[2]).toBeLessThan(times[0]);
  expect(times[2]).toBeGreaterThan(60);
});

test('a whole race: everybody has a place, and the end is told once', () => {
  const heard: Heard[] = [],
    race = new Race(way, (e) => heard.push(e), 0.4),
    hands = new Driver(race.me, 0.7, 5);
  race.go();
  for (let i = 0; i < 300 / STEP && !race.me.finished; i++) race.step({ ...hands.think(race.cars, 1) });
  expect(race.me.finished).toBeGreaterThan(60);
  expect([...race.cars].map((c) => c.place).sort()).toEqual([1, 2, 3, 4, 5]);
  expect(heard.filter((e) => e.kind === 'done')).toHaveLength(1);
  console.log('me', race.me.finished.toFixed(1), 'place', race.me.place);
});

test('every car of the garage gets to the bottom, and has a race', () => {
  for (const make of MAKES) {
    const places = [0, 1].map((k) => {
      const race = new Race(way, () => {}, 0.35, make),
        hands = new Driver(race.me, k ? 0.9 : 0.15, 7);
      race.go();
      for (let i = 0; i < 400 / STEP && !race.me.finished; i++) race.step({ ...hands.think(race.cars, 1) });
      return [race.me.place, race.me.finished] as const;
    });
    console.log(make.id, places.map(([p, t]) => `${p} ${t.toFixed(0)}s`).join(', '));
    for (const [, t] of places) expect(t).toBeGreaterThan(60);
    expect(places[1][0]).toBeLessThanOrEqual(3);
  }
});

test('past the line they all stop on the road, before it ends', () => {
  const race = new Race(way, () => {}, 0.6, RALLY, undefined, way.courses[1]);
  race.go();
  race.cars.forEach((c, i) => {
    c.put(race.end - 10 - i * 12, i % 2 ? 1.7 : -1.7);
    c.fwd = 40;
  });
  for (let i = 0; i < 25 / STEP; i++) race.step({ turn: 0, gas: 1, brake: 0, gear: 'D' });
  for (const c of race.cars) {
    expect(c.finished).toBeGreaterThan(0);
    expect(Math.abs(c.fwd)).toBeLessThan(0.5);
    expect(c.s).toBeLessThan(way.long - 8);
    expect(Math.abs(c.off)).toBeLessThan(WALL);
  }
});

test('it is the real Serra da Leba: its length, its fall and its bends', () => {
  expect(way.long).toBeGreaterThan(24_000);
  expect(way.f.y[0] - way.f.y[way.n - 1]).toBeGreaterThan(1100);
  const tight = way.f.turn.filter((k) => Math.abs(k) > 1 / 20).length;
  expect(tight).toBeGreaterThan(40);
  for (const c of way.courses) expect(c.to + 100).toBeLessThan(way.long);
  // Two legs of a bend may lie beside each other: a car stays on its own.
  for (let s = 1700; s < 3400; s += 3) for (const off of [-5, 0, 5]) {
    const p = way.at(s);
    expect(Math.abs(way.near(p.x - p.tz * off, p.z + p.tx * off, s) - s)).toBeLessThan(6);
  }
});

test('from the plateau to the plain, the whole of it', () => {
  const race = new Race(way, () => {}, 0.5, RALLY, undefined, way.courses[1]),
    hands = new Driver(race.me, 0.6, 5);
  race.go();
  for (let i = 0; i < 1500 / STEP && !race.me.finished; i++) race.step({ ...hands.think(race.cars, 1) });
  console.log('whole', race.me.finished.toFixed(0), 'place', race.me.place);
  expect(race.me.finished).toBeGreaterThan(400);
  expect(race.me.finished).toBeLessThan(1400);
});

test('a thumb is enough for the wheel: it goes 55 degrees round, is a little late, and still takes the bends', () => {
  for (const id of ['car', 'van', 'hatch']) {
    const c = new Car(way, 840, 0, 0, MAKES.find((m) => m.id === id)!),
      d = new Driver(c, 0.45, 2),
      late: number[] = [];
    let hits = 0,
      angle = 0,
      t = 0;
    for (; c.s < way.courses[0].to && t < 400; t += STEP) {
      const w = { ...d.think([c], 1) };
      if (w.gear === 'D') {
        late.push(Math.sign(w.turn) * Math.abs(w.turn) ** (1 / 1.4) * LOCK);
        const to = clamp(late.length > 0.15 / STEP ? late.shift()! : 0, -55, 55);
        angle += clamp(to - angle, -450 * STEP, 450 * STEP);
        w.turn = turned(angle);
      }
      c.step(w, STEP, (e) => e.kind === 'hit' && hits++);
    }
    expect(t).toBeLessThan(200);
    // With a wheel that went 135 degrees round, it was more than forty.
    expect(hits).toBeLessThan(8);
  }
  expect(turned(LOCK)).toBe(1);
  expect(turned(-LOCK * 2)).toBe(-1);
  expect(turned(5)).toBeLessThan(0.05);
});
