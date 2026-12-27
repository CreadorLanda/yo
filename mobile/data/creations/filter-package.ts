import { utf8ToBytes } from '@noble/hashes/utils.js';

import type { CATEGORIES, Words } from '@/data/creations/model';
import type { Files } from '@/data/creations/theme-package';
import { tableOf, type Develop } from '@/data/lens/develop';
import { writePng } from '@/data/lens/png';
import { EDGES, GRAIN } from '@/data/lens/shaders';

/**
 * A filter that somebody made on a phone, as a recipe and as the package that
 * goes to the gallery (docs/tech/creators.md, sections 1.4 and 9). It is one like
 * any other: it can be opened on a computer, and gone on with there. Pure.
 */
export type FilterCategory = (typeof CATEGORIES)['filter'][number];
export type AboutFilter = { id: string; release: string; name: string; about: Words; category: FilterCategory };

export const TABLE_FILE = 'look.png';
export const GRAIN_PICTURE = 'grain.png';

export type Recipe = { recipe: { format: 'zwo.filter'; version: 1; steps: object[]; controls: object[]; thumbnail?: string }; shaders: Readonly<Record<string, string>> };

export function recipeOf(d: Develop): Recipe {
  const grain = d.grain > 0;
  const edge = d.edge > 0;
  return {
    recipe: {
      format: 'zwo.filter',
      version: 1,
      steps: [
        { lut: TABLE_FILE, with: { amount: '$strength' } },
        ...(edge ? [{ shader: 'edges.sksl', with: { amount: d.edge } }] : []),
        ...(grain ? [{ shader: 'grain.sksl', images: { grain: GRAIN_PICTURE }, with: { amount: d.grain } }] : []),
      ],
      controls: [{ id: 'strength', name: { pt: 'Força', en: 'Strength' }, min: 0, max: 1, start: 1 }],
    },
    shaders: { ...(edge ? { 'edges.sksl': EDGES } : {}), ...(grain ? { 'grain.sksl': GRAIN } : {}) },
  };
}

export function tableFile(d: Develop): Uint8Array {
  const { points, width, height } = tableOf(d);
  return writePng(points, width, height);
}

/** `grain`: the picture of the app that the grain is made of. `after` and `before`: the same picture with it and without. */
export type FilterArt = { icon: Uint8Array; after: Uint8Array; before: Uint8Array; grain: Uint8Array };

export function filterPackage(d: Develop, of: AboutFilter, { icon, after, before, grain }: FilterArt): Files {
  const { recipe, shaders } = recipeOf(d);
  const text = (value: object) => utf8ToBytes(JSON.stringify(value, null, 2));
  const manifest = {
    format: 'zwo.mod', version: 1, id: of.id, kind: 'filter', release: of.release, name: of.name, about: of.about, category: of.category,
    icon: 'icon.png', screens: ['screens/after.jpg', 'screens/before.jpg'], filter: 'filter.json',
    permissions: [], network: [], age_rating: '4+', locales: ['pt', 'en'],
  };
  return new Map<string, Uint8Array>([
    ['zwo-mod.json', text(manifest)],
    ['icon.png', icon],
    ['filter.json', text({ ...recipe, thumbnail: 'screens/after.jpg' })],
    [TABLE_FILE, tableFile(d)],
    ...Object.entries(shaders).map(([path, sksl]) => [path, utf8ToBytes(sksl)] as const),
    ...(d.grain > 0 ? [[GRAIN_PICTURE, grain] as const] : []),
    ['screens/after.jpg', after],
    ['screens/before.jpg', before],
  ]);
}
