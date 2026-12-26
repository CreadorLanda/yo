import { isRaw, readItem, readTime, RELEASE, type Item } from '@/data/creations/model';
import { paragraphs } from '@/data/plain-words';

/** What somebody was invited to test (docs/tech/creators.md, section 4.7), as this app understands it. Pure. */
export type Trial = {
  item: Item;
  release: string;
  build: string;
  /** When the test ends. */
  ends: number;
  /** What its creator asks of whoever tries it. */
  notes?: string;
  state: 'invited' | 'in';
};

/** What the creator will know of whoever says yes. The app has a sentence for each, and shows them all if one is new to it. */
export const SEES = ['name', 'version', 'runs', 'errors'] as const;
export type Sees = (typeof SEES)[number];
export type Invitation = { item: Item; sees: readonly Sees[]; in: boolean; ends: number; notes?: string };

/** Which version a comment is about: the one of the test that is on the phone, which may be an older one, and never the one of the gallery. */
export const buildTested = (trial: Pick<Trial, 'build'>, here: { channel: string; build: string; over?: true | boolean } | undefined): string => (here?.channel === 'beta' && !here.over ? here.build : trial.build);

const LIST_MOST = 100;
const buildOf = (raw: unknown) => (typeof raw === 'string' ? raw.slice(0, 64) : '');
const notesOf = (raw: unknown) => {
  const notes = paragraphs(raw, 1000);
  return notes ? { notes } : {};
};

export function readTrial(raw: unknown, api: string): Trial | null {
  if (!isRaw(raw)) return null;
  const item = readItem(raw.creation, api);
  if (!item) return null;
  const release = typeof raw.version === 'string' && RELEASE.test(raw.version) ? raw.version : item.release;
  return { item, release, build: buildOf(raw.build), ends: readTime(raw.expires_at), ...notesOf(raw.notes), state: raw.state === 'in' ? 'in' : 'invited' };
}

export const readTrials = (raw: unknown, api: string): Trial[] => (isRaw(raw) && Array.isArray(raw.items) ? raw.items.slice(0, LIST_MOST).flatMap((it) => readTrial(it, api) ?? []) : []);

/** The test of one creation, as it is opened: flat, with the item in the middle of the rest. */
export function readTest(raw: unknown, api: string): Trial | null {
  if (!isRaw(raw)) return null;
  const item = readItem(raw, api);
  return item ? { item, release: item.release, build: buildOf(raw.build), ends: readTime(raw.expires_at), ...notesOf(raw.notes), state: raw.state === 'in' ? 'in' : 'invited' } : null;
}

export function readInvitation(raw: unknown, api: string): Invitation | null {
  if (!isRaw(raw)) return null;
  const item = readItem(raw.creation, api);
  if (!item) return null;
  const told = Array.isArray(raw.sees) ? raw.sees : [];
  // Something it does not know how to say is no reason to say less.
  const sees = told.length && told.every((s) => SEES.includes(s as Sees)) ? SEES.filter((s) => told.includes(s)) : SEES;
  return { item, sees, in: raw.in === true, ends: readTime(raw.expires_at), ...notesOf(raw.notes) };
}
