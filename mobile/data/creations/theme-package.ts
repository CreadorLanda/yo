import { utf8ToBytes } from '@noble/hashes/utils.js';

import { CATEGORIES, isCreationId, RELEASE, type Words } from '@/data/creations/model';
import { ICON_SLOTS } from '@/data/theme-icons';
import type { ThemePack } from '@/data/theme-model';
import { THEME_FORMAT, THEME_FORMAT_VERSION } from '@/data/theme-sdk';

/**
 * A theme that somebody made in the editor, as the package that goes to the
 * gallery (docs/tech/creators.md, sections 1.4 and 8). Pure: whoever calls it
 * drew the icon and read the pictures.
 */
export type ThemeCategory = (typeof CATEGORIES)['theme'][number];
export type ThemePictures = Partial<Record<'light' | 'dark' | (typeof ICON_SLOTS)[number], Uint8Array>>;
export type AboutTheme = { id: string; release: string; name: string; about: Words; category: ThemeCategory };
export type Files = ReadonlyMap<string, Uint8Array>;

export const NAME_MOST = 40;
export const ABOUT_MOST = 80;
const DESIGN = 'resources/theme.yo.json';

/** Which pictures of the phone a theme has, by what they are for. */
export function picturesOf(pack: ThemePack): Partial<Record<keyof ThemePictures, string>> {
  const out: Partial<Record<keyof ThemePictures, string>> = {};
  for (const scheme of ['light', 'dark'] as const) if (pack.chat?.[scheme]?.wallpaperImage) out[scheme] = pack.chat[scheme].wallpaperImage;
  for (const slot of ICON_SLOTS) if (pack.icons?.[slot]) out[slot] = pack.icons[slot];
  return out;
}

const isPhoto = (use: keyof ThemePictures) => use === 'light' || use === 'dark';
const pathOf = (use: keyof ThemePictures) => `resources/${use}.${isPhoto(use) ? 'jpg' : 'png'}`;

export function themePackage(pack: ThemePack, of: AboutTheme, { icon, screens, pictures }: { icon: Uint8Array; screens: readonly Uint8Array[]; pictures: ThemePictures }): Files {
  const uses = Object.keys(pictures) as (keyof ThemePictures)[];
  const path = (use: keyof ThemePictures) => (uses.includes(use) ? pathOf(use) : undefined);
  const chat = Object.fromEntries(
    (['light', 'dark'] as const).flatMap((scheme) => {
      const { wallpaperImage: _own, ...colors } = pack.chat?.[scheme] ?? {};
      const chrome = { ...colors, ...(path(scheme) ? { wallpaperImage: path(scheme) } : {}) };
      return Object.keys(chrome).length ? [[scheme, chrome]] : [];
    }),
  );
  const icons = Object.fromEntries(ICON_SLOTS.flatMap((slot) => (path(slot) ? [[slot, path(slot)]] : [])));
  // Only the design goes: not where it was taken from, nor how many here liked it, nor any path of this phone.
  const design = {
    format: THEME_FORMAT,
    version: THEME_FORMAT_VERSION,
    theme: {
      id: of.id, name: of.name, author: '', description: of.about.pt,
      category: pack.category === ('official' as string) ? 'minimal' : pack.category,
      downloads: 0, likes: 0, price: 0,
      swatches: pack.swatches.slice(0, 8),
      tokens: pack.tokens,
      ...(Object.keys(chat).length ? { chat } : {}),
      ...(pack.layout ? { layout: pack.layout } : {}),
      ...(Object.keys(icons).length ? { icons } : {}),
      ...(pack.customCss?.trim() ? { customCss: pack.customCss.replace(/--[\w-]*wallpaper-image\s*:[^;}]*;?/gi, '') } : {}),
    },
  };
  const manifest = {
    format: 'zwo.mod', version: 1, id: of.id, kind: 'theme', release: of.release, name: of.name, about: of.about, category: of.category,
    icon: 'icon.png', screens: screens.map((_, i) => `screens/${i + 1}.jpg`), theme: DESIGN,
    permissions: [], network: [], age_rating: '4+', locales: ['pt', 'en'],
  };
  return new Map<string, Uint8Array>([
    ['zwo-mod.json', utf8ToBytes(JSON.stringify(manifest, null, 2))],
    ['icon.png', icon],
    [DESIGN, utf8ToBytes(JSON.stringify(design, null, 2))],
    ...screens.map((bytes, i) => [`screens/${i + 1}.jpg`, bytes] as const),
    ...uses.map((use) => [pathOf(use), pictures[use]!] as const),
  ]);
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

/** The name nobody else has for it: whose it is, and what it is called. `again`: that one was taken. */
export function idFor(kind: 'tema' | 'filtro', handle: string, name: string, again = 0): string | null {
  const id = `${kind}.${plain(handle).slice(0, 30)}.${(plain(name) || kind).slice(0, 20)}${again ? `-${again + 1}` : ''}`;
  return isCreationId(id) ? id : null;
}
export const themeId = (handle: string, name: string, again = 0): string | null => idFor('tema', handle, name, again);

/** The next one after the last that was sent. */
export function releaseAfter(last: string | null | undefined): string {
  if (!last || !RELEASE.test(last)) return '1.0.0';
  const [major, minor] = last.split('.').map(Number);
  return `${major}.${minor + 1}.0`;
}
