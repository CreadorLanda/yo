/** Matches with nobody at the screen: `bun tombo/tests/race.ts [seed]`. Who arrives and when, where they fall, and who wins. */
import type { Bot, Rounds, World } from '@zwosocial/world';
import { play, type Network } from '@zwosocial/world/testing';
import path from 'node:path';

export type Match = { world: World; race: Rounds; bots: Bot[]; END: number; stage: () => 'race' | 'tin'; leg: () => number };
export const MAIN = path.join(import.meta.dirname, '../src/main.ts');
/** The phones of a match, and what each script keeps of it. */
export async function opens(names: readonly string[], seed: number, network?: Network) {
  const all: Match[] = [];
  Object.assign(globalThis, { DEV: true, tombo: all });
  return { ...(await play(MAIN, [...names], { seed, network })), all };
}

export async function match(seed: number, seconds = 420) {
  const { wait, all, close } = await opens(['Yara'], seed);
  const { bots, race, world, leg, END } = all[0];
  const falls: Record<string, number> = {},
    done: { name: string; at: number }[] = [],
    was = new Map<string, number>();
  let [t, won] = [0, ''];
  /** Of each round: how long it was played, and how many went into it. */
  const rounds: { leg: number; in: number; from: number; long: number }[] = [];
  for (; t < seconds && !won; t += 0.1) {
    await wait(0.1);
    const now = rounds[rounds.length - 1];
    if (race.state === 'playing' && now?.leg !== leg()) rounds.push({ leg: leg(), in: [...world.people, ...bots].filter((p) => !p.isOut).length, from: t, long: 0 });
    else if (race.state === 'playing') now.long = Math.round(t - now.from);
    if (leg() === 0)
      for (const b of bots) {
        const z = b.at[2],
          before = was.get(b.name) ?? z;
        const near = `${Math.round(before / 10) * 10}`;
        if (z < before - 3 && race.state === 'playing') falls[near] = (falls[near] ?? 0) + 1;
        was.set(b.name, z);
        if (z > END - 0.6 && !done.some((d) => d.name === b.name)) done.push({ name: b.name, at: Math.round((t - (rounds[0]?.from ?? t)) * 10) / 10 });
      }
    won = world.get<{ name: string } | null>('won', null)?.name ?? '';
  }
  close();
  return { done, falls, rounds: rounds.map(({ leg, in: many, long }) => ({ leg, in: many, long })), long: Math.round(t), won };
}
if (import.meta.main) console.log(JSON.stringify(await match(Number(process.argv[2] ?? 1))));
