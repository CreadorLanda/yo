/**
 * When a group event happens (#336): read from its message, worked out in its
 * own time zone, and shown in the reader's. Pure, for tests.
 *
 * The server does the same arithmetic for reminders, in
 * server/internal/platform/eventtime: a change here is a change there.
 */
import type { MessageAttachment } from '@/data/mock';

export const EVENT_REPEATS = ['none', 'daily', 'weekly', 'monthly'] as const;

/** Minutes before; 0 is none. */
const REMINDERS = [0, 10, 30, 60, 1440];

/**
 * The reminders that can be chosen. One as long as the repeat or longer would
 * fall on the start before it, and the server refuses it.
 */
export function remindersFor(repeat: EventRepeat): number[] {
  return repeat === 'daily' ? REMINDERS.filter((n) => n < 1440) : REMINDERS;
}
export type EventRepeat = (typeof EVENT_REPEATS)[number];

export const TITLE_MAX = 80;
export const PLACE_MAX = 120;
export const LINK_MAX = 500;
export const DESCRIPTION_MAX = 1000;

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** An event with real times, as opposed to the cards older versions sent. */
export type GroupEvent = {
  title: string;
  startsAt: number;
  endsAt: number;
  /** IANA name. A weekly event keeps its hour there when the clocks change. */
  timeZone: string;
  repeat: EventRepeat;
  reminderMinutes?: number;
  location?: string;
  description?: string;
  /** Where the call is: a link, or the group's own call. */
  link?: string;
  groupCall?: boolean;
};

export type EventAttachment = Extract<MessageAttachment, { kind: 'event' }>;

/** What the server is told: only when. */
export type EventScheduleDTO = {
  starts_at: string;
  ends_at: string;
  time_zone: string;
  repeat: EventRepeat;
  reminder_minutes?: number;
};

const words = (v: unknown, max: number): string | undefined => {
  if (typeof v !== 'string') return undefined;
  const s = v.trim().slice(0, max);
  return s || undefined;
};

/** Only a web address: whoever wrote the event chose this. */
export function callLink(v: unknown): string | undefined {
  const s = words(v, LINK_MAX);
  if (!s) return undefined;
  const url = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  return /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(url) ? url : undefined;
}

export function knownZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}

/** The event in a card, or null for one without times, or with nonsense in them. */
export function readEvent(a: EventAttachment): GroupEvent | null {
  const startsAt = Date.parse(a.startsAt ?? '');
  const endsAt = Date.parse(a.endsAt ?? '');
  const title = words(a.title, TITLE_MAX);
  if (!title || !Number.isFinite(startsAt) || !Number.isFinite(endsAt) || endsAt <= startsAt) return null;
  if (typeof a.timeZone !== 'string' || !knownZone(a.timeZone)) return null;
  const repeat = EVENT_REPEATS.find((r) => r === a.repeat) ?? 'none';
  const rem = a.reminderMinutes;
  return {
    title,
    startsAt,
    endsAt,
    timeZone: a.timeZone,
    repeat,
    ...(typeof rem === 'number' && Number.isInteger(rem) && rem > 0 ? { reminderMinutes: rem } : {}),
    location: words(a.location, PLACE_MAX),
    description: words(a.description, DESCRIPTION_MAX),
    link: callLink(a.link),
    groupCall: a.groupCall === true,
  };
}

/** The schedule of an event's body, for the server. Undefined when it has none. */
export function scheduleOfBody(body: string): EventScheduleDTO | undefined {
  try {
    const a = JSON.parse(body) as EventAttachment;
    const e = a?.kind === 'event' ? readEvent(a) : null;
    if (!e) return undefined;
    return {
      starts_at: new Date(e.startsAt).toISOString(),
      ends_at: new Date(e.endsAt).toISOString(),
      time_zone: e.timeZone,
      repeat: e.repeat,
      ...(e.reminderMinutes ? { reminder_minutes: e.reminderMinutes } : {}),
    };
  } catch {
    return undefined;
  }
}

// ── Time zones ────────────────────────────────────────────────────────────────

export type Wall = { y: number; m: number; d: number; h: number; min: number };

const formats = new Map<string, Intl.DateTimeFormat>();

function formatFor(zone: string): Intl.DateTimeFormat {
  let f = formats.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    });
    formats.set(zone, f);
  }
  return f;
}

/** What the clock and the calendar on the wall say there. `m` is 1 to 12. */
export function wallAt(ms: number, zone: string): Wall {
  const out: Record<string, number> = {};
  for (const p of formatFor(zone).formatToParts(ms)) out[p.type] = Number(p.value);
  return { y: out.year, m: out.month, d: out.day, h: out.hour % 24, min: out.minute };
}

const asUTC = (w: Wall) => Date.UTC(w.y, w.m - 1, w.d, w.h, w.min);

/** How far ahead of UTC a zone is at a moment, in ms. */
export function zoneOffset(ms: number, zone: string): number {
  const minute = Math.floor(ms / MINUTE) * MINUTE;
  return asUTC(wallAt(minute, zone)) - minute;
}

/**
 * The moment a wall clock there says this. An hour the clocks jump over is
 * taken as if they had not yet.
 */
