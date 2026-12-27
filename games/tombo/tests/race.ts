/** Matches with nobody at the screen: `bun tombo/tests/race.ts [seed]`. Who arrives and when, where they fall, and who wins. */
import type { Bot, Rounds, World } from '@zwosocial/world';
import { play, type Network } from '@zwosocial/world/testing';
import path from 'node:path';

export type Match = { world: World; race: Rounds; bots: Bot[]; END: number; stage: () => 'race' | 'final' };
export const MAIN = path.join(import.meta.dirname, '../src/main.ts');
/** The phones of a match, and what each script keeps of it. */
export async function opens(names: readonly string[], seed: number, network?: Network) {
  const all: Match[] = [];
  Object.assign(globalThis, { DEV: true, tombo: all });
  return { ...(await play(MAIN, [...names], { seed, network })), all };
}

export async function match(seed: number, seconds = 150) {
  const { wait, all, close } = await opens(['Yara'], seed);
  const { bots, race, world, stage, END } = all[0];
  const falls: Record<string, number> = {},
    done: { name: string; at: number }[] = [],
    was = new Map<string, number>();
  let [t, began, final, won] = [0, 0, 0, ''];
  for (; t < seconds && !won; t += 0.1) {
    await wait(0.1);
    if (race.state === 'playing' && !began) began = t;
    if (stage() === 'final' && race.state === 'playing' && !final) final = t;
    if (stage() === 'race')
      for (const b of bots) {
        const z = b.at[2],
          before = was.get(b.name) ?? z;
        const near = `${Math.round(before / 10) * 10}`;
        if (z < before - 3 && race.state === 'playing') falls[near] = (falls[near] ?? 0) + 1;
        was.set(b.name, z);
        if (z > END - 0.6 && !done.some((d) => d.name === b.name)) done.push({ name: b.name, at: Math.round((t - began) * 10) / 10 });
      }
    won = world.get<{ name: string } | null>('won', null)?.name ?? '';
  }
  close();
  return { done, falls, race: Math.round(final - began), final: Math.round(t - final), won };
}
if (import.meta.main) console.log(JSON.stringify(await match(Number(process.argv[2] ?? 1))));
