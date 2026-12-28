import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { BufferGeometry } from 'three';
import { expect, setDefaultTimeout, test } from 'bun:test';
import type { BufferAttribute } from 'three';
import { readWorld } from '../src/format';
import { BEARDS, BOTTOMS, BUILDS, EARRINGS, GLASSES, FACES, HAIRS, lookFor, readLook, SHOES, TOPS, WEARS, writeLook } from '../src/look';
import type { Chosen, Made, Option, Piece, Solid } from '../src/piece';
import { PIECES } from '../src/pieces/index';
import { IS, makeBody } from '../src/seen/body';
import { looksAt } from './heads';
import { bodiesOf, ROOM, WHOLE } from '../src/seen/people';
import { LONGER, NEAR, SMALL } from '../src/seen/things';
import { fewer } from '../src/seen/fewer';

// Every piece is made here with every option that it has, and a busy machine takes its time.
setDefaultTimeout(120_000);

const all = Object.values(PIECES);
const plain = (p: Piece): Chosen => Object.fromEntries(Object.entries(p.options ?? {}).map(([k, o]) => [k, o.start]));
/** Each option at its ends, one at a time. */
function* chosen(p: Piece): Generator<Chosen> {
  yield plain(p);
  for (const [k, o] of Object.entries(p.options ?? {}) as [string, Option][]) {
    const values = o.kind === 'number' ? [o.min, o.max] : o.kind === 'one' ? o.of.map((x) => x.id) : o.kind === 'yes' ? [true, false] : ['', 'ÁGUA 24H! ção', 'W'.repeat(o.most)];
    for (const v of values) yield { ...plain(p), [k]: v };
  }
}
function bounds(made: Made) {
  const [lo, hi] = [
    [1e9, 1e9, 1e9],
    [-1e9, -1e9, -1e9],
  ];
  for (const { shape } of made.parts) {
    const p = shape.getAttribute('position').array;
    for (let i = 0; i < p.length; i++) {
      lo[i % 3] = Math.min(lo[i % 3], p[i]);
      hi[i % 3] = Math.max(hi[i % 3], p[i]);
    }
  }
  return { lo, hi };
}
const triangles = (made: Made) => made.parts.reduce((n, p) => n + p.shape.getIndex()!.count / 3, 0);

test('there are more than a hundred pieces, each with an id of its own and names in both languages', () => {
  expect(all.length).toBeGreaterThan(100);
  for (const [id, p] of Object.entries(PIECES)) {
    expect(p.id).toBe(id);
    expect(id).toMatch(/^[a-z]+(\.[a-z]+)?$/);
    for (const name of [p.name.pt, p.name.en]) expect(name.trim().length).toBeGreaterThan(1);
    expect(p.words?.split(' ').length ?? 0).toBeGreaterThan(3);
    expect(p.size.every((v) => v > 0)).toBe(true);
  }
  expect(new Set(all.map((p) => p.name.pt)).size).toBe(all.length);
  expect(new Set(all.map((p) => p.name.en)).size).toBe(all.length);
});

test('every piece can be made with every option, near and far, and all of its numbers are numbers', () => {
  for (const p of all)
    for (const c of chosen(p))
      for (const detail of [1, 0] as const) {
        const made = p.make(c, detail);
        const what = `${p.id} ${JSON.stringify(c)} ${detail}`;
        expect(made.parts.length, what).toBeGreaterThan(0);
        for (const { shape } of made.parts) {
          const points = shape.getAttribute('position');
          expect(points.array.every(Number.isFinite), what).toBe(true);
          expect((shape.getIndex() as BufferAttribute).array.every((i) => i < points.count), what).toBe(true);
          for (const name of ['normal', 'color', 'more']) expect(shape.getAttribute(name).count, `${what} ${name}`).toBe(points.count);
        }
      }
});

test('from far away every piece has fewer triangles, and none is heavier than it may be', () => {
  for (const p of all) {
    const [near, far] = [triangles(p.make(plain(p), 1)), triangles(p.make(plain(p), 0))];
    expect(far, p.id).toBeLessThanOrEqual(near);
    expect(near, p.id).toBeLessThan(12000);
    expect(far, p.id).toBeLessThan(6200);
  }
});

