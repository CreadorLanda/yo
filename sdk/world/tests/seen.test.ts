import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Matrix4, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';
import { readWorld, type Land } from '../src/format';
import { heightOf, surface } from '../src/land';
import type { World } from '../src/index';
import { PIECES } from '../src/pieces/index';
import type { WorldLight } from '../src/seen/light';
import { Rig } from '../src/seen/rig';
import { makeThings } from '../src/seen/things';
import type { Doing, Now } from '../src/seen';
import { play } from '../src/testing/index';

const now = (doing: Doing, more: Partial<Now> = {}): Now => ({ at: new Vector3(), turn: 0, doing, speed: 0, rise: 0, ...more });

test('a body stays whole at any number of pictures a second, whatever it does', () => {
  for (const fps of [10, 20, 30, 60, 144])
    for (const doing of ['stand', 'walk', 'run', 'jump', 'fall', 'swim', 'climb', 'sit', 'ride', 'out'] as Doing[]) {
      const rig = new Rig(0.4);
      const it = now(doing, { speed: doing === 'run' ? 6.2 : doing === 'walk' ? 2.6 : 0 });
      for (let k = 0; k < fps * 3; k++) {
        it.at.z += it.speed / fps;
        // And every second it is somewhere else, looking the other way.
        if (k % fps === fps - 1) {
          it.at.x += 40;
          it.turn += 170;
        }
        rig.update(1 / fps, it);
        const top = Math.hypot(rig.top[0] - it.at.x, rig.top[1] - it.at.y, rig.top[2] - it.at.z);
        if (!(top < 3)) throw new Error(`${doing} at ${fps}: the head is ${top} m away after ${k} pictures`);
      }
      expect(Array.from(rig.out).every(Number.isFinite)).toBe(true);
    }
});

test('a foot that is on the ground does not slide', () => {
  for (const [doing, speed] of [
    ['walk', 2.6],
    ['run', 6.2],
  ] as const) {
    const rig = new Rig(0.4);
    const it = now(doing, { speed });
    let [slid, held] = [0, 0];
    const last: ([number, number, number] | null)[] = [null, null];
    for (let k = 0; k < 60 * 4; k++) {
      it.at.z += speed / 60;
      rig.update(1 / 60, it);
      for (const i of [0, 1]) {
        const f = [...rig.feetAt(i)] as [number, number, number];
        const was = last[i];
        if (k > 60 && was && f[1] < 0.004 && was[1] < 0.004) {
          held++;
          slid = Math.max(slid, Math.hypot(f[0] - was[0], f[2] - was[2]));
        }
        last[i] = f;
      }
    }
    expect(held).toBeGreaterThan(20);
    expect(slid).toBeLessThan((speed / 60) * 0.5);
  }
});

test('feet stay on what goes up and down, also with few pictures a second, and come down to it after a drop', () => {
  const lift = (y: (t: number) => number, fps: number, doing: Doing = 'stand', speed = 0) => {
    const rig = new Rig(0.3);
    const it = now(doing, { speed });
    let worst = 0;
    for (let k = 0; k < fps * 4; k++) {
      it.at.z += speed / fps;
      it.at.y = y(k / fps);
      rig.update(1 / fps, it);
      // Of the two, the one that is lower stands. A foot that takes a step is in the air for good reason.
      if (k > fps / 2) worst = Math.max(worst, ...(speed ? [Math.min(...[0, 1].map((i) => rig.feetAt(i)[1])) - it.at.y] : [0, 1].map((i) => rig.feetAt(i)[1] - it.at.y)).map(Math.abs));
    }
    return worst;
  };
  for (const fps of [60, 20, 5]) {
    expect(lift((t) => t * 1.3, fps), `up at ${fps}`).toBeLessThan(0.05);
    expect(lift((t) => -t * 1.3, fps), `down at ${fps}`).toBeLessThan(0.05);
    expect(lift((t) => (t < 0.1 ? 0.2 : 0), fps), `after a drop at ${fps}`).toBeLessThan(0.05);
  }
  expect(lift((t) => t * 1.3, 60, 'walk', 2.6)).toBeLessThan(0.21);
  expect(lift((t) => -t * 1.3, 60, 'walk', 2.6)).toBeLessThan(0.21);
});

const bumpy = (cells: number, side = 40): Land => ({
  side,
  cells,
  heights: Float32Array.from({ length: (cells + 1) ** 2 }, (_, i) => Math.sin(i * 1.7) * 2 + Math.cos((i / (cells + 1)) * 0.9)),
  paint: new Uint8Array((cells + 1) ** 2),
  water: 0,
  beyond: 'sea',
});
test('the ground goes through every height of the file, and never beyond the highest and the lowest', () => {
  for (const cells of [8, 20, 40]) {
    const land = bumpy(cells);
    const s = surface(land);
    const [lo, hi] = [Math.min(...land.heights), Math.max(...land.heights)];
    for (let j = 0; j <= cells; j++)
      for (let i = 0; i <= cells; i++) {
        const [x, z] = [(i / cells - 0.5) * land.side, (j / cells - 0.5) * land.side];
        expect(heightOf(s, x, z)).toBeCloseTo(land.heights[j * (cells + 1) + i], 2);
      }
    for (let k = 0; k < 500; k++) {
      const h = heightOf(s, Math.sin(k * 7) * 19.9, Math.cos(k * 3) * 19.9);
      expect(h).toBeGreaterThanOrEqual(lo - 0.01);
      expect(h).toBeLessThanOrEqual(hi + 0.01);
    }
  }
});

