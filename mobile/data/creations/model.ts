import { readHosts, readPermissions, type Permission } from '@/data/creations/permissions';
import { oneLine, paragraphs } from '@/data/plain-words';
import type { Line } from '@/data/web-games/model';

/**
 * The gallery as data (docs/tech/creators.md, sections 1 and 4.5): what the
 * server says of what creators made, read into known shapes. The words and the
 * pictures are of people nobody here knows, so each is measured, and what does
 * not fit is left out rather than shown broken. Pure.
 */
export const KINDS = ['game', 'mod', 'filter', 'theme'] as const;
export type Kind = (typeof KINDS)[number];

export const CATEGORIES = {
  game: ['action', 'racing', 'puzzle', 'sports', 'cards', 'words', 'party', 'adventure', 'other'],
  mod: ['messages', 'group', 'games', 'tools', 'fun', 'other'],
  theme: ['minimal', 'colorful', 'dark', 'africa', 'seasonal', 'other'],
  filter: ['color', 'retro', 'beauty', 'fun', 'background', 'seasonal', 'other'],
} as const satisfies Record<Kind, readonly string[]>;

/** The least age for something, from the four that a manifest may say. */
export const AGES = [4, 9, 13, 16] as const;
export type Age = (typeof AGES)[number];

export type Words = { pt: string; en: string };
export const said = (words: Words, lang: string): string => words[lang === 'pt' ? 'pt' : 'en'];

export type Maker = { handle: string; name: string; verified: boolean; avatar?: string };

/** One creation, as a list shows it. */
export type Item = {
  id: string;
  kind: Kind;
  name: string;
  about: Words;
  category: string;
  release: string;
  age: Age;
  icon?: string;
  /** The picture that stands for it. A game's may have {hue} and {scheme} in it, for one in each theme. */
  cover?: string;
  /** Drawn over the picture of a game, as it is on its card in a chat. */
  line?: Line;
  /** Where the design of a theme is, for it to show itself. */
  design?: string;
  by: Maker;
  /** How many people said yes to it. */
  users: number;
  size: number;
  /** When, in milliseconds. 0 when it was not said. */
  updated: number;
  /** One of ours, with nothing to ask. */
  house: boolean;
};

/** What was signed, as it was signed (section 3). */
export type Sealed = { seal: string; signature: string; key: string };

export type PastRelease = { release: string; at: number; news?: Words };

export type Creation = Item & {
  description?: Words;
  news?: Words;
  screens: string[];
  permissions: Permission[];
  network: string[];
  releases: PastRelease[];
  /** Ours have none. */
  sealed: Sealed | null;
  /** The folder its files are in. The hash of the seal is in it. */
  url: string;
  /** The same files with no way to the network, for whoever says no to it. */
  closed?: string;
  favorite: boolean;
  blocked: boolean;
};

export type Section = { id: string; title: Words; kind?: Kind; items: Item[] };
export type Home = { open: boolean; sections: Section[] };
export type Page = { items: Item[]; next: string | null };

/** Ours, which have no dot, and those of creators: a domain backwards. */
const HOUSE_ID = /^[a-z][a-z0-9-]{1,30}[a-z0-9]$/;
const CREATOR_ID = /^(?=.{5,64}$)[a-z0-9-]+(\.[a-z0-9-]+){1,4}$/;
export const isHouse = (id: string): boolean => HOUSE_ID.test(id);
export const isCreationId = (v: unknown): v is string => typeof v === 'string' && (CREATOR_ID.test(v) || HOUSE_ID.test(v));

export const HANDLE = /^[a-z0-9-]{3,30}$/;
export const RELEASE = /^\d{1,6}\.\d{1,6}\.\d{1,6}$/;

/** A path inside a package: up to 8 folders, and nothing that leads out of it. */
const PART = '[A-Za-z0-9_][A-Za-z0-9._-]*';
const PATH = new RegExp(`^(?=.{1,200}$)${PART}(/${PART}){0,8}$`);
export const isPath = (v: unknown): v is string => typeof v === 'string' && PATH.test(v);

const FOLDER = /^https?:\/\/[^/?#\\\s]+\/[mg]\/([a-z0-9.-]+)\/[a-f0-9]{8,64}(-[a-z0-9]{1,32})?\/$/;

const NAME_MOST = 40;
const ABOUT_MOST = 80;
const DESCRIPTION_MOST = 2000;
const NEWS_MOST = 500;
const SCREENS_MOST = 6;
const ITEMS_MOST = 100;
const RELEASES_MOST = 30;
const SECTIONS_MOST = 12;

export type Raw = Record<string, unknown>;
export const isRaw = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);

