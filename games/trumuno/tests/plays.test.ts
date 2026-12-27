import { expect, test } from 'bun:test';
import { PerspectiveCamera, Vector3 } from 'three';
import { thread } from '../src/cover';
import { FOES, MATES } from '../src/act';
import { LEVELS } from '../src/levels';
import { Match, type Level, type Said } from '../src/match';
import { SHOT } from '../src/aim';
import { cues, pack, PASSES, settle, unpack } from '../src/message';
import { arc, makePath, R } from '../src/path';
import { stand } from '../src/stand';

type Shot = [x: number, y: number, bend: number, speed: number];
const SHOTS: Shot[] = [18, 24].flatMap((s) =>
  [-3, -1.5, 0, 1.5, 3].flatMap((b) => [-2.2, -1.5, 0, 1.5, 2.2].flatMap((x) => [0.35, 1.7].map((y): Shot => [x, y, b, s]))),
);
/** Some plays ask for a shot at one precise place. */
const extra = (l: Level): Shot[] => [
  // One that swings is met where it will be.
  ...(l.tyre ? (l.swing ? [-1, -0.75, -0.4, 0, 0.4, 0.75, 1] : [0]).flatMap((k) => [-2, 0, 2].flatMap((b) => [20, 24].map((s): Shot => [l.tyre![0] + k * (l.swing ?? 0), l.tyre![1], b, s]))) : []),
  ...(l.aims.includes('post') ? [2.42, 2.38, -2.42, -2.38].flatMap((x) => [-2, 0, 2].map((b): Shot => [x, 0.9, b, 24])) : []),
];

/** Passes by hand to whoever is there, shoots, and says how it ended. */
function shoot(l: Level, [x, y, bend, speed]: Shot, wait = 0) {
  let caps: boolean[] | null = null;
  let end = '';
  const m = new Match(l, (e: Said) => {
    if (e.kind === 'goal') {
      caps = e.caps;
      end = 'goal';
    } else if (e.kind === 'miss') end = e.why;
  });
  const run = (until: () => boolean) => {
    for (let i = 0; i < 1500 && !until(); i++) m.step(1 / 120);
  };
  for (let i = 0; i < wait * 120; i++) m.step(1 / 120);
  for (let n = 1; n <= (l.mates?.length ?? 0) && !end; n++) {
    const to = m.mates().find((o) => o.n === n)!;
    m.play(settle(makePath(m.ball.p, m.soon(to, 0.75, new Vector3()).setY(R), arc(n > 1 ? 0 : 0.6), 14, 'pass', n)));
    run(() => m.phase === 'aim' || !!end);
  }
  if (!end) m.play(settle(makePath(m.ball.p, new Vector3(x, y, 0), arc(bend), speed, 'shot')));
  run(() => !!end);
  return { m, end, caps: caps as boolean[] | null };
}

test('everybody who is in a play is drawn: nobody stops a ball without being seen', () => {
  for (const l of LEVELS) {
    expect(l.foes?.length ?? 0, `play ${l.id}`).toBeLessThanOrEqual(FOES);
    expect(l.mates?.length ?? 0, `play ${l.id}`).toBeLessThanOrEqual(MATES);
  }
});

test('the tyre that swings comes to both sides and stays inside the goal, and a giant stops what goes over the others', () => {
  for (const l of LEVELS.filter((one) => one.swing)) {
    const m = new Match(l);
    let [least, most] = [9, -9];
    for (let i = 0; i < 1200; i++) {
      m.step(1 / 120);
      least = Math.min(least, m.tyre!.x);
      most = Math.max(most, m.tyre!.x);
    }
    expect(most - least, `play ${l.id}`).toBeGreaterThan(l.swing! * 1.9);
    expect(Math.max(-least, most), `play ${l.id}`).toBeLessThan(2.5 - 0.62);
  }
  const over = (tall: number) => shoot({ ...LEVELS[0], id: 1, foes: [{ at: [0.2, 8], tall }] }, [-0.24, 1.9, 0, 17]).end;
  expect(over(0.7)).toBe('goal');
  expect(over(1.36)).toBe('blocked');
});

