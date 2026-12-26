import { creationOf, isCreationId, isPath, isRaw, readCount, readItem, readKind, readMaker, readTime, type Creation, type Item, type Kind, type Maker, type Raw } from '@/data/creations/model';
import { isPermission, readHosts, type Permission } from '@/data/creations/permissions';
import { readFinding, readNote, readVersion, type Finding, type MyVersion, type Note, type Part } from '@/data/creations/studio-model';
import { oneLine, paragraphs } from '@/data/plain-words';

/** What the team sees of what waits for it (docs/tech/creators.md, section 4.8), in shapes that the pages can count on. Pure. */

/** Why somebody has to look: nobody ever did, it asks for more than before, its creator had warnings, or it is a sample of what the checks let out. */
export const WHYS = ['first', 'more', 'strikes', 'sample'] as const;
export type Why = (typeof WHYS)[number];
export type Reviewee = Maker & { id: string; strikes: number; closed: boolean; /** Why it was closed. */ why?: string; made: number; since: number };
export type Waiting = { id: string; item: Item; version: MyVersion; by: Reviewee; why: Why };

export type Diff<T = string> = { added: T[]; changed: string[]; removed: T[] };
export type FieldChange = { field: string; before: string; after: string };
export type Review = {
  version: MyVersion;
  item: { id: string; kind: Kind; name: string };
  by: Reviewee;
  /** The last one that was in the gallery. */
  previous: MyVersion | null;
  changes: { files: Diff; permissions: Diff<Permission>; hosts: Diff; fields: FieldChange[] };
  asks: Permission[];
  hosts: string[];
  findings: Finding[];
  /** How many people told of it and were not answered yet. */
  reports: number;
  /** To run it, for a day. Null when its files are gone or it is switched off. */
  creation: Creation | null;
  /** At the top of the gallery. */
  featured: boolean;
};

export type Told = {
  id: string;
  creation: string;
  name: string;
  build: string;
  release: string;
  item: Item | null;
  off: boolean;
  /** Its creator deleted their account, and phones still have it. */
  gone: boolean;
  by: Maker | null;
  /** Who told of it. Its creator never hears. */
  from: string;
  reason: string;
  note?: string;
  /** How many more open ones there are about the same thing. */
  others: number;
  at: number;
  outcome?: 'nothing' | 'off' | 'strike';
  answer?: string;
};

const PAGE_MOST = 100;
const FILES_MOST = 5000;
const each = <T>(raw: unknown, read: (it: unknown) => T | null, most = PAGE_MOST): T[] => (Array.isArray(raw) ? raw.slice(0, most).flatMap((it) => read(it) ?? []) : []);
const next = (raw: unknown): string | null => (typeof raw === 'string' && raw && raw.length < 200 ? raw : null);
const uuid = (raw: unknown): string => (typeof raw === 'string' && /^[0-9a-fA-F-]{8,64}$/.test(raw) ? raw : '');

export function readReviewee(raw: unknown): Reviewee | null {
  const maker = readMaker(raw);
  const why = isRaw(raw) ? paragraphs(raw.closed_reason, 1000) : null;
  return maker && isRaw(raw) ? { ...maker, ...(why ? { why } : {}), since: readTime(raw.created_at), id: uuid(raw.id), strikes: Math.min(3, readCount(raw.strikes)), closed: typeof raw.closed_at === 'string', made: readCount(raw.creations) } : null;
}

function readWaiting(raw: unknown, api: string): Waiting | null {
  if (!isRaw(raw)) return null;
  const version = readVersion(raw);
  const item = readItem(raw.item, api);
  const by = readReviewee(raw.creator);
  // A reason that this app has no word for is still a reason to look at all of it.
  return version && item && by ? { id: version.build, item, version, by, why: WHYS.find((w) => w === raw.why) ?? 'first' } : null;
}

export const readQueue = (raw: unknown, api: string): Part<Waiting> & { total: number } =>
  isRaw(raw) ? { items: each(raw.items, (it) => readWaiting(it, api)), next: next(raw.next), total: readCount(raw.total) } : { items: [], next: null, total: 0 };

const paths = (raw: unknown) => each(raw, (p) => (isPath(p) ? p : null), FILES_MOST);
const field = (raw: unknown): FieldChange | null => {
  if (!isRaw(raw)) return null;
  const name = oneLine(raw.field, 40);
  return name ? { field: name, before: paragraphs(raw.before, 2000) ?? '', after: paragraphs(raw.after, 2000) ?? '' } : null;
};

/** What its manifest says of how it is shown, with each picture where its files are. */
function withPictures(raw: Raw): Raw {
  const { manifest: m, url } = raw;
  if (!isRaw(m) || typeof url !== 'string') return raw;
  const at = (file: unknown) => (typeof file === 'string' && file ? url + file : undefined);
  const screens = Array.isArray(m.screens) ? m.screens.map(at) : [];
  return { ...raw, about: m.about, description: m.description, category: m.category, line: m.line, icon: at(m.icon), cover: at(m.cover) ?? screens[0], design: at(m.theme), screens };
}