test('what is round is round, also in the shape that takes the place of the first one', () => {
  // On a phone 800 points high something of one metre is this large from one metre away.
  const LENS = 727;
  const id = ['coin', 'pad.round', 'button.floor', 'cup', 'ball.foot', 'hoop', 'drum', 'barrel', 'table', 'gate.check', 'fan', 'log.roll'];
  for (const p of id.map((k) => PIECES[k])) {
    const points = (detail: 0 | 1) => p.make(plain(p), detail).parts.map((q) => q.shape.getAttribute('position').array);
    const [near, far] = [points(1), points(0)];
    const r = Math.hypot(...p.size) / 2;
    let worst = 0;
    for (const [a, b] of [[0, 2], [0, 1], [2, 1]])
      for (let t = 0; t < 72; t++) {
        const [c, s] = [Math.cos((t * Math.PI) / 36), Math.sin((t * Math.PI) / 36)];
        const reaches = (all: ArrayLike<number>[]) => all.reduce((m, q) => {
          for (let i = 0; i < q.length; i += 3) m = Math.max(m, q[i + a] * c + q[i + b] * s);
          return m;
        }, -Infinity);
        worst = Math.max(worst, reaches(near) - reaches(far));
      }
    // On the weakest phone, where the change comes first.
    const away = NEAR[0][0] * r * (r < SMALL ? LONGER[0] : 1);
    expect((worst / away) * LENS, `${p.id} loses so many points of its outline`).toBeLessThan(5);
  }
});

test('a piece is as large as it says', () => {
  // These go down into the ground, and are measured from there up.
  const deep = ['rock.arch', 'waterfall', 'post.wires'];
  for (const p of all) {
    // Of a gust there are only the places of its mist, and it is as large as where it blows.
    if (p.id === 'gust') continue;
    const { lo, hi } = bounds(p.make(plain(p), 1));
    // What hangs or floats is measured whole, and what stands from the ground.
    const low = (lo[1] < -0.6 && !deep.includes(p.id)) || hi[1] <= 0.1 ? lo[1] : 0;
    [hi[0] - lo[0], hi[1] - low, hi[2] - lo[2]].forEach((v, k) => expect(Math.abs(v - p.size[k]), `${p.id} ${'xyz'[k]} is ${v.toFixed(2)}`).toBeLessThan(Math.max(0.2, p.size[k] * 0.1)));
  }
});

/** The outermost places of something solid, as far as this test needs them. */
function reach(s: Solid): number[][] {
  if (s.kind === 'hull' || s.kind === 'mesh') return Array.from({ length: s.points.length / 3 }, (_, i) => [s.points[i * 3], s.points[i * 3 + 1], s.points[i * 3 + 2]]);
  const [x, y, z] = s.at ?? [0, 0, 0];
  if (s.kind === 'ball') return [[x, y + s.r, z], [x, y - s.r, z], [x + s.r, y, z], [x - s.r, y, z], [x, y, z + s.r], [x, y, z - s.r]];
  if (s.kind === 'box') return [[x, y, z]];
  return s.kind === 'post' && s.tilt ? [[x, y, z]] : [[x, y, z], [x, y + s.high, z]];
}
test('what can be touched is where the piece is seen', () => {
  for (const p of all)
    for (const c of chosen(p)) {
      const made = p.make(c, 1);
      const { lo, hi } = bounds(made);
      for (const s of made.solid)
        for (const at of reach(s))
          at.forEach((v, k) => {
            expect(Number.isFinite(v), p.id).toBe(true);
            expect(v, `${p.id} ${s.kind} ${'xyz'[k]}`).toBeGreaterThan(lo[k] - 0.6);
            expect(v, `${p.id} ${s.kind} ${'xyz'[k]}`).toBeLessThan(hi[k] + 0.6);
          });
    }
});

test('what a piece does from the beginning is what a world may write', () => {
  const things = all.map((p, i) => ({ id: `t${i}`, piece: p.id, at: [0, 0, 0], ...(p.does ? { does: p.does } : {}) }));
  const { findings } = readWorld(JSON.stringify({ format: 'zwo.world', version: 1, name: 'Tudo', things }), PIECES);
  // A door, a button and a portal each wait for a name that only whoever builds can give them.
  const odd = findings.filter((f) => !/"(button\.floor|portal)"|does\.(send|button)/.test(`${f.path} ${f.message.en}`));
  expect(odd.map((f) => `${f.rule} ${f.path} ${f.message.en}`)).toEqual([]);
});

test('whoever sits or drives has a place for it', () => {
  for (const p of all) {
    if (!p.does || !('rides' in p.does)) continue;
    const { seats, kind } = p.does.rides as { seats: number; kind: string };
    const spots = p.make(plain(p), 1).spots ?? {};
    const places = Object.keys(spots).filter((k) => k === 'driver' || k === 'hold' || k.startsWith('seat'));
    expect(places.length, p.id).toBe(seats);
    expect(places, p.id).toContain(kind === 'kite' ? 'hold' : 'driver');
  }
});