test('those who go after the ball come nearer at each touch, wait for whoever takes their time, and take it from who keeps it', () => {
  const l = LEVELS.find((one) => one.foes?.some((f) => f.hunts))!;
  const end: string[] = [];
  const m = new Match(l, (e) => void (e.kind === 'miss' && end.push(e.why)));
  const far = () => Math.min(...m.bodies.filter((b) => b.kind === 'foe').map((b) => b.at.distanceTo(m.ball.p)));
  const pass = (n: number) => {
    m.play(settle(makePath(m.ball.p, m.soon(m.mates().find((o) => o.n === n)!, 0.75, new Vector3()).setY(R), arc(0.4), 14, 'pass', n)));
    for (let i = 0; i < 900 && (m.phase as string) !== 'aim' && m.phase !== 'after'; i++) m.step(1 / 120);
    for (let i = 0; i < 120; i++) m.step(1 / 120);
  };
  const first = far();
  for (let i = 0; i < 1200; i++) m.step(1 / 120);
  expect(far()).toBeCloseTo(first, 5);
  pass(1);
  const near = far();
  expect(near).toBeLessThan(first - 4);
  // Out of breath, they stay where they are for as long as somebody draws.
  for (let i = 0; i < 3600; i++) m.step(1 / 120);
  expect(far()).toBeCloseTo(near, 5);
  expect(end).toEqual([]);
  pass(0);
  if (!end.length) pass(1);
  expect(end).toEqual(['stolen']);
});

test('a slow pass gets to whoever is free as well as a quick one, among those who go after the ball', () => {
  const l = LEVELS.find((one) => one.foes?.some((f) => f.hunts))!;
  for (const speed of [11.5, 14, 17]) {
    let there = 0;
    const bends = [-1.5, -1, -0.5, 0, 0.5, 1, 1.5];
    for (const bend of bends) {
      let end = '';
      const m = new Match(l, (e) => void (e.kind === 'miss' && (end = e.why)));
      for (const [n, a] of [
        [1, 0.3],
        [2, bend],
      ]) {
        const o = m.mates().find((one) => one.n === n);
        if (end || !o) break;
        const to = o.at.clone();
        for (let i = 0; i < 4; i++) m.soon(o, Math.hypot(to.x - m.ball.p.x, to.z - m.ball.p.z) / speed, to);
        m.play(settle(makePath(m.ball.p, to.setY(R), arc(a), speed, 'pass', n)));
        for (let i = 0; i < 900 && (m.phase as string) !== 'aim' && !end; i++) m.step(1 / 120);
        for (let i = 0; i < 120 && !end; i++) m.step(1 / 120);
      }
      if (!end && m.passes === 2) there++;
    }
    expect(there / bends.length, `at ${speed}`).toBeGreaterThan(0.5);
  }
});

test('a wide bend into the other side is met off the post, and there are three ways past it', () => {
  // The keeper of the second play, the worst there is, with nobody in the way.
  const l: Level = { ...LEVELS[1], id: 2 };
  const all = (x: number, y: number, bend: number) => [19, 23, 28].map((speed) => shoot(l, [x, y, bend, speed]).end);
  for (const s of [1, -1]) {
    // `arc` goes out to the right with more than nothing: a ball for the left.
    expect(all(-2 * s, 1.1, 2.7 * s)).toEqual(['spring', 'spring', 'spring']);
    // Along the ground, under the jump.
    expect(all(-2 * s, 0.3, 2.7 * s)).toEqual(['goal', 'goal', 'goal']);
    // In by the same post that it went out by.
    expect(all(2 * s, 1.1, 2.7 * s)).not.toContain('spring');
    // With less of a bend.
    expect(all(-2.1 * s, 1.1, 1.6 * s)).not.toContain('spring');
  }
  const { m } = shoot(l, [-2, 1.1, 2.7, 19]);
  expect(m.keeper!.dive!.post).toBeDefined();
});

test('every play has a goal in it, and none of the later ones gives it away', () => {
  for (const l of LEVELS) {
    const shots = [...SHOTS, ...extra(l)];
    const goals = shots.filter((s) => shoot(l, s).end === 'goal').length / shots.length;
    expect(goals, `play ${l.id}`).toBeGreaterThan(0.15);
    if (l.id > 4) expect(goals, `play ${l.id}`).toBeLessThan(0.9);
  }
});

test('who draws slowly and aims at a corner gets a goal in the first plays, and still has a chance in the last', () => {
  // Most people take their time over the line: it must not be what loses them the play.
  const corners = [-2.2, -1.9, 1.9, 2.2].flatMap((x) =>
    [0.3, 0.9, 1.6, 1.8].flatMap((y) => [-2, -1, 0, 1, 2].map((b): Shot => [x, y, b, SHOT.slow])),
  );
  const share = (l: Level) => corners.filter((s) => shoot(l, s).end === 'goal').length / corners.length;
  const least: Record<number, number> = { 1: 1, 2: 0.8, 3: 0.4, 4: 1, 5: 0.75, 6: 0.55 };
  for (const l of LEVELS) expect(share(l), `play ${l.id}`).toBeGreaterThanOrEqual(least[l.id] ?? 0.1);
  expect(share(LEVELS[1])).toBeGreaterThan(share(LEVELS[LEVELS.length - 1]));
});

