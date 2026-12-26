import { describe, expect, test } from 'bun:test';

import { activityIcon, activityLabelKey, activityRoute, isImpersonal, creationPushRoute } from '@/data/activity-route';
import en from '@/i18n/locales/en';
import pt from '@/i18n/locales/pt';

describe('activity entries (#547)', () => {
  test('each kind opens where it happened', () => {
    expect(activityRoute({ kind: 'story_mention', story_id: 's1' })).toBe('/story/s1');
    expect(activityRoute({ kind: 'story_comment_reply', story_id: 's1' })).toBe('/story/s1?comments=1');
    expect(activityRoute({ kind: 'channel_comment_mention', channel_id: 'c1', post_id: 'p1' })).toBe(
      '/channel/c1?post=p1&comments=1',
    );
    expect(activityRoute({ kind: 'channel_post', channel_id: 'c1', post_id: 'p1' })).toBe('/channel/c1?post=p1');
    expect(activityRoute({ kind: 'channel_live', channel_id: 'c1', live_id: 'l1' })).toBe('/live/l1');
    expect(activityRoute({ kind: 'group_mention', chat_id: 'g1', message_id: 42 })).toBe('/chat/g1?message=42');
  });

  test('an entry missing its target, or of an unknown kind, opens nothing', () => {
    expect(activityRoute({ kind: 'channel_post', channel_id: 'c1' })).toBeNull();
    expect(activityRoute({ kind: 'story_mention' })).toBeNull();
    expect(activityRoute({ kind: 'something_new', story_id: 's1' })).toBeNull();
    expect(activityLabelKey('something_new')).toBe('activity.generic');
  });
});

describe('collaborative stories (#654)', () => {
  test('a new part plays from that part; the rest open the collab', () => {
    expect(activityRoute({ kind: 'story_collab_contribution', story_id: 's1', collab_id: 'c1' })).toBe('/story/s1');
    expect(activityRoute({ kind: 'story_collab_contribution', collab_id: 'c1' })).toBe('/story-collabs?collab=c1');
    for (const kind of ['story_collab_invite', 'story_collab_accepted', 'story_collab_declined', 'story_collab_left']) {
      expect(activityRoute({ kind, collab_id: 'c1' })).toBe('/story-collabs?collab=c1');
    }
  });

  test('removed and ended say why the story is gone', () => {
    expect(activityRoute({ kind: 'story_collab_removed', collab_id: 'c1' })).toBe('/story-collabs?collab=c1&gone=removed');
    expect(activityRoute({ kind: 'story_collab_ended', collab_id: 'c1' })).toBe('/story-collabs?collab=c1&gone=ended');
    expect(activityRoute({ kind: 'story_collab_invite' })).toBeNull();
  });

  test('each kind has its own line', () => {
    expect(activityLabelKey('story_collab_invite')).toBe('activity.collab_invite');
    expect(activityLabelKey('story_collab_ended')).toBe('activity.collab_ended');
  });
});

