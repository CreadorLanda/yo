import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Fail } from '../fail.ts';
import type { Project } from '../project.ts';
import { filesOf, slugOf, templates } from '../templates.ts';
import type { Both } from '../types.ts';
import { worldsIn } from './worlds.ts';

/** A new world in a project: an empty one that the editor made, or a small game that is whole already. */

export type Begin = { id: string; title: Both; about: Both };
/** The games that a world can begin from are those of the templates, so that each is looked after in one place. */
export const begins = (): Begin[] => templates().flatMap(({ name, title, about, world }) => (world ? [{ id: name, title, about }] : []));

const NAME = /("name"\s*:\s*)"(?:[^"\\]|\\.)*"/;
/** Writes it beside the others, under a name that no file has, and answers with which file it is. */
export function newWorld(project: Project, given: Record<string, unknown>): { file: string } {
  const name = String(given.name ?? '').trim().slice(0, 40) || 'Mundo';
  let text = typeof given.text === 'string' ? given.text : null;
  if (typeof given.from === 'string') {
    const all = templates();
    const it = all.find((t) => t.name === given.from && t.world);
    const file = it && filesOf(it, all).get(it.world!);
    text = file ? readFileSync(file, 'utf8') : null;
  }
  if (text === null || !/^\s*\{/.test(text) || !NAME.test(text)) throw new Fail('world.begin', 'There is nothing to begin from.');
  const [first] = worldsIn(project);
  const folder = first ? path.dirname(path.join(project.root, first.file)) : project.entry ? path.dirname(project.entry) : project.root;
  const slug = slugOf(name) || 'mundo';
  let file = path.join(folder, `${slug}.world.json`);
  for (let i = 2; existsSync(file); i++) file = path.join(folder, `${slug}-${i}.world.json`);
  writeFileSync(file, text.replace(NAME, (_, key: string) => `${key}${JSON.stringify(name)}`), { flag: 'wx' });
  return { file: path.relative(project.root, file).replaceAll('\\', '/') };
}

const IMPORT = /(\bfrom\s*)(['"])([^'"\n]+\.world\.json)\2/g;
/** Makes the script of the game open another of its worlds. Only when it opens one and no more: otherwise it is for its author to say. */
export function openInGame(project: Project, file: unknown): boolean {
  const { entry } = project;
  if (!entry || typeof file !== 'string' || !worldsIn(project).some((w) => w.file === file)) return false;
  const text = readFileSync(entry, 'utf8');
  if ([...text.matchAll(IMPORT)].length !== 1) return false;
  const to = path.relative(path.dirname(entry), path.join(project.root, file)).replaceAll('\\', '/');
  writeFileSync(entry, text.replace(IMPORT, (_, from: string, mark: string) => `${from}${mark}${to.startsWith('.') ? to : `./${to}`}${mark}`));
  return true;
}