export const readKind = (v: unknown): Kind | null => (KINDS.includes(v as Kind) ? (v as Kind) : null);
export const readCategory = (v: unknown, kind: Kind): string => ((CATEGORIES[kind] as readonly string[]).includes(v as string) ? (v as string) : 'other');

export function readAge(v: unknown): Age | null {
  const n = typeof v === 'string' ? Number(/^(\d{1,2})\+$/.exec(v)?.[1]) : NaN;
  return AGES.includes(n as Age) ? (n as Age) : null;
}

export function readTime(v: unknown): number {
  const at = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isFinite(at) ? at : 0;
}

export const readCount = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(Math.min(v, Number.MAX_SAFE_INTEGER)) : 0);

/** From start to end, in thousandths across and down. */
export function readLine(raw: unknown): Line | undefined {
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 64) return undefined;
  const line = raw.map((at) => (Array.isArray(at) && at.length === 2 && at.every((v) => typeof v === 'number' && Number.isFinite(v)) ? ([at[0], at[1]].map((v) => Math.min(1000, Math.max(0, Math.round(v)))) as [number, number]) : null));
  return line.every((at) => at !== null) ? line : undefined;
}

/** In both languages, or in the one there is. */
export function readWords(raw: unknown, most: number, long = false): Words | null {
  if (!isRaw(raw)) return null;
  const read = long ? paragraphs : oneLine;
  const pt = read(raw.pt, most);
  const en = read(raw.en, most);
  return pt || en ? { pt: (pt ?? en)!, en: (en ?? pt)! } : null;
}

/** An address of ours, whole: they come from the root of the server when they are on the one that was asked. */
const whole = (v: unknown, api: string): string | null => {
  if (typeof v !== 'string' || v.length > 600) return null;
  return v.startsWith('/') && !v.startsWith('//') ? api.replace(/\/+$/, '') + v : v;
};

/** The folder of one creation, and only of that one. */
export function readFolder(v: unknown, api: string, id: string): string | null {
  const url = whole(v, api);
  return url && FOLDER.exec(url)?.[1] === id ? url : null;
}

/**
 * A file in the folder of this creation. A picture from anywhere else would tell
 * whoever has it there that somebody is looking.
 */