/** Everything the server pushes that is not a message, with what it carries. */
const PUSHED = [
  { kind: 'live_started', live_id: 'l1', route: '/live/l1' },
  { kind: 'live_invite', live_id: 'l1', route: '/live/l1' },
  { kind: 'live_cohost_invite', live_id: 'l1', route: '/live/l1' },
  { kind: 'game_invite', table_id: 't1', detail: 'chess', route: '/play/t1' },
  { kind: 'game_request', table_id: 't1', detail: 'chess', route: '/play/t1' },
  { kind: 'game_accepted', table_id: 't1', detail: 'chess', route: '/play/t1' },
  { kind: 'game_wanted', detail: 'chess', route: '/play' },
  { kind: 'game_wanted_anyone', detail: 'chess', route: '/play/match?game=chess' },
  { kind: 'call_missed', chat_id: 'c1', detail: 'voice', route: '/chat/c1' },
  { kind: 'call_missed', chat_id: 'c1', detail: 'video', route: '/chat/c1' },
  { kind: 'chat_accepted', chat_id: 'c1', route: '/chat/c1' },
  { kind: 'chat_no_contact', chat_id: 'c1', route: '/chat/c1' },
  { kind: 'anon_invite', conversation_id: 'a1', route: '/anon/join?id=a1' },
  { kind: 'event_reminder', chat_id: 'c1', detail: '42', route: '/chat/c1?message=42' },
  { kind: 'event_starting', chat_id: 'c1', detail: '42', route: '/chat/c1?message=42' },
  { kind: 'story_collab_expiring', collab_id: 's1', route: '/story-collabs?collab=s1' },
  { kind: 'bot_verified', detail: 'b1', route: '/bots/verify?id=b1' },
  { kind: 'bot_rejected', detail: 'b1', route: '/bots/verify?id=b1' },
  { kind: 'creation_approved', detail: 'ao.exemplo.corrida', route: '/developer/made/ao.exemplo.corrida' },
  { kind: 'creation_refused', detail: 'ao.exemplo.corrida', route: '/developer/made/ao.exemplo.corrida' },
  { kind: 'creation_off', detail: 'ao.exemplo.corrida', route: '/developer/made/ao.exemplo.corrida' },
  { kind: 'creation_feedback', detail: 'ao.exemplo.corrida', route: '/developer/made/ao.exemplo.corrida/comments' },
  { kind: 'creation_error', detail: 'ao.exemplo.corrida', route: '/developer/made/ao.exemplo.corrida/errors' },
  { kind: 'creation_test_invite', detail: 'ao.exemplo.corrida', route: '/testing/ao.exemplo.corrida' },
  { kind: 'creator_strike', route: '/developer' },
  { kind: 'creator_closed', route: '/developer' },
  { kind: 'creator_opened', route: '/developer' },
  { kind: 'creator_answered', detail: 'ao.exemplo.corrida', route: '/developer/answer?creation=ao.exemplo.corrida' },
  { kind: 'creator_answered', route: '/developer/answer' },
  { kind: 'new_login', route: '/sessions' },
  ...['pin_set', 'pin_changed', 'pin_removed', 'pin_reset', 'email_verified', 'email_removed', 'phone_changed',
    'session_revoked', 'sessions_revoked', 'new_login_rejected'].map((detail) => ({
    kind: 'credential_changed', detail, route: '/sessions',
  })),
];

describe('everything that is pushed is in the tab', () => {
  const words = (key: string, from: typeof en | typeof pt) =>
    (from.activity as Record<string, string>)[key.replace('activity.', '')];

  test('each has a place to go, a sign, and a line in both languages', () => {
    for (const { route, ...target } of PUSHED) {
      expect(activityRoute(target)).toBe(route);
      expect(activityIcon(target.kind)).not.toBe('notifications');
      const key = activityLabelKey(target.kind, { detail: 'detail' in target ? target.detail : '' });
      expect(key).not.toBe('activity.generic');
      expect(key).not.toBe('activity.security_changed');
      expect(words(key, en)).toBeTruthy();
      expect(words(key, pt)).toBeTruthy();
    }
  });

  test('a push about what people make goes where its entry goes', () => {
    expect(creationPushRoute('creation.waiting', 'ao.exemplo.corrida')).toBe('/developer/made/ao.exemplo.corrida');
    expect(creationPushRoute('creation.feedback', 'ao.exemplo.corrida')).toBe('/developer/made/ao.exemplo.corrida/comments');
    expect(creationPushRoute('testing.invite', 'ao.exemplo.corrida')).toBe('/testing/ao.exemplo.corrida');
    expect(creationPushRoute('creator.strike', undefined)).toBe('/developer');
    expect(creationPushRoute('creation.new_thing', 'x')).toBeNull();
    for (const other of ['message.new', 'creation', undefined]) expect(creationPushRoute(other, 'x')).toBeNull();
  });

  test('a group is named, and a change this version does not know still says something', () => {
    expect(activityLabelKey('live_started', { where: 'Turma' })).toBe('activity.live_started_in');
    expect(activityLabelKey('call_missed', { detail: 'video', where: 'Turma' })).toBe('activity.call_missed_in');
    expect(activityLabelKey('call_missed', { detail: 'video' })).toBe('activity.call_missed_video');
    expect(activityLabelKey('credential_changed', { detail: 'passkey_added' })).toBe('activity.security_changed');
    expect(activityLabelKey('group_mention', { named: false })).toBe('activity.group_mention_unnamed');
  });

  test('a stranger, an anonymous invitation and the account name nobody', () => {
    for (const kind of ['game_wanted_anyone', 'anon_invite', 'new_login', 'credential_changed', 'chat_no_contact']) {
      expect(isImpersonal(kind)).toBe(true);
    }
    expect(isImpersonal('game_invite')).toBe(false);
  });
});