export function readReview(raw: unknown, api: string): Review | null {
  if (!isRaw(raw) || !isRaw(raw.version)) return null;
  const version = readVersion(raw.version);
  const kind = readKind(raw.version.kind);
  const by = readReviewee(raw.creator);
  const { creation: id } = raw.version;
  if (!version || !kind || !by || !isCreationId(id)) return null;
  const name = (isRaw(raw.manifest) && oneLine(raw.manifest.name, 40)) || id;
  const { files, permissions, network, fields } = isRaw(raw.changes) ? raw.changes : ({} as Record<string, unknown>);
  const part = (of: unknown): Record<string, unknown> => (isRaw(of) ? of : {});
  const granted = (of: unknown) => each(of, (p) => (isPermission(p) ? p : null));
  const creation = creationOf(withPictures(raw), name, api);
  return {
    version,
    item: { id, kind, name },
    by,
    previous: readVersion(raw.previous),
    changes: {
      files: { added: paths(part(files).added), changed: paths(part(files).changed), removed: paths(part(files).removed) },
      permissions: { added: granted(part(permissions).added), changed: [], removed: granted(part(permissions).removed) },
      hosts: { added: readHosts(part(network).added), changed: [], removed: readHosts(part(network).removed) },
      fields: each(fields, field),
    },
    asks: granted(raw.version.permissions),
    hosts: readHosts(raw.version.network),
    findings: each(raw.findings, readFinding, 200),
    reports: readCount(raw.reports),
    creation: creation?.id === id && creation.kind === kind ? creation : null,
    featured: raw.featured === true,
  };
}

const OUTCOMES = ['nothing', 'off', 'strike'] as const;

function readTold(raw: unknown, api: string): Told | null {
  if (!isRaw(raw) || !isCreationId(raw.creation) || !uuid(raw.id)) return null;
  const note = paragraphs(raw.note, 1000);
  const answer = paragraphs(raw.answer, 1000);
  const outcome = OUTCOMES.find((o) => o === raw.outcome);
  return {
    id: uuid(raw.id),
    creation: raw.creation,
    name: oneLine(raw.name, 40) ?? raw.creation,
    build: uuid(raw.build),
    release: oneLine(raw.release, 20) ?? '',
    item: readItem(raw.item, api),
    off: raw.off === true,
    gone: raw.gone === true,
    by: readMaker(raw.creator),
    from: oneLine(raw.reporter, 60) ?? '',
    reason: oneLine(raw.reason, 20) ?? 'other',
    ...(note ? { note } : {}),
    others: readCount(raw.others),
    at: readTime(raw.created_at),
    ...(outcome ? { outcome } : {}),
    ...(answer ? { answer } : {}),
  };
}

export const readReports = (raw: unknown, api: string): Part<Told> & { total: number } =>
  isRaw(raw) ? { items: each(raw.items, (it) => readTold(it, api)), next: next(raw.next), total: readCount(raw.total) } : { items: [], next: null, total: 0 };

/**
 * What somebody of the team looks at before they say yes. Each is a question
 * with one answer, and a yes needs all of them.
 */
export const CHECKS = ['opens', 'asks', 'age', 'honest', 'safe', 'own'] as const;
export type Check = (typeof CHECKS)[number];
export type Checklist = Record<Check, boolean>;
export const NOTHING_CHECKED: Checklist = { opens: false, asks: false, age: false, honest: false, safe: false, own: false };
export const allChecked = (list: Checklist): boolean => CHECKS.every((c) => list[c]);

/** What can be done now with a version, for somebody who decides. */
export function waysOf(v: Pick<MyVersion, 'state'>): { decides: boolean; out: boolean; off: boolean } {
  return { decides: v.state === 'review', out: v.state === 'public', off: v.state === 'off' };
}

/** A list that is asked for by how many are here already. */
function byCount<T>(raw: unknown, from: number, read: (it: unknown) => T | null): Part<T> & { total: number } {
  if (!isRaw(raw) || !Array.isArray(raw.items)) return { items: [], next: null, total: 0 };
  const [came, total] = [raw.items.length, readCount(raw.total)];
  return { items: each(raw.items, read), next: came && from + came < total ? String(from + came) : null, total };
}

export const readCreators = (raw: unknown, from = 0) =>
  byCount(raw, from, (it) => {
    const by = readReviewee(it);
    return by?.id ? by : null;
  });

/** Who may become a creator while it is by invitation. `handle` is there once they did. */
export type Guest = { id: string; username: string; name: string; handle: string | null; at: number };
export const readGuests = (raw: unknown, from = 0) =>
  byCount(raw, from, (it): Guest | null => {
    if (!isRaw(it) || !uuid(it.user_id)) return null;
    const username = oneLine(it.username, 40) ?? '';
    return { id: uuid(it.user_id), username, name: oneLine(it.name, 60) || username, handle: oneLine(it.handle, 40) || null, at: readTime(it.created_at) };
  });

/** What a creator said to the team, with whose it is and what it is about. */
export type TeamNote = Note & { by: Reviewee; item: Item | null; build: string; off: boolean };
export const readTeamNotes = (raw: unknown, api: string): Part<TeamNote> & { total: number } =>
  isRaw(raw)
    ? {
        items: each(raw.items, (it) => {
          const note = readNote(it);
          const by = isRaw(it) ? readReviewee(it.creator) : null;
          return note && by && isRaw(it) ? { ...note, by, item: readItem(it.item, api), build: uuid(it.build), off: it.off === true } : null;
        }),
        next: next(raw.next),
        total: readCount(raw.total),
      }
    : { items: [], next: null, total: 0 };