test('the three caps of a play can be had, all of them', () => {
  for (const l of LEVELS) {
    const all = [...extra(l), ...SHOTS].some((s) =>
      [0, 1.3, 2.6].some((w) => shoot(l, s, l.goats || l.foes?.some((f) => f.walk) ? w : 0).caps?.every(Boolean)),
    );
    expect(all, `play ${l.id}`).toBe(true);
  }
});

test('whoever gets a goal in a message sees the same goal', () => {
  for (const l of LEVELS) {
    const s = SHOTS.find((one) => shoot(l, one).end === 'goal')!;
    const { m, caps } = shoot(l, s);
    const got = unpack(JSON.parse(JSON.stringify(pack(l, caps!.filter(Boolean).length, m.drawn))))!;
    expect(got.level).toBe(l);
    const again: boolean[][] = [];
    const r = new Match(got.level, (e) => {
      if (e.kind === 'goal') again.push(e.caps);
    });
    r.script = cues(got.lines);
    // On a phone that draws at another pace.
    while (r.ticks < m.ticks) r.step(Math.min(1 / 47, (m.ticks - r.ticks) / 120));
    expect(again, `play ${l.id}`).toEqual([caps!]);
    expect(r.ball.p.distanceTo(m.ball.p)).toBeLessThan(0.001);
  }
});

test('a message that is not a goal is not opened', () => {
  const { m } = shoot(LEVELS[0], [0, 1, 0, 24]);
  const good = pack(LEVELS[0], 1, m.drawn);
  expect(unpack(good)).not.toBeNull();
  const line = good.lines[0];
  for (const bad of [
    null,
    undefined,
    7,
    'goal',
    [],
    {},
    { ...good, v: 2 },
    { ...good, play: 99 },
    { ...good, play: '1' },
    { ...good, lines: [] },
    { ...good, lines: 'x' },
    { ...good, lines: Array(21).fill(line) },
    { ...good, lines: [null] },
    { ...good, lines: [{ ...line, t: -1 }] },
    { ...good, lines: [{ ...line, t: 1e9 }] },
    { ...good, lines: [{ ...line, k: 'rocket' }] },
    { ...good, lines: [{ ...line, b: [0, 1] }] },
    { ...good, lines: [{ ...line, b: [0, Infinity, 0] }] },
    { ...good, lines: [{ ...line, s: 1e6 }] },
    { ...good, lines: [{ ...line, l: 'A'.repeat(4000) }] },
  ])
    expect(unpack(bad), JSON.stringify(bad)?.slice(0, 80)).toBeNull();
  expect(unpack({ ...good, caps: 40 })!.caps).toBe(2);
  // Letters that are no base64 make a straight line, not an error.
  const odd = unpack({ ...good, lines: [{ ...line, l: '%%%' }] })!;
  expect(() => (cues(odd.lines)[0].path as (from: Vector3) => unknown)(new Vector3(0, R, 12))).not.toThrow();
});

test('a message that would leave the play hanging is not opened, and one that ends is', () => {
  const { m } = shoot(LEVELS[0], [0, 1, 0, 24]);
  const [line] = pack(LEVELS[0], 1, m.drawn).lines;
  const send = (play: number, ...lines: object[]) => unpack({ v: 1, play, caps: 3, lines });
  const pass = { ...line, k: 'pass', to: 1, b: [1500, 145, 11500], s: 1400 };
  // A pass and nothing after it.
  expect(send(5, pass)).toBeNull();
  // Nobody has that number, and the ball rolls in: there was never a shot.
  for (const got of [send(1, { ...line, k: 'pass', to: 99, b: [0, 145, 1000] }), send(1, { ...line, b: [600, 145, 13000] })])
    if (got) {
      const r = new Match(got.level);
      r.script = cues(got.lines);
      for (let i = 0; i < 6000 && r.phase !== 'after'; i++) r.step(1 / 120);
      expect(r.phase).toBe('after');
      expect(Number.isFinite(r.ball.p.length() + r.me.yaw)).toBe(true);
    }
  // The caps are those of the goal that is in the message, and not the ones it claims.
  const low = LEVELS[0];
  const { m: plain, caps } = shoot(low, [0, 0.35, 0, 18]);
  expect(caps).toEqual([true, true, false]);
  expect(unpack(pack(low, 3, plain.drawn))!.caps).toBe(2);
  expect(unpack(pack(low, 1, plain.drawn))!.caps).toBe(1);
});

