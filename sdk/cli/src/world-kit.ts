import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DIST } from './places.ts';
import type { Project } from './project.ts';
import { codeIn, worldsIn } from './studio/worlds.ts';
import type { Finding } from './types.ts';
import type * as Kit from './world/agent.ts';

/** The kit and three.js are in a file of their own, which is read when a world is first looked at. */
let kit: Promise<typeof Kit> | undefined;
export const theKit = (): Promise<typeof Kit> => (kit ??= import(pathToFileURL(path.join(DIST, 'world.mjs')).href) as Promise<typeof Kit>);

/** What there is to say of the worlds of a project. `walk`: also where nobody gets to, which takes a moment. */
export async function lookAtWorlds(project: Project, how: { walk?: boolean } = {}): Promise<Finding[]> {
  const all = worldsIn(project);
  if (!all.length) return [];
  const { lookAt } = await theKit();
  const code = codeIn(project);
  const hands = /\bhands\s*:\s*true\b/.test(code);
  const found = [];
  for (const { file } of all) found.push(...(await lookAt(readFileSync(path.join(project.root, file), 'utf8'), file, { hands, code, ...how })));
  return found;
}
