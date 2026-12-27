import { afterEach, expect, test } from 'bun:test';

import { nextMorning, pauseEnd, pauseSeconds, readPause } from '@/data/notif-pause';
import { messageNoticesOn, noteNotifPrefs, noticesPaused, resetNotifPrefs } from '@/data/notif-prefs';
import { handleLiveRoomEvent, dismissLiveInvite } from '@/data/live-room';

afterEach(resetNotifPrefs);

test('until the morning is the next eight o\'clock, today or tomorrow', () => {
  expect(nextMorning(new Date(2026, 11, 25, 2, 0))).toEqual(new Date(2026, 11, 25, 8, 0));
  expect(nextMorning(new Date(2026, 11, 31, 22, 15))).toEqual(new Date(2027, 0, 1, 8, 0));
  expect(nextMorning(new Date(2026, 11, 25, 8, 0))).toEqual(new Date(2026, 11, 26, 8, 0));
  expect(pauseSeconds('morning', new Date(2026, 11, 25, 7, 30))).toBe(1800);
  expect(pauseSeconds('1w', new Date())).toBe(604800);
});

test('the end of a pause has its date only when it is another day', () => {
  const now = new Date(2026, 11, 25, 17, 0);
  expect(pauseEnd(new Date(2026, 11, 25, 18, 30), now, 'pt')).toBe('18:30');
  const later = pauseEnd(new Date(2027, 0, 1, 17, 0), now, 'pt');
  expect(later).toContain('17:00');
  expect(later).toContain('jan');
});

test('a pause that is over, or none, reads as none', () => {
  const now = Date.now();
  for (const iso of [null, undefined, '', 'nonsense', new Date(now - 1).toISOString()]) {
    expect(readPause(iso, now)).toBeNull();
  }
  expect(readPause(new Date(now + 5000).toISOString(), now)).toBe(now + 5000);
});

test('a pause silences messages of every kind, and ends by itself', () => {
  const until = Date.now() + 60_000;
  noteNotifPrefs('u1', { messages: true, groups: true, paused_until: new Date(until).toISOString() });
  expect(messageNoticesOn('u1', false)).toBe(false);
  expect(messageNoticesOn('u1', true)).toBe(false);
  expect(noticesPaused(until + 1)).toBe(false);
  noteNotifPrefs('u1', { messages: true, groups: true, paused_until: null });
  expect(messageNoticesOn('u1', false)).toBe(true);
});

test('signing out forgets the pause', () => {
  noteNotifPrefs('u1', { messages: true, groups: true, paused_until: new Date(Date.now() + 60_000).toISOString() });
  expect(noticesPaused()).toBe(true);
  resetNotifPrefs();
  expect(noticesPaused()).toBe(false);
});

test('an invitation to a live is still taken as handled during a pause', () => {
  noteNotifPrefs('u1', { messages: true, groups: true, paused_until: new Date(Date.now() + 60_000).toISOString() });
  expect(handleLiveRoomEvent('u1', 'live.invite', { live: { id: 'l1' } })).toBe(true);
  dismissLiveInvite();
});