test('a goal after many passes can be opened too', () => {
  // With nobody in the way, as when they are left behind.
  const l: Level = { ...LEVELS[4], foes: [], id: 5 };
  let end = '';
  const m = new Match(l, (e) => {
    if (e.kind === 'goal') end = 'goal';
    else if (e.kind === 'miss') end = e.why;
  });
  for (let n = 0; n < 9 && !end; n++) {
    const to = m.mates()[0];
    m.play(settle(makePath(m.ball.p, m.soon(to, 0.75, new Vector3()).setY(R), arc(n ? 0 : 0.6), 14, 'pass', to.n)));
    for (let i = 0; i < 600 && m.phase !== 'aim' && !end; i++) m.step(1 / 120);
  }
  expect(m.passes).toBe(9);
  m.play(settle(makePath(m.ball.p, new Vector3(2, 0.4, 0), arc(0), 24, 'shot')));
  const sent = JSON.parse(JSON.stringify(pack(l, 1, m.drawn)));
  // In the real play one of them is stopped, and that is an end too.
  expect(unpack(sent)?.lines.length).toBe(10);
});

test('a goal fits in a message, with every pass there may be', () => {
  const { m } = shoot(LEVELS[0], [0, 1, 0, 24]);
  const most = Array(PASSES + 1).fill({ at: 72000, path: { ...m.drawn[0].path, kind: 'pass' } });
  expect(JSON.stringify(pack(LEVELS[0], 3, most)).length).toBeLessThan(4096);
});

test('whoever the ball can go to is in the picture, on every phone', () => {
  const eye = new PerspectiveCamera(54, 1, 0.1, 100);
  for (const [w, h] of [
    [390, 844],
    [360, 640],
    [412, 915],
    [820, 1180],
    [1280, 800],
    [844, 390],
  ])
    for (const l of LEVELS) {
      const m = new Match(l);
      for (let turn = 0; turn <= (l.mates?.length ?? 0); turn++) {
        const { pos, look, fov } = stand(m, w / h);
        Object.assign(eye, { fov, aspect: w / h });
        eye.updateProjectionMatrix();
        eye.position.copy(pos);
        eye.lookAt(look);
        eye.updateMatrixWorld();
        const seen = (p: Vector3, edge: number, what: string) => {
          const q = p.clone().project(eye);
          const where = `play ${l.id}, turn ${turn}, ${w}x${h}: ${what}`;
          expect(Math.abs(q.x), where).toBeLessThan(edge);
          expect(Math.abs(q.y), where).toBeLessThan(edge);
        };
        if (m.passes === 0) seen(m.me.at.clone().setY(1.2), 0.85, 'whoever shoots');
        // All of the ball, and the middle of the goal.
        seen(m.ball.p.clone().setY(0), 0.97, 'the ball');
        seen(new Vector3(0, 1, 0), 0.97, 'the goal');
        const next = m.mates().filter((o) => o.at.z < m.ball.p.z);
        for (const o of next) {
          seen(o.at.clone().setY(0.9), 0.93, `mate ${o.n}`);
          seen(m.soon(o, 0.8, new Vector3()).setY(0.9), 0.93, `mate ${o.n}, by then`);
        }
        if (!next.length) break;
        const to = next.sort((a, b) => b.at.z - a.at.z)[0];
        m.play(settle(makePath(m.ball.p, m.soon(to, 0.75, new Vector3()).setY(R), arc(0.6), 14, 'pass', to.n)));
        for (let i = 0; i < 900 && m.phase !== 'aim' && m.phase !== 'after'; i++) m.step(1 / 120);
        if (m.phase !== 'aim') break;
      }
    }
});

test('a goal fits in a message', () => {
  const l = LEVELS.reduce((a, b) => ((b.mates?.length ?? 0) > (a.mates?.length ?? 0) ? b : a));
  const { m } = shoot(
    l,
    SHOTS.find((s) => shoot(l, s).end === 'goal')!,
  );
  expect(JSON.stringify({ ...pack(l, 3, m.drawn), line: thread(m.shot!) }).length).toBeLessThan(3000);
});

test('the line on the card starts at the ball, ends in the goal and stays in the picture', () => {
  const starts = new Set<string>();
  for (const [x, y, bend] of [
    [-2.2, 1.8, -5],
    [2.2, 0.3, 5],
    [0, 1, 0],
  ]) {
    const line = thread(makePath(new Vector3(6, R, 9), new Vector3(x, y, 0), arc(bend), 24, 'shot'));
    starts.add(JSON.stringify(line[0]));
    expect(line.length).toBeLessThanOrEqual(64);
    for (const [a, b] of line) {
      expect(a).toBeWithin(60, 941);
      expect(b).toBeWithin(300, 850);
    }
    const [ex, ey] = line[line.length - 1];
    expect(Math.sign(ex - 480)).toBe(Math.sign(x) || Math.sign(ex - 480));
    expect(ey).toBeWithin(400, 530);
  }
  expect(starts.size).toBe(1);
});
