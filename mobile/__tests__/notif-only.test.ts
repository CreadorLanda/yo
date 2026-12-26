import { beforeEach, expect, test } from 'bun:test';

import type { NotifPrefs, NotifSource } from '@/data/api/notifications';
import { noteNotifChoices, noticeWanted, reachOf, resetNotifChoices, stillOpen, withKind } from '@/data/notif-only';
import { messageNoticesOn } from '@/data/notif-prefs';

const base: NotifPrefs = { user_id: 'me', messages: true, groups: true, calls: false, stories: true };
const person = (id: string): NotifSource => ({ kind: 'person', id });
const group = (id: string): NotifSource => ({ kind: 'group', id });

beforeEach(resetNotifChoices);

test('until the choices are known, and for another account, everything is announced', () => {
  expect(noticeWanted('me', 'messages', person('ana'))).toBe(true);
  noteNotifChoices('me', { ...base, only: { messages: [person('rui')] } });
  expect(noticeWanted('other', 'messages', person('ana'))).toBe(true);
  resetNotifChoices();
  expect(noticeWanted('me', 'messages', person('ana'))).toBe(true);
});

test('only the chosen ones are announced, each category by its own list', () => {
  noteNotifChoices('me', { ...base, only: { messages: [person('rui')], games: [{ kind: 'game', id: 'chess' }] } });
  expect(noticeWanted('me', 'messages', person('rui'))).toBe(true);
  expect(noticeWanted('me', 'messages', person('ana'))).toBe(false);
  // Nobody to say: it was not chosen.
  expect(noticeWanted('me', 'messages', { kind: 'person', id: undefined })).toBe(false);
  // The same id, of something else.
  expect(noticeWanted('me', 'messages', group('rui'))).toBe(false);
  expect(noticeWanted('me', 'groups', group('g1'))).toBe(true);
  expect(noticeWanted('me', 'games', { kind: 'game', id: 'chess' })).toBe(true);
  expect(noticeWanted('me', 'games', { kind: 'game', id: 'checkers' })).toBe(false);
});

test('any of several is enough: a live by a friend in a group that was not chosen', () => {
  noteNotifChoices('me', { ...base, only: { lives: [person('ana')] } });
  expect(noticeWanted('me', 'lives', group('g1'), person('ana'))).toBe(true);
  expect(noticeWanted('me', 'lives', group('g1'), person('rui'))).toBe(false);
});

test('a category that is off is off, and keeps its list', () => {
  const prefs = { ...base, games: false, only: { games: [{ kind: 'game' as const, id: 'chess' }] } };
  noteNotifChoices('me', prefs);
  expect(reachOf(prefs, 'games')).toBe('none');
  expect(noticeWanted('me', 'games', { kind: 'game', id: 'chess' })).toBe(false);
});

test('an older server says nothing of the newer categories: they are on', () => {
  expect(reachOf(base, 'channels')).toBe('all');
  expect(reachOf(base, 'lives')).toBe('all');
  expect(reachOf({ ...base, only: { messages: [] } }, 'messages')).toBe('all');
});

test('the switches for messages and groups are noted too', () => {
  noteNotifChoices('me', { ...base, messages: false });
  expect(messageNoticesOn('me', false)).toBe(false);
  expect(messageNoticesOn('me', true)).toBe(true);
});

test('choosing people leaves the groups of the same list alone', () => {
  const before = [person('ana'), group('g1'), person('rui')];
  expect(withKind(before, 'person', [person('rui'), person('eva')])).toEqual([group('g1'), person('rui'), person('eva')]);
  expect(withKind(before, 'group', [])).toEqual([person('ana'), person('rui')]);
  expect(withKind([], 'person', [person('ana')])).toEqual([person('ana')]);
});

test('"only what I selected" turns off what still notifies of everybody', () => {
  expect(stillOpen(base)).toEqual([]);
  const prefs = { ...base, only: { groups: [group('g1')] } };
  expect(stillOpen(prefs)).toEqual(['messages', 'stories', 'lives', 'channels', 'games']);
});
