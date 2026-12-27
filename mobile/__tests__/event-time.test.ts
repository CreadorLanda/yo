import { expect, test } from 'bun:test';

import {
  callLink,
  eventAttachment,
  eventMoment,
  fromWall,
  nextTime,
  readClock,
  readEvent,
  remindersFor,
  scheduleOfBody,
  typeClock,
  wallAt,
  zoneOffset,
  type EventAttachment,
  type GroupEvent,
} from '../data/event-time';

const at = (s: string) => Date.parse(s);
const iso = (ms: number | undefined) => (ms === undefined ? '' : new Date(ms).toISOString().replace('.000', ''));

const event = (over: Partial<GroupEvent> = {}): GroupEvent => ({
  title: 'Ensaio',
  startsAt: at('2027-03-23T18:00:00Z'),
  endsAt: at('2027-03-23T19:00:00Z'),
  timeZone: 'Europe/Lisbon',
  repeat: 'none',
  ...over,
});

test('a wall clock in a zone and the moment it names go both ways', () => {
  expect(iso(fromWall({ y: 2027, m: 7, d: 1, h: 18, min: 30 }, 'Europe/Lisbon'))).toBe('2027-07-01T17:30:00Z');
  expect(iso(fromWall({ y: 2027, m: 7, d: 1, h: 18, min: 30 }, 'Africa/Luanda'))).toBe('2027-07-01T17:30:00Z');
  expect(iso(fromWall({ y: 2027, m: 1, d: 1, h: 0, min: 0 }, 'America/Sao_Paulo'))).toBe('2027-01-01T03:00:00Z');
  expect(wallAt(at('2027-01-01T00:00:00Z'), 'UTC')).toEqual({ y: 2027, m: 1, d: 1, h: 0, min: 0 });
  expect(zoneOffset(at('2027-01-01T00:00:00Z'), 'Asia/Kolkata')).toBe(5.5 * 3_600_000);
  // The hour the clocks jump over, 01:30 on 28 March, still names a moment.
  expect(iso(fromWall({ y: 2027, m: 3, d: 28, h: 1, min: 30 }, 'Europe/Lisbon'))).toBe('2027-03-28T01:30:00Z');
});

// The same cases as server/internal/platform/eventtime.
test('a weekly event keeps its hour when the clocks change', () => {
  const e = event({ repeat: 'weekly' });
  expect(iso(nextTime(e, at('2027-03-23T19:00:00Z'))?.start)).toBe('2027-03-30T17:00:00Z');
  expect(iso(nextTime(e, at('2031-12-01T00:00:00Z'))?.start)).toBe('2031-12-02T18:00:00Z');
});

test('daily, and monthly without the months that have no 31st', () => {
  const d = event({ repeat: 'daily', timeZone: 'Africa/Luanda', startsAt: at('2027-01-01T09:00:00Z'), endsAt: at('2027-01-01T10:00:00Z') });
  expect(iso(nextTime(d, at('2027-05-10T09:59:00Z'))?.start)).toBe('2027-05-10T09:00:00Z');
  expect(iso(nextTime(d, at('2027-05-10T10:00:00Z'))?.start)).toBe('2027-05-11T09:00:00Z');
  const m = event({ repeat: 'monthly', timeZone: 'UTC', startsAt: at('2027-01-31T12:00:00Z'), endsAt: at('2027-01-31T13:00:00Z') });
  expect(iso(nextTime(m, at('2027-02-01T00:00:00Z'))?.start)).toBe('2027-03-31T12:00:00Z');
});

test('what a card says, and until when it is true', () => {
  const e = event();
  const say = (s: string) => {
    const { state, until } = eventMoment(e, at(s));
    return [state, until === null ? null : iso(until)];
  };
  expect(say('2027-03-23T12:00:00Z')).toEqual(['ahead', '2027-03-23T17:55:00Z']);
  expect(say('2027-03-23T17:55:00Z')).toEqual(['starting', '2027-03-23T18:10:00Z']);
  expect(say('2027-03-23T18:10:00Z')).toEqual(['running', '2027-03-23T19:00:00Z']);
  expect(say('2027-03-23T19:00:00Z')).toEqual(['over', null]);
  // One that repeats is never over: it is next week's.
  expect(eventMoment(event({ repeat: 'weekly' }), at('2027-03-23T19:00:00Z')).state).toBe('ahead');
});

test('an event survives the trip through a message, and older versions still get their words', () => {
  const e = event({ repeat: 'weekly', reminderMinutes: 30, location: 'Casa', description: 'Traz a viola', link: 'https://meet.example.com/x' });
  const a = eventAttachment(e, 'pt');
  expect(a).toMatchObject({ kind: 'event', title: 'Ensaio', day: 23, time: '18:00', location: 'Casa' });
  expect(a.month).toBe('mar');
  expect(readEvent(JSON.parse(JSON.stringify(a)))).toMatchObject(e);
});

test('the server is told when, and nothing else', () => {
  const body = JSON.stringify(eventAttachment(event({ reminderMinutes: 10, location: 'Casa', description: 'Segredo' }), 'pt'));
  expect(scheduleOfBody(body)).toEqual({
    starts_at: '2027-03-23T18:00:00.000Z',
    ends_at: '2027-03-23T19:00:00.000Z',
    time_zone: 'Europe/Lisbon',
    repeat: 'none',
    reminder_minutes: 10,
  });
  expect(scheduleOfBody('{"kind":"poll"}')).toBeUndefined();
  expect(scheduleOfBody('not json')).toBeUndefined();
});

test('a card from before, or with nonsense in it, has no times', () => {
  const old: EventAttachment = { kind: 'event', title: 'Festa', day: 3, month: 'Jan', weekday: 'Dom', time: '18:00' };
  expect(readEvent(old)).toBeNull();
  const good = eventAttachment(event(), 'en');
  expect(readEvent({ ...good, timeZone: 'Mars/Olympus' })).toBeNull();
  expect(readEvent({ ...good, endsAt: good.startsAt })).toBeNull();
  expect(readEvent({ ...good, title: '  ' })).toBeNull();
  expect(readEvent({ ...good, repeat: 'hourly' })?.repeat).toBe('none');
});

test('a call link is a web address or nothing', () => {
  expect(callLink('meet.example.com/abc')).toBe('https://meet.example.com/abc');
  expect(callLink('http://example.com')).toBe('http://example.com');
  for (const bad of ['javascript:alert(1)', 'zwosocial://chat/1', 'file:///etc/passwd', 'tel:112', 'word', 'https://a b.com', '', null]) {
    expect(callLink(bad)).toBeUndefined();
  }
});

test('a time typed on a keyboard with no colon', () => {
  expect(['1', '18', '183', '1830', '18305'].map(typeClock)).toEqual(['1', '18', '1:83', '18:30', '18:30']);
  expect(readClock('18:30')).toEqual({ h: 18, min: 30 });
  expect(readClock('9:05')).toEqual({ h: 9, min: 5 });
  for (const bad of ['', '18', '24:00', '1:83', 'ab:cd']) expect(readClock(bad)).toBeNull();
});

test('a daily event offers no reminder of a day, which would fall on the start before', () => {
  expect(remindersFor('daily')).not.toContain(1440);
  expect(remindersFor('weekly')).toContain(1440);
  expect(remindersFor('none')).toContain(1440);
});