test('with fewer points a thing is still where it was, and as large', () => {
  for (const p of all) {
    const far = p.make(plain(p), 0);
    for (const { shape } of far.parts) {
      if (shape.getAttribute('cut')) continue;
      shape.computeBoundingSphere();
      const r = shape.boundingSphere!.radius;
      const few = fewer(shape, r * 0.1);
      expect(few.getIndex()!.count, p.id).toBeLessThanOrEqual(shape.getIndex()!.count);
      if (!few.getIndex()!.count) continue;
      few.computeBoundingSphere();
      expect(Math.abs(few.boundingSphere!.radius - r), p.id).toBeLessThan(r * 0.25);
      expect(few.getAttribute('position').array.every(Number.isFinite), p.id).toBe(true);
    }
  }
});

test('a look is written in a few letters and comes back the same', () => {
  for (let k = 0; k < 200; k++) {
    const look = lookFor(`somebody ${k}`);
    const text = writeLook(look);
    expect(text.length).toBeLessThan(60);
    expect(readLook(text)).toEqual(look);
    expect(lookFor(`somebody ${k}`)).toEqual(look);
  }
  for (const odd of ['', 'x', null, 7, '1.s99h99', '1.s2h3k1f0t2b1o0w0.zzz.FFB90F', '9'.repeat(5000)]) {
    const look = readLook(odd);
    expect(readLook(writeLook(look))).toEqual(look);
  }
});

test('what came later is said only by those who have it, and glasses are no longer in the place of a hat', () => {
  const old = '1.s2h3k1f0t2b1o0w5n10.D9553F.F1E7D2';
  expect(readLook(old)).toMatchObject({ glasses: 1, wear: 0 });
  expect(writeLook(readLook(old))).toBe('1.s2h3k1f0t2b1o0w0n10e1.D9553F.F1E7D2');
  // A text from before says nothing of a beard, whoever the rest is taken from.
  const or = { ...readLook(''), beard: 4, build: 2 };
  expect(readLook('1.s2h3.D9553F.F1E7D2', or)).not.toHaveProperty('beard');
  expect(writeLook({ ...readLook(''), glasses: 2, wear: 1, beard: 0 })).toMatch(/w1e2\./);
  // Who never chose is the same person as before, and has no beard.
  expect(writeLook(lookFor('id7'))).toBe('1.s0h18k0f0t11b0o3w0n20.DC7533.21374E');
  for (let k = 0; k < 300; k++) expect(lookFor(`id${k}`).beard ?? lookFor(`id${k}`).build ?? lookFor(`id${k}`).gender ?? 0).toBe(0);
  // Nor does anybody say of them what they are. Whoever said it has it at the end, and a text without it is of nobody who did.
  expect(writeLook({ ...readLook(old), gender: 2 })).toBe('1.s2h3k1f0t2b1o0w0n10e1g2.D9553F.F1E7D2');
  expect(readLook('1.s2h3g3.D9553F.F1E7D2').gender).toBe(3);
  expect(readLook(old, { ...readLook(''), gender: 1 })).not.toHaveProperty('gender');
});

test('a beard leaves the mouth free, and a hijab the whole face', () => {
  const mouth = [-0.03, 0, 0.03].flatMap((x) => [-0.121, -0.13].map((y) => ({ az: (Math.asin(x / 0.19) * 180) / Math.PI, el: (Math.asin(y / 0.232) * 180) / Math.PI })));
  const eyes = [-0.086, 0.086].map((x) => ({ az: (Math.asin(x / 0.216) * 180) / Math.PI, el: 0 }));
  const free = (more: object) => {
    const [whole] = bodiesOf({ ...readLook(''), ...more });
    return looksAt(whole, [...mouth, ...eyes]).every((hit) => hit?.is === IS.face);
  };
  for (const beard of BEARDS.keys()) expect(free({ beard }), BEARDS[beard].en).toBe(true);
  expect(free({ wear: 17 })).toBe(true);
});

const sizeOf = (g: BufferGeometry) => [g.getAttribute('position').count, g.getIndex()!.count];

