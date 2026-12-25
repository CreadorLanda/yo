import { HANDLE, isRaw, readCount, readItem, readKind, readMaker, readTime, readWords, RELEASE, type Item, type Kind, type Maker, type Words } from '@/data/creations/model';
import type { Channel } from '@/data/creations/seal';
import { oneLine, paragraphs } from '@/data/plain-words';

/**
 * What the server tells whoever creates of what they made (docs/tech/creators.md,
 * sections 4.1 to 4.7), in shapes that the rest of the app can count on. Pure.
 */
export const STATES = ['checking', 'review', 'approved', 'public', 'refused', 'withdrawn', 'replaced', 'off', 'expired'] as const;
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
  /** What its creator wrote for whoever looks at it. */
  notes?: string;
  /** What the team wrote when it said no. */
  reason?: string;
  findings: Finding[];
};

export type Me = Maker & { about?: string; site?: string; strikes: number; closed: boolean };
/** `open`: anybody may become a creator. Otherwise only who was invited. */
export type Standing = { me: Me | null; open: boolean; terms: number };

export type Mine = Item & { listed: boolean; now: MyVersion | null; last: MyVersion | null; versions: MyVersion[]; counts: { testers: number; errors: number; feedback: number } };

export type Computer = { id: string; name: string; since: number; used: number };
export type Asking = { name: string; at: number };
export type Tester = Person & { state: 'invited' | 'in'; release?: string; opened: number; seconds: number; fps?: number; errors: number; seen: number };
export type Person = { id: string; username: string; name: string; avatar?: string };
export type Invite = { code: string; link: string; uses: number; used: number; ends: number };
export type Broken = { id: string; message: string; stack?: string; count: number; people: number; release: string; devices: string[]; first: number; last: number };
export type Comment = { id: string; by: Person; text: string; picture?: string; release: string; device: string; at: number };
export type Numbers = { users: number; days: { day: string; users: number }[] };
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
    sent: readTime(raw.sent_at),
    decided: readTime(raw.decided_at),
    published: readTime(raw.published_at),
    ends: readTime(raw.expires_at),
    size: readCount(raw.size),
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
  return { ...maker, ...(about ? { about } : {}), ...(site ? { site } : {}), strikes: Math.min(3, readCount(raw.strikes)), closed: raw.state === 'closed' };
}

