import { HANDLE, isCreationId, isRaw, readCount, readItem, readKind, readMaker, readTime, readWords, RELEASE, type Item, type Kind, type Maker, type Words } from '@/data/creations/model';
import type { Channel } from '@/data/creations/seal';
import { oneLine, paragraphs } from '@/data/plain-words';

/**
 * What the server tells whoever creates of what they made (docs/tech/creators.md,
 * sections 4.1 to 4.7), in shapes that the rest of the app can count on. Pure.
 */
export const STATES = ['checking', 'review', 'approved', 'public', 'testing', 'refused', 'withdrawn', 'replaced', 'off', 'expired'] as const;
export type VersionState = (typeof STATES)[number];

export type Finding = { rule: string; level: 'error' | 'warning' | 'hint'; path?: string; line?: number; message: Words; fix?: Words };

export type MyVersion = {
  build: string;
  release: string;
  channel: Channel;
  state: VersionState;
  sent: number;
  decided: number;
  published: number;
  /** When a version for testing ends. */
  ends: number;
  size: number;
  /** Its files are still there. Without them it cannot be published again. */
  kept: boolean;
  /** What its creator wrote for whoever looks at it, or tests it. */
  notes?: string;
  /** What the team wrote when it said no. */
  reason?: string;
  findings: Finding[];
};

export type Me = Maker & { about?: string; site?: string; strikes: number; /** Of the team that runs Zwo. */ team?: true; /** Closed by the team, and why. */ closed: { reason: string } | null };
/** `open`: anybody may become a creator. Otherwise only who was invited. */
export type Standing = { me: Me | null; open: boolean; terms: number };

export type Mine = {
  id: string;
  kind: Kind;
  name: string;
  /** How the gallery shows it, or null while it is not there. */
  item: Item | null;
  listed: boolean;
  /** Switched off by the team, all of it, and why. */
  off: { reason: string } | null;
  /** The newest first. */
  versions: MyVersion[];
  /** The one that people have, and the last one that was sent. */
  now: MyVersion | null;
  last: MyVersion | null;
  counts: { users: number; testers: number; invited: number; errors: number; feedback: number };
};

export type Computer = { id: string; name: string; since: number; used: number };
export type Asking = { name: string; at: number; /** That computer is on the same network as this phone. */ near: boolean };
export type Tester = Person & { state: 'invited' | 'in'; release?: string; opened: number; seconds: number; fps?: number; device?: string; seen: number };
export type Person = { id: string; username: string; name: string; avatar?: string };
export type Invite = { code: string; link: string; uses: number; used: number; ends: number };
export type Broken = { id: string; message: string; stack?: string; count: number; release: string; device: string; first: number; last: number };
export type Comment = { id: string; by: Person; text: string; picture?: string; release: string; device: string; at: number };
export type Usage = { day: string; opened: number; seconds: number }[];
export type Session = { session: string; kind: Kind; name: string; turn: number; opened: number; ends: number };

const LIST_MOST = 100;
const DAYS_MOST = 90;
const FINDINGS_MOST = 200;

const list = <T>(raw: unknown, read: (it: unknown) => T | null | undefined, most = LIST_MOST): T[] => (Array.isArray(raw) ? raw.slice(0, most).flatMap((it) => read(it) ?? []) : []);
const short = oneLine;
const id = (v: unknown): string | null => (typeof v === 'string' && /^[A-Za-z0-9_-]{4,80}$/.test(v) ? v : typeof v === 'number' && Number.isSafeInteger(v) ? String(v) : null);
const release = (v: unknown): string => (typeof v === 'string' && RELEASE.test(v) ? v : '');
/** A picture that needs the session to be seen, or one of ours. */
const picture = (v: unknown): string | undefined => (typeof v === 'string' && v.length < 600 && /^(https?:\/\/|\/)/.test(v) ? v : undefined);

export function readFinding(raw: unknown): Finding | null {
  if (!isRaw(raw)) return null;
  const message = readWords(raw.message, 400, true);
  const fix = readWords(raw.fix, 400, true);
  const level = (['error', 'warning', 'hint'] as const).find((l) => l === raw.level);
  if (!message || !level) return null;
  const path = short(raw.path, 200);
  const line = readCount(raw.line);
  return { rule: short(raw.rule, 60) ?? '', level, message, ...(fix ? { fix } : {}), ...(path ? { path } : {}), ...(line ? { line } : {}) };
}

