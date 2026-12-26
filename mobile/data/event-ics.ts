/**
 * A group event as an iCalendar file (RFC 5545), written on the phone: only
 * here is its title readable (#336). Pure, for tests.
 */
import { wallAt, zoneOffset, type GroupEvent } from '@/data/event-time';

const two = (n: number) => String(n).padStart(2, '0');

/** 20270323T180000Z */
const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');

const local = (ms: number, zone: string) => {
  const w = wallAt(ms, zone);
  return `${w.y}${two(w.m)}${two(w.d)}T${two(w.h)}${two(w.min)}00`;
};

const escape = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');

const bytes = (ch: string) => {
  const c = ch.codePointAt(0) ?? 0;
  return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
};

/** Lines end at 75 bytes and go on in the next, never inside a letter. */
function fold(line: string): string {
  let out = '';
  let width = 0;
  for (const ch of line) {
    const n = bytes(ch);
    if (width + n > 75) {
      out += '\r\n ';
      width = 1;
    }
    out += ch;
    width += n;
  }
  return out;
}

const offsetName = (ms: number) => {
  const min = Math.round(Math.abs(ms) / 60_000);
  return `${ms < 0 ? '-' : '+'}${two(Math.floor(min / 60))}${two(min % 60)}`;
};

const DAY = 86_400_000;
/** How many years of clock changes go with an event that repeats. */
const ZONE_YEARS = 5;

/** The clock changes of a zone around an event, which a repeating one needs. */
function zoneLines(zone: string, from: number): string[] {
  const out = ['BEGIN:VTIMEZONE', `TZID:${zone}`];
  const block = (at: string, before: number, after: number) =>
    out.push(
      `BEGIN:${after > before ? 'DAYLIGHT' : 'STANDARD'}`,
      `DTSTART:${at}`,
      `TZOFFSETFROM:${offsetName(before)}`,
      `TZOFFSETTO:${offsetName(after)}`,
      `END:${after > before ? 'DAYLIGHT' : 'STANDARD'}`,
    );
  const start = from - DAY;
  let offset = zoneOffset(start, zone);
  block(local(start, zone), offset, offset);
  for (let day = start; day < from + ZONE_YEARS * 366 * DAY; day += 7 * DAY) {
    const after = zoneOffset(day + 7 * DAY, zone);
    if (after === offset) continue;
    // Somewhere in this week: to the minute, by halves.
    let lo = day;
    let hi = day + 7 * DAY;
    while (hi - lo > 60_000) {
      const mid = lo + Math.floor((hi - lo) / 120_000) * 60_000;
      if (zoneOffset(mid, zone) === offset) lo = mid;
      else hi = mid;
    }
    // Written in the clock that was about to change.
    block(utc(Math.floor(hi / 60_000) * 60_000 + offset).replace('Z', ''), offset, after);
    offset = after;
  }
  out.push('END:VTIMEZONE');
  return out;
}

export function eventToIcs(e: GroupEvent, id: string, now = Date.now()): string {
  const once = e.repeat === 'none';
  const at = (name: string, ms: number) => (once ? `${name}:${utc(ms)}` : `${name};TZID=${e.timeZone}:${local(ms, e.timeZone)}`);
  const about = [e.description, e.link].filter(Boolean).join('\n\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ZwoSocial//Events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...(once ? [] : zoneLines(e.timeZone, e.startsAt)),
    'BEGIN:VEVENT',
    `UID:event-${id}@zwosocial`,
    `DTSTAMP:${utc(now)}`,
    at('DTSTART', e.startsAt),
    at('DTEND', e.endsAt),
    ...(once ? [] : [`RRULE:FREQ=${e.repeat.toUpperCase()}`]),
    `SUMMARY:${escape(e.title)}`,
    ...(e.location ? [`LOCATION:${escape(e.location)}`] : []),
    ...(about ? [`DESCRIPTION:${escape(about)}`] : []),
    ...(e.link ? [`URL:${e.link}`] : []),
    ...(e.reminderMinutes
      ? ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(e.title)}`, `TRIGGER:-PT${e.reminderMinutes}M`, 'END:VALARM']
      : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

/** A name every phone takes, from a title that can be anything. */
export function icsFileName(title: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '');
  return `${base || 'zwosocial'}.ics`;
}
