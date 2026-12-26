import { expect, test } from 'bun:test';
import { play } from '../src/testing';

/** Somebody who runs and jumps at these things in every way, and then wants to go. How many times they could not. */
async function stuckAt(things: object[], tries: number) {
  let seed = 5;
  const luck = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  const { phones: [yara], wait, close } = await play(async ({ open }) => void (await open({ format: 'zwo.world', version: 1, starts: [{ at: [0, 0, 6] }], land: { side: 60, cells: 32, water: null, beyond: 'nothing' }, things })), ['Yara']);
  let stuck = 0;
  for (let k = 0; k < tries; k++) {
    const way = luck() * 6.28;
    yara.me.put([Math.sin(way) * 3.3, 0.02, Math.cos(way) * 3.3]);
    for (let i = 0; i < 3; i++) {
      yara.push(Math.atan2(luck() - 0.5 - yara.at[0], luck() - 0.5 - yara.at[2]) * 57.3);
      if (i || luck() < 0.7) yara.jump(0.35);
      await wait(0.7);
    }
    const from = yara.at;
    let far = 0;
    for (let q = 0; q < 16 && far < 0.7; q++) {
      yara.push(q * 22.5);
      if (q % 2) yara.jump(0.35);
      for (let i = 0; i < 8 && far < 0.7; i++) {
        await wait(0.08);
        far = Math.max(far, Math.hypot(yara.at[0] - from[0], yara.at[2] - from[2]));
      }
    }
    if (far < 0.7) stuck++;
  }
  close();
  return stuck;
}

test('beside a counter with a roof nobody stays for good', async () => {
  expect(await stuckAt([{ piece: 'kiosk', at: [0, 0, 0] }], 25)).toBe(0);
  expect(await stuckAt([{ piece: 'stall', at: [0, 0, 0] }], 25)).toBe(0);
}, 60_000);
test('nor between two pads, one a little over the other', async () => {
  for (const [low, high] of [[0.6, 2.35], [1, 2.75], [0.6, 2.6]]) expect(await stuckAt([{ piece: 'pad.square', at: [0, low, 0] }, { piece: 'pad.square', at: [0, high, 0] }], 14)).toBe(0);
}, 60_000);