test('every body fits in the room that it is given, whatever it wears, and all at once', () => {
  const lists = { hair: HAIRS, top: TOPS, bottom: BOTTOMS, shoes: SHOES, wear: WEARS, face: FACES, glasses: GLASSES, beard: BEARDS, earrings: EARRINGS, build: BUILDS };
  const plainLook = readLook('');
  for (const detail of [1, 0] as const) {
    const most = detail ? [WHOLE.points, WHOLE.corners] : [ROOM.farPoints, ROOM.farCorners];
    const of = (more: object, what: string) => {
      const g = makeBody({ ...plainLook, ...more }, detail);
      expect(g.getAttribute('position').array.every(Number.isFinite), what).toBe(true);
      return sizeOf(g);
    };
    for (const [part, list] of Object.entries(lists)) list.forEach((_, i) => of({ [part]: i }, `${part} ${i} ${detail}`));
    // What is on the head does not change what is under it, so the largest of each, together, is the largest of all.
    const none = of({}, 'nobody');
    const largest = (all: object[]) => all.map((l) => of(l, JSON.stringify(l))).reduce((a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1])]);
    const head = largest(HAIRS.flatMap((_, hair) => WEARS.map((_, wear) => ({ hair, wear }))));
    const rest = largest(TOPS.flatMap((_, top) => BOTTOMS.map((_, bottom) => ({ top, bottom, shoes: 4 }))));
    const shoes = largest(SHOES.map((_, i) => ({ shoes: i })));
    const boots = of({ shoes: 4 }, 'boots');
    const more = [{ glasses: 1 }, { beard: 5 }, { earrings: 3 }].map((l) => of(l, JSON.stringify(l))).reduce((a, b) => [a[0] + b[0] - none[0], a[1] + b[1] - none[1]], [0, 0]);
    for (const k of [0, 1]) expect(more[k] + head[k] + rest[k] + Math.max(0, shoes[k] - boots[k]) - none[k], `${detail} ${k}`).toBeLessThanOrEqual(most[k]);
  }
}, 120_000);

test('a print goes round the back of somebody as it does in front, from any distance', () => {
  // Where it ends and begins again, a triangle with both ends has all of the print in it: a stripe of another colour.
  for (const top of [1, 5, 8, 13]) {
    const [near, far, mid, small] = bodiesOf(readLook(`1.s2h1k5f0t${top}b8o0w0.E0582B.202030`));
    for (const [level, g] of [near, far, mid, small].entries()) {
      const [uv, at, i] = [g.getAttribute('uv'), g.getAttribute('position'), g.getIndex()!];
      let bad = 0;
      for (let k = 0; k < i.count; k += 3) {
        const v = [0, 1, 2].map((e) => i.getX(k + e));
        if (v.some((q) => at.getY(q) > 1)) continue;
        const wide = Math.max(...v.map((q) => uv.getX(q))) - Math.min(...v.map((q) => uv.getX(q)));
        const long = Math.max(...v.map((q) => Math.hypot(at.getX(q) - at.getX(v[0]), at.getZ(q) - at.getZ(v[0]))));
        if (wide > 0.45 && long < 0.25) bad++;
      }
      expect(bad, `top ${top}, size ${level}`).toBeLessThanOrEqual(1);
    }
  }
});

test('the four sizes of whoever wears the most fit too, and nothing that somebody else sends is too much', () => {
  for (const text of ['1.s1h11k0f0t9b8o4w3n1.0587AC.F6D56B', '1.s1h9k0f0t13b8o4w4n1.0587AC.F6D56B', '1.s1h7k0f0t8b9o6w5n1.0587AC.F6D56B', '1.s1h11k0f0t13b8o6w12n1.0587AC.F6D56B', '1.s1h12k0f0t9b8o4w14n1e1m5j3c2.0587AC.F6D56B']) {
    const all = bodiesOf(readLook(text)).map(sizeOf);
    const room = [[ROOM.points, ROOM.corners], [ROOM.farPoints, ROOM.farCorners], [ROOM.midPoints, ROOM.midCorners], [ROOM.smallPoints, ROOM.smallCorners]];
    all.forEach(([p, c], i) => {
      expect(p, `${text} ${i}`).toBeGreaterThan(100);
      expect(p, `${text} ${i}`).toBeLessThanOrEqual(room[i][0]);
      expect(c, `${text} ${i}`).toBeLessThanOrEqual(room[i][1]);
    });
  }
}, 60_000);

test('the contract and the first page say how many pieces there are', () => {
  for (const file of ['../README.md', '../../../docs/tech/worlds.md']) expect(readFileSync(path.join(import.meta.dirname, file), 'utf8').replace(/\s+/g, ' ')).toContain(`The kit has ${all.length} `);
});