/** Only a page of the web, whatever was written. */
export function readSite(v: unknown): string | null {
  const text = oneLine(v, 200);
  if (!text) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`);
    return (url.protocol === 'https:' || url.protocol === 'http:') && url.hostname.includes('.') ? url.toString() : null;
  } catch {
    return null;
  }
}

export const readStanding = (raw: unknown): Standing =>
  isRaw(raw) ? { me: readMe(raw.creator), open: raw.open === true, terms: Math.max(1, readCount(raw.terms)) } : { me: null, open: false, terms: 1 };

export function readMine(raw: unknown, api: string): Mine | null {
  const item = readItem(raw, api);
  if (!item || !isRaw(raw)) return null;
  const counts = isRaw(raw.counts) ? raw.counts : {};
  const versions = list(raw.versions, readVersion);
  return {
    ...item,
    listed: raw.listed !== false,
    now: readVersion(raw.public),
    last: readVersion(raw.last) ?? versions[0] ?? null,
    versions,
    counts: { testers: readCount(counts.testers), errors: readCount(counts.errors), feedback: readCount(counts.feedback) },
  };
}
export const readMineList = (raw: unknown, api: string): Mine[] => (isRaw(raw) ? list(raw.items, (it) => readMine(it, api)) : []);

export const readComputers = (raw: unknown): Computer[] =>
  isRaw(raw)
    ? list(raw.computers, (c) => {
        const own = isRaw(c) ? id(c.id) : null;
        return own && isRaw(c) ? { id: own, name: short(c.name, 60) ?? '?', since: readTime(c.signed_in_at), used: readTime(c.used_at) } : null;
      })
    : [];

export const readAsking = (raw: unknown): Asking | null => (isRaw(raw) ? { name: short(raw.name, 60) ?? '?', at: readTime(raw.asked_at) } : null);

function readPerson(raw: unknown): Person | null {
  if (!isRaw(raw)) return null;
  const own = id(raw.user_id);
  const username = short(raw.username, 60);
  if (!own || !username) return null;
  const avatar = picture(raw.avatar);
  return { id: own, username, name: short(raw.name, 60) ?? username, ...(avatar ? { avatar } : {}) };
}

export const readTesters = (raw: unknown): { testers: Tester[]; most: number } => ({
  testers: isRaw(raw)
    ? list(raw.testers, (it) => {
        const person = readPerson(it);
        if (!person || !isRaw(it)) return null;
        const fps = readCount(it.fps);
        return {
          ...person,
          state: it.state === 'in' ? 'in' : 'invited',
          ...(release(it.release) ? { release: release(it.release) } : {}),
          opened: readCount(it.opened),
          seconds: readCount(it.seconds),
          ...(fps ? { fps } : {}),
          errors: readCount(it.errors),
          seen: readTime(it.seen_at),
        };
      })
    : [],
  most: (isRaw(raw) && readCount(raw.max)) || 100,
});

export const readInvites = (raw: unknown): Invite[] => (isRaw(raw) ? list(raw.invites, readInvite) : []);
export function readInvite(raw: unknown): Invite | null {
  if (!isRaw(raw)) return null;
  const code = id(raw.code);
  const link = typeof raw.link === 'string' && /^(https?|zwosocial):\/\//.test(raw.link) ? raw.link.slice(0, 300) : null;
  return code && link ? { code, link, uses: readCount(raw.uses), used: readCount(raw.used), ends: readTime(raw.expires_at) } : null;
}

export const readErrors = (raw: unknown): Broken[] =>
  isRaw(raw)
    ? list(raw.errors, (it) => {
        const own = isRaw(it) ? id(it.id) : null;
        const message = isRaw(it) ? paragraphs(it.message, 1000) : null;
        if (!own || !message || !isRaw(it)) return null;
        const stack = typeof it.stack === 'string' && it.stack ? it.stack.slice(0, 8000) : undefined;
        return {
          id: own, message, ...(stack ? { stack } : {}),
          count: Math.max(1, readCount(it.count)), people: readCount(it.people), release: release(it.release),
          devices: list(it.devices, (d) => oneLine(d, 80), 12),
          first: readTime(it.first_at), last: readTime(it.last_at),
        };
      })
    : [];

export const readComments = (raw: unknown): { items: Comment[]; next: string | null } => ({
  items: isRaw(raw)
    ? list(raw.items, (it) => {
        const own = isRaw(it) ? id(it.id) : null;
        const by = isRaw(it) ? readPerson(it.by) : null;
        if (!own || !by || !isRaw(it)) return null;
        const shot = picture(it.picture);
        return { id: own, by, text: paragraphs(it.text, 1000) ?? '', ...(shot ? { picture: shot } : {}), release: release(it.release), device: short(it.device, 80) ?? '', at: readTime(it.at) };
      })
    : [],
  next: isRaw(raw) && typeof raw.next === 'string' && raw.next ? raw.next.slice(0, 400) : null,
});

/** One number for each day, with a zero where nothing was said, the oldest first. */
export function readNumbers(raw: unknown, now: number, days = 30): Numbers {
  const told = new Map<string, number>();
  if (isRaw(raw) && Array.isArray(raw.days)) for (const d of raw.days.slice(0, DAYS_MOST)) if (isRaw(d) && typeof d.day === 'string') told.set(d.day.slice(0, 10), readCount(d.users));
  return {
    users: isRaw(raw) ? readCount(raw.users) : 0,
    days: Array.from({ length: days }, (_, i) => {
      const day = new Date(now - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
      return { day, users: told.get(day) ?? 0 };
    }),
  };
}

export const readSessions = (raw: unknown): Session[] => (isRaw(raw) ? list(raw.sessions, readSession, 12) : []);
export function readSession(raw: unknown): Session | null {
  if (!isRaw(raw)) return null;
  const session = id(raw.session);
  const kind = readKind(raw.kind);
  return session && kind ? { session, kind, name: short(raw.name, 40) ?? '', turn: readCount(raw.turn), opened: readTime(raw.opened_at), ends: readTime(raw.expires_at) } : null;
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
