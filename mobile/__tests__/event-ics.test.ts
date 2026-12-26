import { expect, test } from 'bun:test';

import { eventToIcs, icsFileName } from '../data/event-ics';
import type { GroupEvent } from '../data/event-time';

const base: GroupEvent = {
  title: 'Ensaio, geral; às 18\\19',
  startsAt: Date.parse('2027-03-23T18:00:00Z'),
  endsAt: Date.parse('2027-03-23T19:00:00Z'),
  timeZone: 'Europe/Lisbon',
  repeat: 'none',
};
const now = Date.parse('2027-01-01T00:00:00Z');
const lines = (s: string) => s.replace(/\r\n /g, '').split('\r\n');

test('one event, in UTC, with its words escaped', () => {
  const out = lines(eventToIcs({ ...base, description: 'Linha 1\nLinha 2', link: 'https://meet.example.com/x', location: 'Casa', reminderMinutes: 30 }, '42', now));
  for (const want of [
    'BEGIN:VCALENDAR',
    'UID:event-42@zwosocial',
    'DTSTAMP:20270101T000000Z',
    'DTSTART:20270323T180000Z',
    'DTEND:20270323T190000Z',
    'SUMMARY:Ensaio\\, geral\\; às 18\\\\19',
    'DESCRIPTION:Linha 1\\nLinha 2\\n\\nhttps://meet.example.com/x',
    'LOCATION:Casa',
    'URL:https://meet.example.com/x',
    'TRIGGER:-PT30M',
    'END:VCALENDAR',
  ]) {
    expect(out).toContain(want);
  }
  expect(out).not.toContain('BEGIN:VTIMEZONE');
  expect(out.at(-1)).toBe('');
});

test('one that repeats brings its zone, and the clock changes with it', () => {
  const out = lines(eventToIcs({ ...base, repeat: 'weekly' }, '42', now));
  expect(out).toContain('RRULE:FREQ=WEEKLY');
  expect(out).toContain('DTSTART;TZID=Europe/Lisbon:20270323T180000');
  const zone = out.slice(out.indexOf('BEGIN:VTIMEZONE'), out.indexOf('END:VTIMEZONE'));
  // 28 March 2027, 01:00 becomes 02:00; 31 October, 02:00 becomes 01:00.
  const spring = zone.indexOf('DTSTART:20270328T010000');
  expect(zone.slice(spring - 1, spring + 3)).toEqual(['BEGIN:DAYLIGHT', 'DTSTART:20270328T010000', 'TZOFFSETFROM:+0000', 'TZOFFSETTO:+0100']);
  const autumn = zone.indexOf('DTSTART:20271031T020000');
  expect(zone.slice(autumn - 1, autumn + 3)).toEqual(['BEGIN:STANDARD', 'DTSTART:20271031T020000', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0000']);
});

test('a zone that never changes its clocks has one line of it', () => {
  const out = lines(eventToIcs({ ...base, repeat: 'daily', timeZone: 'Africa/Luanda' }, '1', now));
  expect(out.filter((l) => l === 'BEGIN:STANDARD')).toHaveLength(1);
  expect(out).toContain('TZOFFSETTO:+0100');
});

test('no line is over 75 bytes, and no letter is cut', () => {
  const title = 'Reunião de família no quintal da avó, com música 🎶 e comida para toda a gente que vier';
  const raw = eventToIcs({ ...base, title }, '42', now);
  for (const l of raw.split('\r\n')) expect(Buffer.byteLength(l)).toBeLessThanOrEqual(75);
  expect(lines(raw)).toContain(`SUMMARY:${title.replace(/,/g, '\\,')}`);
});

test('a title cannot write lines of its own', () => {
  const out = lines(eventToIcs({ ...base, title: 'x\r\nEND:VEVENT\r\nBEGIN:VALARM' }, '1', now));
  expect(out.filter((l) => l === 'END:VEVENT')).toHaveLength(1);
  expect(out).not.toContain('BEGIN:VALARM');
});

test('file names any phone takes', () => {
  expect(icsFileName('Reunião às 18:00!')).toBe('Reuniao-as-18-00.ics');
  expect(icsFileName('🎶')).toBe('zwosocial.ics');
  expect(icsFileName('../../x')).toBe('x.ics');
});
