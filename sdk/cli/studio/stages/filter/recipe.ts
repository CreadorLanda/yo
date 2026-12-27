import type { Control } from '@/data/creations/filter';
import { placed } from '@/data/lens/look';
import type { WebLens, Worn } from '@/data/lens/run-web';
import type { Finding } from '../../../src/types.ts';
import type { LensEngine } from '../../lens/engine.ts';
import { host } from '../../host.ts';
import { store } from '../../store.ts';

/**
 * The filter that is being made: read again each time that something is saved, by
 * the engine that the app has for a browser. Until what is wrong with it is right,
 * the phones go on with the last one that was.
 */
type Recipe = {
  /** `none`: this browser has no card to draw with, or Skia did not come. */
  state: 'comes' | 'ready' | 'none';
  worn: Pick<Worn, 'program' | 'pictures'> | null;
  controls: readonly Control[];
  /** Why the phones have the one from before. */
  wrong: Finding | null;
};
export const recipe = store<Recipe>({ state: 'comes', worn: null, controls: [], wrong: null });
/** Where each control was put, by its id: it stays there when the filter is saved again. `seed`: one for each photo. */
export const sliders = store<{ at: Readonly<Record<string, number>>; seed: number }>({ at: {}, seed: 0.4 });
export const placesOf = (controls: readonly Control[], at: Readonly<Record<string, number>>): number[] =>
  placed(
    controls,
    controls.map((c) => at[c.id] ?? c.start),
  );

let coming: Promise<LensEngine> | null = null;
/** Skia weighs more than all of the Studio, so it comes once, and only here. */
function engine(): Promise<LensEngine> {
  const from = '/lens/engine.js';
  coming ??= (import(from) as Promise<typeof import('../../lens/engine.ts')>).then((it) => it.start());
  return coming;
}
export const openLens = async (canvas: HTMLCanvasElement): Promise<WebLens | null> => (await engine()).open(canvas);

/** Whatever a recipe names, right or wrong: only the reader knows which it is, and it wants to find them all here. */
function named(text: string): string[] {
  const out = new Set<string>();
  const walk = (v: unknown): void => {
    if (typeof v === 'string' && /\.[a-z]{2,5}$/i.test(v)) out.add(v.replace(/^\.\//, ''));
    else if (typeof v === 'object' && v !== null) Object.values(v).forEach(walk);
  };
  try {
    walk(JSON.parse(text));
  } catch {
    // It is said by the reader, with its line.
  }
  return [...out].slice(0, 60);
}

let folder = '';
export async function load(): Promise<void> {
  const { round, pages, manifest } = host.get();
  if (!round || round.folder === folder) return;
  folder = round.folder;
  const get = async (path: string): Promise<Uint8Array | null> => {
    const r = await fetch(`http://127.0.0.1:${pages}${round.folder}${path}`).catch(() => null);
    return r?.ok ? new Uint8Array(await r.arrayBuffer()) : null;
  };
  let it: LensEngine;
  try {
    it = await engine();
  } catch {
    recipe.set({ state: 'none' });
    return;
  }
  const main = typeof manifest?.filter === 'string' ? manifest.filter : 'filter.json';
  const files = new Map<string, Uint8Array | null>([[main, await get(main)]]);
  const words = new TextDecoder();
  const text = (path: string) => {
    const bytes = files.get(path);
    return bytes ? words.decode(bytes) : null;
  };
  await Promise.all(named(text(main) ?? '').map(async (path) => files.set(path, await get(path))));
  // Something newer was saved meanwhile.
  if (folder !== round.folder) return;
  const { filter, program, findings } = it.read({ has: (path) => !!files.get(path), text }, main);
  const wrong = findings.find((f) => f.level === 'error') ?? null;
  if (!filter || !program) return recipe.set({ state: 'ready', wrong });
  recipe.set({ state: 'ready', wrong, controls: filter.controls, worn: { program, pictures: program.pictures.map((p) => files.get(p)!) } });
}