export function readVersion(raw: unknown): MyVersion | null {
  if (!isRaw(raw)) return null;
  const build = id(raw.build);
  const state = STATES.find((s) => s === raw.state);
  const channel = (['public', 'beta', 'dev'] as const).find((c) => c === raw.channel);
  if (!build || !state || !channel || !release(raw.release)) return null;
  const notes = paragraphs(raw.notes, 1000);
  const reason = paragraphs(raw.reason, 1000);
  return {
    build, state, channel,
    release: release(raw.release),
    sent: readTime(raw.created_at),
    decided: readTime(raw.decided_at),
    published: readTime(raw.published_at),
    ends: readTime(raw.expires_at),
    size: readCount(raw.size),
    kept: raw.kept !== false,
    ...(notes ? { notes } : {}),
    ...(reason ? { reason } : {}),
    findings: list(raw.findings, readFinding, FINDINGS_MOST),
  };
}

export function readMe(raw: unknown): Me | null {
  const maker = readMaker(raw);
  if (!maker || !isRaw(raw)) return null;
  const about = paragraphs(raw.about, 500);
  const site = readSite(raw.site);
  return { ...maker, ...(about ? { about } : {}), ...(site ? { site } : {}), strikes: Math.min(3, readCount(raw.strikes)), ...(raw.team === true ? { team: true as const } : {}), closed: raw.closed === true ? { reason: paragraphs(raw.closed_reason, 1000) ?? '' } : null };
}

/** Only a page of the open web over https, whatever was written. */
export function readSite(v: unknown): string | null {
  const text = oneLine(v, 200);
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    return url.protocol === 'https:' && !url.username && /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z][a-z0-9-]+$/i.test(url.hostname) ? url.toString() : null;
  } catch {
    return null;
  }
}

export const readStanding = (raw: unknown): Standing =>
  isRaw(raw) ? { me: readMe(raw.creator), open: raw.open === true, terms: Math.max(1, readCount(raw.terms)) } : { me: null, open: false, terms: 1 };

export function readMine(raw: unknown, api: string): Mine | null {
  if (!isRaw(raw) || !isCreationId(raw.id)) return null;
  const kind = readKind(raw.kind);
  if (!kind) return null;
  const counts = isRaw(raw.counts) ? raw.counts : {};
  const versions = list(raw.versions, readVersion);
  return {
    id: raw.id,
    kind,
    name: short(raw.name, 40) ?? raw.id,
    item: readItem(raw.item, api),
    listed: raw.listed !== false,
    off: raw.off === true ? { reason: paragraphs(raw.off_reason, 1000) ?? '' } : null,
    versions,
    now: versions.find((v) => v.state === 'public') ?? null,
    last: versions[0] ?? null,
    counts: { users: readCount(counts.users), testers: readCount(counts.testers), invited: readCount(counts.invited), errors: readCount(counts.errors), feedback: readCount(counts.feedback) },
  };
}
export const readMineList = (raw: unknown, api: string): Mine[] => (isRaw(raw) ? list(raw.items, (it) => readMine(it, api)) : []);

export const readComputers = (raw: unknown): Computer[] =>
  isRaw(raw)
    ? list(raw.items, (c) => {
        const own = isRaw(c) ? id(c.id) : null;
        return own && isRaw(c) ? { id: own, name: short(c.name, 60) ?? '?', since: readTime(c.created_at), used: readTime(c.last_used_at) } : null;
      })
    : [];

export const readAsking = (raw: unknown): Asking | null => (isRaw(raw) ? { name: short(raw.name, 60) ?? '?', at: readTime(raw.asked_at), near: raw.same_network === true } : null);

function readPerson(raw: unknown): Person | null {
  if (!isRaw(raw)) return null;
  const own = id(raw.user_id);
  if (!own) return null;
  // Empty for somebody who does not show it to people they do not know.
  const username = short(raw.username, 60) ?? '';
  const avatar = picture(raw.avatar);
  return { id: own, username, name: short(raw.name, 60) ?? (username || '?'), ...(avatar ? { avatar } : {}) };
}

/** As many as may test one thing. */
export const TESTERS_MOST = 100;
export const readTesters = (raw: unknown): Tester[] =>
  isRaw(raw)
    ? list(raw.items, (it) => {
        const person = readPerson(it);
        if (!person || !isRaw(it)) return null;
        const fps = readCount(it.fps);
        const device = short(it.device, 80);
        return {
          ...person,
          state: it.state === 'in' ? 'in' : 'invited',
          ...(release(it.release) ? { release: release(it.release) } : {}),
          opened: readCount(it.opened),
          seconds: readCount(it.seconds),
          ...(fps ? { fps } : {}),
          ...(device ? { device } : {}),
          seen: readTime(it.last_seen_at),
        };
      })
    : [];

