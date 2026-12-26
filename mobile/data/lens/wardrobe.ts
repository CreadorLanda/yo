import { Asset } from 'expo-asset';
import { useSyncExternalStore } from 'react';

import { filesOf, readFilter, type Control, type Filter } from '@/data/creations/filter';
import { packageOf } from '@/data/creations/install';
import { allInstalled, installed, type Installed } from '@/data/creations/installed';
import { readManifest } from '@/data/creations/manifest';
import { onRunning, stopped } from '@/data/creations/running';
import { checkFilter } from '@/data/lens/check';
import { compiler } from '@/data/lens/compile';
import { HOUSE } from '@/data/lens/house';
import { HOUSE_ART } from '@/data/lens/house-art';
import { NO_FILTER, type Look } from '@/data/lens/look';
import { makeProgram, written, type Program } from '@/data/lens/program';

/**
 * Every filter that this phone has: ours first, and then those of the gallery
 * that somebody said yes to. Each is made ready the first time it is wanted, and
 * kept so. One of somebody else is looked at again before it is drawn, whatever
 * was said of it before: it was checked by another version of the compiler.
 */
export type Made = {
  look: Look;
  controls: readonly Control[];
  program: Program;
  /** The same, as our module reads it. */
  text: string;
  /** Its pictures, as addresses that can be opened. */
  files: readonly string[];
};

/** `files`: they are not here, or did not open. `wrong`: it is not a filter that this app can draw. */
export class CannotWear extends Error {
  constructor(public why: 'missing' | 'files' | 'wrong') {
    super(why);
  }
}

const OURS: readonly Look[] = HOUSE.map(({ id, name }) => ({ id, name, version: 'house' }));

let all: readonly Look[] = OURS;
let said = '';
const listeners = new Set<() => void>();
let hearing = false;

function look(): void {
  const those = allInstalled().filter((it) => it.kind === 'filter' && !stopped(it));
  const now = those.map((it) => `${it.id}@${it.hash}`).join();
  if (now === said) return;
  said = now;
  all = [...OURS, ...those.map(ofInstalled)];
  listeners.forEach((l) => l());
}

const ofInstalled = (it: Installed): Look => ({ id: it.id, name: { pt: it.name, en: it.name }, by: { handle: it.by.handle, name: it.by.name }, version: it.hash });

function subscribe(listener: () => void): () => void {
  if (!hearing) {
    hearing = true;
    onRunning(look);
    look();
  }
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export const useLooks = (): readonly Look[] => useSyncExternalStore(subscribe, () => all, () => all);
export function lookOf(id: string): Look | null {
  if (id === NO_FILTER) return null;
  const ours = OURS.find((l) => l.id === id);
  if (ours) return ours;
  const it = installed(id);
  return it && it.kind === 'filter' && !stopped(it) ? ofInstalled(it) : null;
}

const made = new Map<string, Promise<Made>>();
/** What was made ready already, for whoever cannot wait: a finger that is moving. */
const at = new Map<string, Made>();
const nameOf = ({ id, version }: Look) => `${id}@${version}`;

export const madeNow = (id: string): Made | null => {
  const it = lookOf(id);
  return it ? (at.get(nameOf(it)) ?? null) : null;
};

/** Throws `CannotWear`. */
export function ready(id: string): Promise<Made> {
  const it = lookOf(id);
  if (!it) return Promise.reject(new CannotWear('missing'));
  const name = nameOf(it);
  const had = made.get(name);
  if (had) return had;
  const coming = (it.version === 'house' ? makeOurs(it) : makeTheirs(it, installed(id)!)).then((m) => {
    at.set(name, m);
    return m;
  });
  made.set(name, coming);
  // Whatever was wrong may be right the next time: a file that had not come yet.
  coming.catch(() => made.delete(name));
  return coming;
}

const finish = (it: Look, filter: Filter, program: Program, files: readonly string[]): Made => ({ look: it, controls: filter.controls, program, text: written(program), files });

async function makeOurs(it: Look): Promise<Made> {
  const house = HOUSE.find((h) => h.id === it.id)!;
  const filter = readFilter(JSON.stringify(house.recipe), () => true);
  const program = filter && makeProgram({ filter, textOf: (p) => house.shaders[p] ?? null }).program;
  if (!filter || !program) throw new CannotWear('wrong');
  const files = await Promise.all(
    program.pictures.map(async (p) => {
      const asset = Asset.fromModule(HOUSE_ART[p]);
      await asset.downloadAsync();
      return asset.localUri ?? asset.uri;
    }),
  );
  return finish(it, filter, program, files);
}

async function makeTheirs(it: Look, from: Installed): Promise<Made> {
  const pack = packageOf(from);
  const recipe = readManifest(from.manifest, { id: from.id, kind: from.kind, release: from.release, files: pack.files, permissions: from.permissions, network: from.network })?.mod?.filter;
  if (!recipe) throw new CannotWear('wrong');
  const texts = new Map<string, string>();
  try {
    const text = await pack.text(recipe);
    if (text === null) throw new CannotWear('files');
    texts.set(recipe, text);
    const filter = readFilter(text, pack.has);
    // Read whole, and held to their hashes, before anything of them is drawn.
    for (const path of filter ? filesOf(filter).shaders : []) texts.set(path, (await pack.text(path)) ?? '');
    for (const path of filter ? filesOf(filter).pictures : []) if (!(await pack.bytes(path))) throw new CannotWear('files');
  } catch (e) {
    throw e instanceof CannotWear ? e : new CannotWear('files');
  }
  const { filter, program } = checkFilter({ files: { has: pack.has, text: (p) => texts.get(p) ?? null }, recipe, compile: await compiler() });
  if (!filter || !program) throw new CannotWear('wrong');
  const files = program.pictures.map((p) => pack.address(p));
  if (files.some((f) => f === null)) throw new CannotWear('files');
  return finish(it, filter, program, files as string[]);
}
