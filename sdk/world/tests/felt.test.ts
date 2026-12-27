import { expect, test } from 'bun:test';
import type { World } from '../src/api';
import { PIECES } from '../src/pieces';
import { play } from '../src/testing';

/**
 * Any piece can be felt: whoever walks or jumps into what is seen of it, through it or onto it, touches it, and goes into it when
 * there is a way in. Tried on every piece of the kit, by somebody who walks, jumps and falls.
 */
const flat = { side: 60, cells: 16, water: null, beyond: 'nothing' };
type Seen = { box: readonly [readonly [number, number, number], readonly [number, number, number]] };
const boxOf = (id: string) => (PIECES[id] as unknown as Seen).box;

/** Somebody goes through the middle of it from two sides, jumping the second time, and falls on it. What was heard each time. */
async function tries(id: string, more: { ghost?: boolean; size?: number } = {}) {
  const [lo, hi] = boxOf(id).map((v) => v.map((n) => n * (more.size ?? 1)));
  const heard: string[] = [];
  let world!: World;
  const { phones: [yara], wait, close } = await play(async ({ open }) => {
    // What hangs or floats is put as low as somebody walks.
    world = await open({ format: 'zwo.world', version: 1, land: flat, starts: [{ at: [25, 0, 25] }], things: [{ piece: id, id: 'it', name: 'it', at: [0, Math.max(0, -lo[1]) + (lo[1] > 0.4 ? 0.2 - lo[1] : 0), 0], does: { take: false, send: false, hurt: false, crumble: false }, ...more }] });
    for (const event of ['touch', 'enter', 'exit'] as const) world.on(event, 'it', () => heard.push(event));
  }, ['Yara']);
  const go = async (does: () => Promise<void>) => {
    heard.length = 0;
    await does();
    yara.stop();
    yara.me.put([25, 0, 25]);
    await wait(0.4);
    return { touch: heard.filter((h) => h === 'touch').length, enter: heard.filter((h) => h === 'enter').length, exit: heard.filter((h) => h === 'exit').length };
  };
  const [mx, mz] = [(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2];
  const all = [
    await go(async () => {
      yara.me.put([mx, 0, lo[2] - 1.2], 0);
      yara.push(0);
      await wait(Math.min(4, (hi[2] - lo[2] + 2.4) / 6));
    }),
    await go(async () => {
      yara.me.put([lo[0] - 1.2, 0, mz], 90);
      yara.push(90);
      yara.jump(0.3);
      await wait(Math.min(4, (hi[0] - lo[0] + 2.4) / 6));
    }),
    await go(async () => {
      yara.me.put([mx + 0.05, hi[1] + Math.max(0, -lo[1]) + 0.6, mz + 0.05]);
      await wait(1.2);
    }),
  ];
  close();
  return all;
}

test('no piece of the kit is silent, as it is, as a ghost, small or large', async () => {
  const silent: string[] = [];
  const shut: string[] = [];
  for (const id of Object.keys(PIECES))
    for (const more of [{}, { ghost: true }, { size: 2.6 }]) {
      const all = await tries(id, more);
      const what = `${id}${JSON.stringify(more)}`;
      if (!all.some((h) => h.touch)) silent.push(what);
      const open = more.ghost || !PIECES[id].make({}, 0).solid.length;
      if (open && !all.some((h) => h.enter)) shut.push(what);
      for (const h of all) if (h.enter !== h.exit) shut.push(`${what} went in ${h.enter} and out ${h.exit}`);
    }
  expect({ silent, shut }).toEqual({ silent: [], shut: [] });
}, 240_000);

test('one touch is told once, and going through is one way in and one way out', async () => {
  // Each at the height of somebody who walks: what has no body, what has one, and one of each kind that does something.
  for (const [id, more, touch, enter] of [
    ['ring', {}, 1, 1],
    ['ring', { ghost: true }, 1, 1],
    ['balloon', {}, 1, 1],
    ['lantern.paper', { size: 2.6 }, 1, 1],
    ['crate', {}, 1, 0],
    ['crate', { ghost: true }, 1, 1],
    ['gate.check', {}, 1, 1],
  ] as const) {
    const [first] = await tries(id, more);
    expect([id, JSON.stringify(more), first.touch, first.enter, first.exit]).toEqual([id, JSON.stringify(more), touch, enter, enter]);
  }
});

test('a gem is touched, gone into and taken, each of them once', async () => {
  const heard: string[] = [];
  const { phones: [yara], wait } = await play(async ({ open }) => {
    const world = await open({ format: 'zwo.world', version: 1, land: flat, starts: [{ at: [0, 0, 0] }], things: [{ piece: 'gem', name: 'g', at: [0, 0, 4] }] });
    for (const event of ['touch', 'enter', 'take', 'exit'] as const) world.on(event, 'g', () => heard.push(event));
  }, ['Yara']);
  yara.push(0);
  await wait(1.5);
  expect(heard.sort()).toEqual(['enter', 'exit', 'take', 'touch']);
});

test('one goes into a house by its door, and under a roof with nothing around it', async () => {
  const heard: string[] = [];
  const { phones: [yara], wait } = await play(async ({ open }) => {
    const world = await open({ format: 'zwo.world', version: 1, land: flat, starts: [{ at: [0, 0, 9] }], things: [{ piece: 'wall.arch', name: 'arch', at: [0, 0, 4] }, { piece: 'crate', name: 'box', at: [6, 0, 4] }] });
    for (const event of ['enter', 'exit'] as const) world.on(event, 'arch', () => heard.push(event));
    world.on('enter', 'box', () => heard.push('the box'));
  }, ['Yara']);
  yara.push(180);
  await wait(2);
  yara.me.put([6, 0, 7], 180);
  yara.push(180);
  await wait(1);
  yara.jump(0.3);
  await wait(1);
  expect(heard).toEqual(['enter', 'exit']);
});

test('to listen to everything costs little: 4,000 things, and somebody who runs', async () => {
  const things = Array.from({ length: 4000 }, (_, i) => ({ piece: i % 2 ? 'ring' : 'lantern.paper', at: [(i % 63) * 0.9 - 28, 1.5, Math.floor(i / 63) * 0.9 - 28] }));
  const time = async (listens: boolean) => {
    let n = 0;
    const { phones: [yara], wait, close } = await play(async ({ open }) => {
      const world = await open({ format: 'zwo.world', version: 1, land: flat, starts: [{ at: [0, 0, 0] }], things });
      if (listens) world.on('touch', () => n++);
    }, ['Yara']);
    yara.push(40);
    const from = performance.now();
    await wait(2);
    close();
    return { ms: (performance.now() - from) / 120, n };
  };
  const [without, with_] = [await time(false), await time(true)];
  expect(with_.n).toBeGreaterThan(10);
  // Of the 16 ms of a picture, on a computer that is busy with other things.
  expect(with_.ms - without.ms).toBeLessThan(3);
}, 30_000);

test('what can never be heard is said once, with what to do', async () => {
  const said: string[] = [];
  const { warn } = console;
  console.warn = (...all: unknown[]) => void said.push(all.map(String).join(' '));
  try {
    const { wait } = await play(async ({ open }) => {
      const world = await open({ format: 'zwo.world', version: 1, land: flat, things: [{ piece: 'ring', name: 'argola', at: [0, 1, 0] }, { piece: 'crate', name: 'caixa', at: [5, 0, 0] }, { piece: 'balloon', name: 'fora', at: [9, 0, 0] }] });
      world.find('fora')!.hide();
      for (const [event, which] of [['touch', 'argolas'], ['enter', 'caixa'], ['touch', 'fora'], ['touch', 'argola'], ['enter', 'argola'], ['touch', 'comes later']] as const) world.on(event, which, () => {});
    }, ['Yara']);
    await wait(14);
  } finally {
    console.warn = warn;
  }
  expect(said).toHaveLength(3);
  expect(said[0]).toMatch(/"argolas".*"argola".*on\('touch', 'argolas'\)/);
  expect(said[1]).toMatch(/"caixa" é maciço/);
  expect(said[2]).toMatch(/"fora" está escondido/);
});