export const readInvites = (raw: unknown): Invite[] => (isRaw(raw) ? list(raw.items, readInvite) : []);
export function readInvite(raw: unknown): Invite | null {
  if (!isRaw(raw)) return null;
  const code = id(raw.code);
  const link = typeof raw.link === 'string' && /^(https?|zwosocial):\/\//.test(raw.link) ? raw.link.slice(0, 300) : null;
  return code && link ? { code, link, uses: readCount(raw.uses), used: readCount(raw.used), ends: readTime(raw.expires_at) } : null;
}

/** Part of a list that goes on, the last thing first. */
export type Part<T> = { items: T[]; next: string | null };
const partOf = <T>(raw: unknown, read: (it: unknown) => T | null): Part<T> => ({
  items: isRaw(raw) ? list(raw.items, read) : [],
  next: isRaw(raw) && typeof raw.next === 'string' && raw.next ? raw.next.slice(0, 400) : null,
});

export const readErrors = (raw: unknown): Part<Broken> =>
  partOf(raw, (it) => {
    const own = isRaw(it) ? id(it.id) : null;
    const message = isRaw(it) ? paragraphs(it.message, 1000) : null;
    if (!own || !message || !isRaw(it)) return null;
    const stack = typeof it.stack === 'string' && it.stack ? it.stack.slice(0, 8000) : undefined;
    return {
      id: own, message, ...(stack ? { stack } : {}),
      count: Math.max(1, readCount(it.count)), release: release(it.release), device: short(it.device, 80) ?? '',
      first: readTime(it.first_at), last: readTime(it.last_at),
    };
  });

export const readComments = (raw: unknown): Part<Comment> =>
  partOf(raw, (it) => {
    const own = isRaw(it) ? id(it.id) : null;
    const by = readPerson(it);
    if (!own || !by || !isRaw(it)) return null;
    const shot = picture(it.picture);
    return { id: own, by, text: paragraphs(it.text, 1000) ?? '', ...(shot ? { picture: shot } : {}), release: release(it.release), device: short(it.device, 80) ?? '', at: readTime(it.created_at) };
  });

/** How much the people who test it used it, on each day, with a zero where nobody did, the oldest first. */
export function readUsage(raw: unknown, now: number, days = 30): Usage {
  const told = new Map<string, { opened: number; seconds: number }>();
  if (isRaw(raw) && Array.isArray(raw.days)) {
    for (const d of raw.days.slice(0, DAYS_MOST)) if (isRaw(d) && typeof d.day === 'string') told.set(d.day.slice(0, 10), { opened: readCount(d.opened), seconds: readCount(d.seconds) });
  }
  return Array.from({ length: days }, (_, i) => {
    const day = new Date(now - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
    return { day, ...(told.get(day) ?? { opened: 0, seconds: 0 }) };
  });
}

export const readSessions = (raw: unknown): Session[] => (isRaw(raw) ? list(raw.items, readSession, 12) : []);
export function readSession(raw: unknown): Session | null {
  if (!isRaw(raw)) return null;
  const session = id(raw.session);
  const kind = readKind(raw.kind);
  return session && kind ? { session, kind, name: short(raw.name, 40) ?? '', turn: readCount(raw.turn), opened: readTime(raw.created_at), ends: readTime(raw.expires_at) } : null;
}

/** What somebody may be called as a creator, while it is being written. `null`: it may. */
export function wrongHandle(handle: string): 'short' | 'shape' | 'edges' | null {
  if (handle.length < 3) return 'short';
  if (!HANDLE.test(handle)) return 'shape';
  return /^-|-$|--/.test(handle) ? 'edges' : null;
}
/** A handle made out of a name: no accents, and a dash where the words part. */
export const handleFrom = (name: string): string =>
  name.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/, '');

/** Something that a creator said to the team, about one of theirs or about the account, and what came back. */
export type Note = { id: string; creation?: string; name?: string; release?: string; text: string; at: number; open: boolean; answer?: string };
const NOTE_MOST = 1000;

export function readNote(raw: unknown): Note | null {
  if (!isRaw(raw) || typeof raw.id !== 'string' || !/^[0-9a-fA-F-]{8,64}$/.test(raw.id)) return null;
  const text = paragraphs(raw.text, NOTE_MOST);
  if (!text) return null;
  const answer = paragraphs(raw.answer, NOTE_MOST);
  const about = isCreationId(raw.creation) ? { creation: raw.creation, name: oneLine(raw.name, 40) ?? raw.creation } : {};
  const release = oneLine(raw.release, 20);
  return { id: raw.id, ...about, ...(release ? { release } : {}), text, at: readTime(raw.created_at), open: typeof raw.closed_at !== 'string', ...(answer ? { answer } : {}) };
}
export const readNotes = (raw: unknown): Note[] => (isRaw(raw) && Array.isArray(raw.items) ? raw.items.slice(0, 100).flatMap((it) => readNote(it) ?? []) : []);
