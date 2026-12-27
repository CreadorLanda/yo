import { Asset } from 'expo-asset';
import { useSyncExternalStore } from 'react';

import { filesOf, readFilter, type Control, type Filter } from '@/data/creations/filter';
import { GRAIN_PICTURE, recipeOf, TABLE_FILE, tableFile } from '@/data/creations/filter-package';
import { packageOf } from '@/data/creations/install';
import { allInstalled, installed, type Installed } from '@/data/creations/installed';
import { readManifest } from '@/data/creations/manifest';
import { onRunning, stopped } from '@/data/creations/running';
import { checkFilter } from '@/data/lens/check';
import { compiler } from '@/data/lens/compile';
import { CONTROLS, DEVELOP } from '@/data/lens/develop';
import { HOUSE } from '@/data/lens/house';
import { HOUSE_ART } from '@/data/lens/house-art';
import { keepPicture } from '@/data/lens/keep-picture';
import { NO_FILTER, type Look } from '@/data/lens/look';
import { allMadeHere, madeHere, onMadeHere, type MadeHere } from '@/data/lens/made-here';
import { makeProgram, written, type Program } from '@/data/lens/program';
import { closedApp } from '@/data/lens/trying';
import { EDGES, GRAIN } from '@/data/lens/shaders';
import { pictureSize } from '@/data/mods/picture-size';

/**
 * Every filter that this phone has: what was made on it, then ours, and then those
 * of the gallery that somebody said yes to. Each is made ready the first time it is wanted, and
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

/** `files`: they are not here, or did not open. `wrong`: it is not a filter that this app can draw. `closed`: it closed the app each time. */
export class CannotWear extends Error {
  constructor(public why: 'missing' | 'files' | 'wrong' | 'closed') {
    super(why);
  }
}

const OURS: readonly Look[] = HOUSE.map(({ id, name }) => ({ id, name, version: 'house' }));

/** The one that is being made: a slider for everything, and nothing in the row. It has the controls of `data/lens/develop.ts`. */
export const DRAFT = 'draft';
const DRAFT_LOOK: Look = { id: DRAFT, name: { pt: '', en: '' }, mine: true, version: 'draft' };
const ofMine = (m: MadeHere): Look => ({ id: m.id, name: { pt: m.name, en: m.name }, mine: true, version: String(m.at) });

let all: readonly Look[] = OURS;
let said = '';
const listeners = new Set<() => void>();
let hearing = false;

function look(): void {
  const those = allInstalled().filter((it) => it.kind === 'filter' && !stopped(it));
  const mine = allMadeHere();
  const now = [...mine.map((m) => `${m.id}@${m.at}`), ...those.map((it) => `${it.id}@${it.hash}`)].join();
  if (now === said) return;
  said = now;
  all = [...mine.map(ofMine), ...OURS, ...those.map(ofInstalled)];
  listeners.forEach((l) => l());
}

const ofInstalled = (it: Installed): Look => ({ id: it.id, name: { pt: it.name, en: it.name }, by: { handle: it.by.handle, name: it.by.name }, version: it.hash });

function subscribe(listener: () => void): () => void {
  if (!hearing) {
    hearing = true;
    onRunning(look);
    onMadeHere(look);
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
  if (id === DRAFT) return DRAFT_LOOK;
  const mine = madeHere(id);
  if (mine) return ofMine(mine);
  const it = installed(id);
  return it && it.kind === 'filter' && !stopped(it) ? ofInstalled(it) : null;
}

const made = new Map<string, Promise<Made>>();
/** What was made ready already, for whoever cannot wait: a finger that is moving. */
const at = new Map<string, Made>();
/** Of one version of it. */
export const nameOf = ({ id, version }: Look): string => `${id}@${version}`;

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
  const coming = (it.mine ? makeMine(it) : it.version === 'house' ? makeOurs(it) : makeTheirs(it, installed(id)!)).then((m) => {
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
  return finish(it, filter, program, await Promise.all(program.pictures.map(artOf)));
}

async function artOf(name: string): Promise<string> {
  const asset = Asset.fromModule(HOUSE_ART[name]);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}

const steps = (names: readonly string[]) => Object.fromEntries(names.map((name) => [name, { control: name }]));
const DRAFT_FILTER: Filter = {
  steps: [
    { kind: 'shader', shader: 'develop.sksl', images: {}, linear: false, values: steps(CONTROLS.map((c) => c.id).filter((id) => id !== 'grain' && id !== 'edge')) },
    { kind: 'shader', shader: 'edges.sksl', images: {}, linear: false, values: { amount: { control: 'edge' } } },
    { kind: 'shader', shader: 'grain.sksl', images: { grain: GRAIN_PICTURE }, linear: false, values: { amount: { control: 'grain' } } },
  ],
  controls: [...CONTROLS],
};
const DRAFT_SHADERS: Readonly<Record<string, string>> = { 'develop.sksl': DEVELOP, 'edges.sksl': EDGES, 'grain.sksl': GRAIN };

/** Of what somebody made here: while they are at it every slider moves, and once it is kept it is a table like any other. */
async function makeMine(it: Look): Promise<Made> {
  const mine = madeHere(it.id);
  const { recipe, shaders } = mine ? recipeOf(mine.develop) : { recipe: null, shaders: DRAFT_SHADERS };
  const filter = recipe ? readFilter(JSON.stringify(recipe), () => true) : DRAFT_FILTER;
  const program = filter && makeProgram({ filter, textOf: (p) => shaders[p] ?? null }).program;
  if (!filter || !program) throw new CannotWear('wrong');
  const files = program.pictures.map((p) => (p === TABLE_FILE ? keepPicture(`${nameOf(it).replace(/[^a-z0-9]+/g, '-')}.png`, () => tableFile(mine!.develop)) : artOf(p)));
  return finish(it, filter, program, await Promise.all(files));
}

async function makeTheirs(it: Look, from: Installed): Promise<Made> {
  if (closedApp(nameOf(it))) throw new CannotWear('closed');
  const pack = packageOf(from);
  const recipe = readManifest(from.manifest, { id: from.id, kind: from.kind, release: from.release, files: pack.files, permissions: from.permissions, network: from.network })?.mod?.filter;
  if (!recipe) throw new CannotWear('wrong');
  const texts = new Map<string, string>();
  const sizes = new Map<string, { width: number; height: number }>();
  try {
    const text = await pack.text(recipe);
    if (text === null) throw new CannotWear('files');
    texts.set(recipe, text);
    const filter = readFilter(text, pack.has);
    // Read whole, and held to their hashes, before anything of them is drawn.
    for (const path of filter ? filesOf(filter).shaders : []) texts.set(path, (await pack.text(path)) ?? '');
    for (const path of filter ? filesOf(filter).pictures : []) {
      const bytes = await pack.bytes(path);
      if (!bytes) throw new CannotWear('files');
      const size = pictureSize(bytes);
      if (size) sizes.set(path, { width: size[0], height: size[1] });
    }
  } catch (e) {
    throw e instanceof CannotWear ? e : new CannotWear('files');
  }
  const { filter, program } = checkFilter({ files: { has: pack.has, text: (p) => texts.get(p) ?? null, sizeOf: (p) => sizes.get(p) ?? null }, recipe, compile: await compiler() });
  if (!filter || !program) throw new CannotWear('wrong');
  const files = program.pictures.map((p) => pack.address(p));
  if (files.some((f) => f === null)) throw new CannotWear('files');
  return finish(it, filter, program, files as string[]);
}