const file = readFileSync(path.join(import.meta.dirname, '../worlds/largo.world.json'), 'utf8');
test('the Largo is a world without a fault, and everybody appears on its ground', () => {
  const { world, findings } = readWorld(file, PIECES);
  expect(findings.map((f) => `${f.rule} ${f.path} ${f.message.en}`)).toEqual([]);
  expect(world.things.length).toBeGreaterThan(150);
  const s = surface(world.land!);
  for (const { at } of world.starts) expect(Math.abs(heightOf(s, at[0], at[2]) - at[1])).toBeLessThan(0.1);
  // Boats are where there is water under them, and the other things are not under the ground.
  for (const t of world.things) {
    const h = heightOf(s, t.at[0], t.at[2]);
    if (t.piece === 'boat.small') expect(h).toBeLessThan(-0.7);
    if (!['boat', 'lily', 'rock', 'bridge'].includes(t.piece.split('.')[0])) expect(t.at[1], `${t.id} ${t.piece}`).toBeGreaterThan(h - 0.3);
  }
});

test('somebody climbs all the way up the islands, one jump after the other, and takes the cup', async () => {
  const json = JSON.parse(file) as { things: { id: string; piece: string; at: [number, number, number] }[] };
  let world!: World;
  const { phones, wait } = await play(async ({ open }) => {
    world = await open(json);
  }, ['Yara']);
  const [yara] = phones;
  // What one stands on, in the order in which it is written, and how far from its middle there is something of it.
  const wide: Record<string, number> = { 'pad.round': 1.3, 'pad.cloud': 1.2, 'island.wide': 4.2, 'pad.spring': 0.8, 'island.long': 1.8 };
  const steps = json.things.filter((t) => t.piece in wide);
  // Pads move, so it is where they are now that counts.
  const where = (id: string) => world.things.find((t) => t.id === id)!.at;
  const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[2] - b[2]);
  world.me.put([-29, 9.5, 10.5], 180);
  await wait(0.6);
  let from: (typeof steps)[number] | null = null;
  for (const to of steps) {
    let there = false;
    // Whoever falls tries again from the last one, as a person does.
    for (let once = 0; once < 5 && !there; once++) {
      if (once && from) {
        const [x, y, z] = where(from.id);
        yara.stop();
        world.me.put([x, y + 0.6, z], 0);
        await wait(0.5 + once * 0.35);
      }
      // A spring throws by itself, a bridge is walked over, and everything else is jumped.
      let jumps = to.piece !== 'pad.spring' && from?.piece !== 'pad.spring' && !(from?.piece === 'island.wide' && to.piece === 'island.wide');
      for (let k = 0; k < 240 && !there; k++) {
        const [me, goal] = [yara.at, where(to.id)];
        yara.go([goal[0], goal[1], goal[2]], 'run', 0.25);
        // The edge on the side of where they go, and not the one that they came over.
        const edge = !from ? far(me, goal) < wide[to.piece] + 2.2 : far(me, where(from.id)) > wide[from.piece] * (from.piece === 'island.wide' ? 0.86 : 0.35) && far(me, goal) < far(where(from.id), goal);
        if (jumps && edge) {
          yara.jump(0.35);
          jumps = false;
        }
        await wait(1 / 30);
        const [now, on] = [yara.at, where(to.id)];
        if (now[1] < on[1] - 7) break;
        const stands = ['stand', 'walk', 'run'].includes(world.me.state) || (to.piece === 'pad.spring' && world.me.state === 'jump');
        there = stands && now[1] > on[1] - 0.25 && far(now, on) < wide[to.piece] * 1.05;
      }
    }
    if (!there) throw new Error(`nobody gets from ${from?.id ?? 'the hill'} to ${to.id} (${to.piece})`);
    from = to;
  }
  expect(steps.length).toBeGreaterThan(9);
  yara.go('cup');
  await wait(2.5);
  expect(world.me.get('moedas')).toBeGreaterThan(4);
}, 120_000);

test('what was seen through for a moment does not keep other things from being drawn', () => {
  const lamp = { move() {}, dim() {}, drop() {} };
  const light = { surface: () => new MeshBasicMaterial(), shade: () => new MeshBasicMaterial(), color: () => [1, 1, 1], lamp: () => lamp, moved() {} } as unknown as WorldLight;
  const at = (x: number, y = 0) => new Matrix4().makeTranslation(x, y, 0);
  const things = makeThings(light);
  const pad = things.add(PIECES['pad.round'], { at: at(0), moves: false });
  things.add(PIECES['tree.palm'], { at: at(5), moves: false });
  // Somebody stepped on it: it fades as it falls, and is there again.
  pad.fade(0.6);
  pad.move(at(0, -1));
  pad.fade(0);
  pad.move(at(0));
  pad.fade(0.5);
  pad.fade(1);
  for (const id of ['ball.foot', 'crate', 'car.buggy']) expect(() => things.add(PIECES[id], { at: at(3), moves: true }), id).not.toThrow();
  const camera = new PerspectiveCamera(60, 1, 0.1, 1000);
  for (const far of [60, 5, 200]) {
    camera.position.set(0, 2, far);
    camera.updateMatrixWorld();
    expect(() => things.update(1, camera), `from ${far} m`).not.toThrow();
  }
});
