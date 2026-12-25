/** Every recipe that is compared: one for each thing that a recipe can say, and all of our own filters. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { readFilter } from '@/data/creations/filter';
import { makeProgram, type Program } from '@/data/lens/program';

export type Tried = { name: string; program: Program; files: string[]; controls: number[] };

const HERE = import.meta.dir;
const PROBES = path.join(HERE, 'probes');

function made(folder: string, name: string, text: string): Tried {
  const filter = readFilter(text, (p) => existsSync(path.join(folder, p)));
  if (!filter) throw new Error(`${name} is not a recipe`);
  const { program, wrong } = makeProgram({ filter, textOf: (p) => readFileSync(path.join(folder, p), 'utf8') });
  if (!program) throw new Error(`${name}: ${JSON.stringify(wrong)}`);
  return { name, program, files: program.pictures.map((p) => path.join(folder, p)), controls: program.starts };
}

export async function recipes(): Promise<Tried[]> {
  const probes = readdirSync(PROBES).filter((f) => f.endsWith('.json')).sort();
  return probes.map((f) => made(PROBES, f.replace('.json', ''), readFileSync(path.join(PROBES, f), 'utf8')));
}
