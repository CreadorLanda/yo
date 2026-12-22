import { expect, test } from 'bun:test';

import { hasNotifPrefs, messageNoticesOn, noteNotifPrefs } from '@/data/notif-prefs';

test('until the switches are known, messages are announced', () => {
  expect(hasNotifPrefs('u-unknown')).toBe(false);
  expect(messageNoticesOn('u-unknown', false)).toBe(true);
  expect(messageNoticesOn('u-unknown', true)).toBe(true);
});

test('each kind of chat follows its own switch', () => {
  noteNotifPrefs('u1', { messages: false, groups: true });
  expect(hasNotifPrefs('u1')).toBe(true);
  expect(messageNoticesOn('u1', false)).toBe(false);
  expect(messageNoticesOn('u1', true)).toBe(true);
  noteNotifPrefs('u1', { messages: true, groups: false });
  expect(messageNoticesOn('u1', false)).toBe(true);
  expect(messageNoticesOn('u1', true)).toBe(false);
});

test('another account never reads the last one\'s switches', () => {
  noteNotifPrefs('u1', { messages: false, groups: false });
  expect(hasNotifPrefs('u2')).toBe(false);
  expect(messageNoticesOn('u2', false)).toBe(true);
});