export function readFile(v: unknown, api: string, id: string): string | null {
  const url = whole(v, api);
  if (!url) return null;
  const at = /^https?:\/\/[^/?#\\\s]+\/[mg]\/[^/]+\/[^/]+\//.exec(url)?.[0];
  if (!at || FOLDER.exec(at)?.[1] !== id) return null;
  return isPath(url.slice(at.length).replace('{hue}', 'x').replace('{scheme}', 'x')) ? url : null;
}

export function readMaker(raw: unknown): Maker | null {
  if (!isRaw(raw) || typeof raw.handle !== 'string' || !HANDLE.test(raw.handle)) return null;
  const avatar = typeof raw.avatar === 'string' && raw.avatar.length < 600 ? raw.avatar : undefined;
  return { handle: raw.handle, name: oneLine(raw.name, NAME_MOST) ?? raw.handle, verified: raw.verified === true, ...(avatar ? { avatar } : {}) };
}

export function readItem(raw: unknown, api: string): Item | null {
  if (!isRaw(raw) || !isCreationId(raw.id)) return null;
  const { id } = raw;
  const kind = readKind(raw.kind);
  const name = oneLine(raw.name, NAME_MOST);
  const about = readWords(raw.about, ABOUT_MOST);
  const age = readAge(raw.age_rating);
  const by = readMaker(raw.creator);
  // Without its age nobody can be kept from it, so it is not shown to anybody.
  if (!kind || !name || !about || !age || !by) return null;
  const icon = readFile(raw.icon, api, id);
  const cover = readFile(raw.cover, api, id);
  const design = kind === 'theme' ? readFile(raw.design, api, id) : null;
  const line = kind === 'game' ? readLine(raw.line) : undefined;
  return {
    id,
    kind,
    name,
    about,
    category: readCategory(raw.category, kind),
    release: typeof raw.release === 'string' && RELEASE.test(raw.release) ? raw.release : '',
    age,
    ...(icon ? { icon } : {}),
    ...(cover ? { cover } : {}),
    ...(line ? { line } : {}),
    ...(design ? { design } : {}),
    by,
    users: readCount(raw.users),
    size: readCount(raw.size),
    updated: readTime(raw.updated_at),
    // The name of one of ours cannot be taken: they are the ones with no dot in it.
    house: raw.house === true && isHouse(id),
  };
}

export function readItems(raw: unknown, api: string, most = ITEMS_MOST): Item[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.slice(0, most).flatMap((it) => {
    const item = readItem(it, api);
    if (!item || seen.has(item.id)) return [];
    seen.add(item.id);
    return [item];
  });
}

export function readPage(raw: unknown, api: string): Page {
  if (!isRaw(raw)) return { items: [], next: null };
  return { items: readItems(raw.items, api), next: typeof raw.next === 'string' && raw.next.length < 400 ? raw.next || null : null };
}

export function readHome(raw: unknown, api: string): Home {
  if (!isRaw(raw) || !Array.isArray(raw.sections)) return { open: false, sections: [] };
  return {
    open: raw.open === true,
    sections: raw.sections.slice(0, SECTIONS_MOST).flatMap((s): Section[] => {
      const title = isRaw(s) ? readWords(s.title, NAME_MOST) : null;
      if (!isRaw(s) || !title || typeof s.id !== 'string') return [];
      const kind = readKind(s.kind);
      const items = readItems(s.items, api);
      return items.length ? [{ id: s.id.slice(0, 40), title, ...(kind ? { kind } : {}), items }] : [];
    }),
  };
}

/** Base64, the two alphabets of it. */
const SIGNATURE = /^[A-Za-z0-9+/_-]{86}(==)?$/;
/** Two thousand files, with a hash each. */
const SEAL_MOST = 1_200_000;

/** The seal with its signature, as text. Nothing of it is believed before `openSeal`. */
export function readSealed(raw: unknown): Sealed | null {
  if (!isRaw(raw) || typeof raw.seal !== 'string' || raw.seal.length > SEAL_MOST) return null;
  if (typeof raw.signature !== 'string' || !SIGNATURE.test(raw.signature)) return null;
  return typeof raw.key === 'string' && /^[a-f0-9]{8}$/.test(raw.key) ? { seal: raw.seal, signature: raw.signature, key: raw.key } : null;
}

function readReleases(raw: unknown): PastRelease[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, RELEASES_MOST).flatMap((r) => {
    if (!isRaw(r) || typeof r.release !== 'string' || !RELEASE.test(r.release)) return [];
    const news = readWords(r.news, NEWS_MOST, true);
    return [{ release: r.release, at: readTime(r.published_at ?? r.at), ...(news ? { news } : {}) }];
  });
}

export function readCreation(raw: unknown, api: string): Creation | null {
  const item = readItem(raw, api);
  if (!item || !isRaw(raw)) return null;
  const url = readFolder(raw.url, api, item.id);
  const sealed = readSealed(raw);
  // One that is not ours and has no seal is nothing that can be opened.
  if (!url || (!sealed && !item.house)) return null;
  const closed = readFolder(raw.url_closed, api, item.id);
  const description = readWords(raw.description, DESCRIPTION_MOST, true);
  const news = readWords(raw.news, NEWS_MOST, true);
  return {
    ...item,
    ...(description ? { description } : {}),
    ...(news ? { news } : {}),
    screens: Array.isArray(raw.screens) ? raw.screens.slice(0, SCREENS_MOST).flatMap((s) => readFile(s, api, item.id) ?? []) : [],
    permissions: readPermissions(raw.permissions, item.kind),
    network: readHosts(raw.network),
    releases: readReleases(raw.versions),
    sealed,
    url,
    ...(closed ? { closed } : {}),
    favorite: raw.favorite === true,
    blocked: raw.blocked === true,
  };
}

/** What is to be opened, as its seal says it. The seal is only believed once it was opened. */
export function creationOf(raw: Raw, name: string, api: string): Creation | null {
  try {
    const seal: unknown = typeof raw.seal === 'string' ? JSON.parse(raw.seal) : null;
    if (isRaw(seal)) {
      name ||= String(seal.id);
      return readCreation({ ...raw, id: seal.id, kind: seal.kind, release: seal.release, name, about: raw.about ?? { pt: name, en: name }, age_rating: seal.age_rating, size: seal.size, creator: { handle: seal.creator, name: seal.creator }, permissions: seal.permissions, network: seal.network }, api);
    }
  } catch {
    // With no seal that can be read there is nothing to open, and the page says so.
  }
  return null;
}
