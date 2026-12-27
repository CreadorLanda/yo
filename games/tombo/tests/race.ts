/** Races with nobody at the screen: `bun tombo/tests/race.ts [seed]`. Who arrives and when, and where they fall. */
import { play } from '@zwosocial/world/testing';
import type { Bot } from '@zwosocial/world';
import path from 'node:path';

export async function race(seed: number, seconds = 150) {
  Object.assign(globalThis, { DEV: true });
  const { phones: [yara], wait } = await play(path.join(import.meta.dirname, '../src/main.ts'), ['Yara'], { seed });
  const falls: Record<string, number> = {},
    done: { name: string; at: number }[] = [],
    was = new Map<string, number>(),
    doing: Record<string, number> = {};
  const { bots } = (globalThis as unknown as { tombo: { bots: Bot[] } }).tombo;
  void yara;
  let t = 0;
  for (; t < seconds && done.length < bots.length; t += 0.1) {
    await wait(0.1);
    for (const b of bots) {
      doing[b.state] = (doing[b.state] ?? 0) + 1;
      const z = b.at[2],
        before = was.get(b.name) ?? z;
      if (z < before - 3 && !done.some((d) => d.name === b.name)) falls[`${Math.round(before / 5) * 5}`] = (falls[`${Math.round(before / 5) * 5}`] ?? 0) + 1;
      was.set(b.name, z);
      if (z > 145.4 && !done.some((d) => d.name === b.name)) done.push({ name: b.name, at: Math.round(t * 10) / 10 });
    }
  }
  return { done, falls, doing, left: bots.filter((b) => !done.some((d) => d.name === b.name)).map((b) => [b.name, b.at.map((v) => Math.round(v * 10) / 10)]) };
}
if (import.meta.main) {
  const it = await race(Number(process.argv[2] ?? 1));
  console.log(JSON.stringify(it));
}
