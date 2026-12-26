import { expect, test } from 'bun:test';

import type { LiveComment } from '../data/api/lives';
import {
  commentsSince,
  dismissLiveInvite,
  EMPTY_ROOM,
  getLiveInvite,
  handleLiveRoomEvent,
  MAX_COMMENTS,
  newestCommentId,
  reduceRoom,
  type RoomState,
} from '../data/live-room';
import { noteNotifChoices, resetNotifChoices } from '../data/notif-only';

const open: RoomState = { ...EMPTY_ROOM, liveId: 'L' };
const comment = (id: number): LiveComment => ({
  id,
  live_id: 'L',
  user_id: 'u',
  name: 'U',
  body: `c${id}`,
  created_at: '2026-10-29T10:00:00Z',
});

test('events for another live change nothing', () => {
  const next = reduceRoom(open, 'me', 'live.comment', { live_id: 'other', comment: comment(1) });
  expect(next).toBe(open);
});

test('comments arrive once, deletions take them out, and the list is capped', () => {
  let s = reduceRoom(open, 'me', 'live.comment', { live_id: 'L', comment: comment(1) });
  s = reduceRoom(s, 'me', 'live.comment', { live_id: 'L', comment: comment(1) });
  expect(s.comments.length).toBe(1);
  s = reduceRoom(s, 'me', 'live.comment_deleted', { live_id: 'L', id: 1 });
  expect(s.comments.length).toBe(0);
  for (let i = 0; i < MAX_COMMENTS + 5; i++) {
    s = reduceRoom(s, 'me', 'live.comment', { live_id: 'L', comment: comment(i + 10) });
  }
  expect(s.comments.length).toBe(MAX_COMMENTS);
  expect(s.comments[0].id).toBe(15);
});

test('a stage change about me updates my own stage', () => {
  let s = reduceRoom(open, 'me', 'live.stage_invite', { live_id: 'L', by: 'Host' });
  expect(s.myStage).toBe('invited');
  expect(s.stageInviteBy).toBe('Host');
  s = reduceRoom(s, 'me', 'live.stage', { live_id: 'L', user_id: 'me', stage: 'on' });
  expect(s.myStage).toBe('on');
  expect(s.stageInviteBy).toBeUndefined();
  s = reduceRoom(s, 'me', 'live.stage', { live_id: 'L', user_id: 'other', name: 'O', stage: 'requested' });
  expect(s.myStage).toBe('on');
  expect(s.members.find((m) => m.user_id === 'other')?.stage).toBe('requested');
});

test('a ban of someone else removes them; a ban of me marks me banned', () => {
  let s = reduceRoom(open, 'me', 'live.stage', { live_id: 'L', user_id: 'x', name: 'X', stage: 'on' });
  s = reduceRoom(s, 'me', 'live.member', { live_id: 'L', user_id: 'x', banned: true });
  expect(s.members.length).toBe(0);
  expect(s.banned).toBe(false);
  s = reduceRoom(s, 'me', 'live.member', { live_id: 'L', user_id: 'me', banned: true });
  expect(s.banned).toBe(true);
});

test('comments can be switched off and the live can end', () => {
  let s = reduceRoom(open, 'me', 'live.settings', { live_id: 'L', comments_enabled: false });
  expect(s.commentsEnabled).toBe(false);
  s = reduceRoom(s, 'me', 'live.ended', { live_id: 'L' });
  expect(s.ended).toBe(true);
});

const came = (id: string, first = true) => ({ live_id: 'L', viewer: { user_id: id, name: id.toUpperCase() }, first });

test('who comes in is a face at the top and one line among the comments', () => {
  let s = reduceRoom(open, 'me', 'live.comment', { live_id: 'L', comment: comment(1) });
  s = reduceRoom(s, 'me', 'live.joined', came('a'));
  s = reduceRoom(s, 'me', 'live.joined', came('b'));
  expect(s.watchers.map((w) => w.user_id)).toEqual(['b', 'a']);
  // The second arrival takes the first one's line: a busy live is not a list of
  // people coming in.
  expect(s.comments.map((c) => (c.joined ? c.name : c.body))).toEqual(['c1', 'B']);
  s = reduceRoom(s, 'me', 'live.comment', { live_id: 'L', comment: comment(2) });
  s = reduceRoom(s, 'me', 'live.joined', came('c'));
  expect(s.comments.map((c) => (c.joined ? c.name : c.body))).toEqual(['c1', 'B', 'c2', 'C']);
  expect(new Set(s.comments.map((c) => c.id)).size).toBe(4);
});

test('someone coming back is a face again, not news', () => {
  const s = reduceRoom(open, 'me', 'live.joined', came('a', false));
  expect(s.watchers.length).toBe(1);
  expect(s.comments).toEqual([]);
});

test('three faces at most, and whoever leaves or is put out goes', () => {
  let s: RoomState = open;
  for (const id of ['a', 'b', 'c', 'd', 'b']) s = reduceRoom(s, 'me', 'live.joined', came(id));
  expect(s.watchers.map((w) => w.user_id)).toEqual(['b', 'd', 'c']);
  s = reduceRoom(s, 'me', 'live.left', { live_id: 'L', user_id: 'd' });
  s = reduceRoom(s, 'me', 'live.member', { live_id: 'L', user_id: 'c', banned: true });
  expect(s.watchers.map((w) => w.user_id)).toEqual(['b']);
});

test('someone reading older comments is told how many came since, arrivals aside', () => {
  const read = [comment(1), comment(2)];
  const from = newestCommentId([...read, { ...comment(-5), joined: true }]);
  expect(from).toBe(2);
  expect(commentsSince(read, from)).toBe(0);
  // Arrivals are not comments, and one deleted meanwhile is not missed.
  expect(commentsSince([comment(1), { ...comment(-6), joined: true }, comment(3), comment(4)], from)).toBe(2);
  expect(newestCommentId([])).toBe(0);
});

test('an invitation to a live follows who may notify about lives', () => {
  const live = { id: 'L9', host_id: 'ana', host_name: 'Ana', chat_id: 'g1' };
  const invited = (extra: Record<string, unknown> = {}) => {
    dismissLiveInvite();
    handleLiveRoomEvent('me', 'live.invite', { live, ...extra });
    return getLiveInvite() !== null;
  };
  const prefs = { user_id: 'me', messages: true, groups: true, calls: false, stories: true };
  expect(invited()).toBe(true);
  noteNotifChoices('me', { ...prefs, only: { lives: [{ kind: 'person', id: 'rui' }] } });
  expect(invited()).toBe(false);
  // Rui hosts it with Ana and is the one who asks.
  expect(invited({ by: 'Rui', by_id: 'rui' })).toBe(true);
  noteNotifChoices('me', { ...prefs, only: { lives: [{ kind: 'group', id: 'g1' }] } });
  expect(invited()).toBe(true);
  noteNotifChoices('me', { ...prefs, lives: false });
  expect(invited()).toBe(false);
  resetNotifChoices();
});
