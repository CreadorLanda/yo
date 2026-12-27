import type { Play } from '../play/play.ts';
import { isOurs, runNodeTests } from './mods.ts';
import { runTests, type Result, type Running } from './run.ts';

/** Every test of a project, whatever it is of: each file goes to the runner that it is written for. */
export async function runAll(how: Running & { table: () => Promise<Play> }): Promise<Result[]> {
  const { project, files, only, told } = how;
  const ours = files.filter(isOurs);
  const others = files.filter((f) => !ours.includes(f));
  return [...(others.length ? await runNodeTests({ root: project.root, files: others, only, told }) : []), ...(ours.length ? await runTests({ ...how, files: ours }) : [])];
}