export function fromWall(w: Wall, zone: string): number {
  const naive = asUTC(w);
  const before = zoneOffset(naive - DAY, zone);
  const after = zoneOffset(naive + DAY, zone);
  for (const off of [before, after]) {
    if (zoneOffset(naive - off, zone) === off) return naive - off;
  }
  return naive - before;
}

// ── Occurrences ───────────────────────────────────────────────────────────────

/** The nth time it starts, or null for a month without that day. */
function startOf(e: Pick<GroupEvent, 'startsAt' | 'timeZone' | 'repeat'>, first: Wall, n: number): number | null {
  if (n === 0) return e.startsAt;
  const day =
    e.repeat === 'monthly'
      ? new Date(Date.UTC(first.y, first.m - 1 + n, 1))
      : new Date(Date.UTC(first.y, first.m - 1, first.d + n * (e.repeat === 'weekly' ? 7 : 1)));
  const y = day.getUTCFullYear();
  const m = day.getUTCMonth() + 1;
  const d = e.repeat === 'monthly' ? first.d : day.getUTCDate();
  if (d > new Date(Date.UTC(y, m, 0)).getUTCDate()) return null;
  return fromWall({ ...first, y, m, d }, e.timeZone);
}

/** The first time it happens that is not over by `now`. Null when all are. */
export function nextTime(e: GroupEvent, now: number): { start: number; end: number } | null {
  const length = e.endsAt - e.startsAt;
  if (e.endsAt > now) return { start: e.startsAt, end: e.endsAt };
  if (e.repeat === 'none') return null;
  const first = wallAt(e.startsAt, e.timeZone);
  const days = Math.floor((now - e.startsAt) / DAY);
  const step = e.repeat === 'daily' ? 1 : e.repeat === 'weekly' ? 7 : 31;
  // A little early, then walk: a change of clocks moves this by an hour.
  for (let n = Math.max(1, Math.floor(days / step) - 1); ; n += 1) {
    const start = startOf(e, first, n);
    if (start !== null && start + length > now) return { start, end: start + length };
  }
}

/** How long before it starts the way into the call shows. */
export const JOIN_EARLY_MS = 5 * MINUTE;
/** How long after it started it is still "starting". */
const JUST_STARTED_MS = 10 * MINUTE;

export type EventState = 'ahead' | 'starting' | 'running' | 'over';

export type EventMoment = {
  start: number;
  end: number;
  state: EventState;
  /** When this stops being true, so whoever draws it knows when to look again. */
  until: number | null;
};

export function eventMoment(e: GroupEvent, now: number): EventMoment {
  const next = nextTime(e, now);
  if (!next) return { start: e.startsAt, end: e.endsAt, state: 'over', until: null };
  const opens = next.start - JOIN_EARLY_MS;
  if (now < opens) return { ...next, state: 'ahead', until: opens };
  const settled = Math.min(next.start + JUST_STARTED_MS, next.end);
  if (now < settled) return { ...next, state: 'starting', until: settled };
  return { ...next, state: 'running', until: next.end };
}

// ── What is typed ─────────────────────────────────────────────────────────────

/** "1830" and "18:30" are the same time. Null for what is not one yet. */
export function readClock(text: string): { h: number; min: number } | null {
  const m = /^(\d{1,2}):?(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? { h, min } : null;
}

/** Puts the colon in as the time is typed on a keyboard that has none. */
export function typeClock(text: string): string {
  const digits = text.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, digits.length - 2)}:${digits.slice(-2)}` : digits;
}

export const clock = (w: Pick<Wall, 'h' | 'min'>) =>
  `${String(w.h).padStart(2, '0')}:${String(w.min).padStart(2, '0')}`;

/** "Europe/Lisbon" reads as "Lisbon". */
export const zoneCity = (zone: string) => (zone.split('/').pop() ?? zone).replace(/_/g, ' ');

export function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

const label = (ms: number, zone: string, locale: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale, { timeZone: zone, ...opts }).format(ms).replace(/\./g, '');

export const monthName = (ms: number, zone: string, locale: string) => label(ms, zone, locale, { month: 'short' });
export const weekdayName = (ms: number, zone: string, locale: string) => label(ms, zone, locale, { weekday: 'short' });

/**
 * The message for an event. The day, month, weekday and time written out are
 * for versions of the app that only know those.
 */
export function eventAttachment(e: GroupEvent, locale: string): EventAttachment {
  const w = wallAt(e.startsAt, e.timeZone);
  return {
    kind: 'event',
    title: e.title,
    day: w.d,
    month: monthName(e.startsAt, e.timeZone, locale),
    weekday: weekdayName(e.startsAt, e.timeZone, locale),
    time: clock(w),
    startsAt: new Date(e.startsAt).toISOString(),
    endsAt: new Date(e.endsAt).toISOString(),
    timeZone: e.timeZone,
    repeat: e.repeat,
    ...(e.reminderMinutes ? { reminderMinutes: e.reminderMinutes } : {}),
    ...(e.location ? { location: e.location } : {}),
    ...(e.description ? { description: e.description } : {}),
    ...(e.link ? { link: e.link } : {}),
    ...(e.groupCall ? { groupCall: true } : {}),
  };
}
