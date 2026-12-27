/**
 * What an activity entry says and where tapping it goes (#547). Pure, so the
 * mapping is testable; shared by the tab and by a tapped push.
 */
import type { ServerActivityKind } from '@/data/api/activity';
import { appRoute, isAppEvent, isShareEvent, parseAppDetail } from '@/data/connected-apps';

/** A mention in a group, found on this device: the server cannot read it. */
export type LocalActivityKind = 'group_mention';
export type ActivityKind = ServerActivityKind | LocalActivityKind;

export type ActivityTarget = {
  kind: ActivityKind | string;
  story_id?: string;
  channel_id?: string;
  post_id?: string;
  live_id?: string;
  collab_id?: string;
  chat_id?: string;
  message_id?: number | string;
  conversation_id?: string;
  table_id?: string;
  detail?: string;
};

/** The screen an entry opens, or null when it points nowhere usable. */
export function activityRoute(t: ActivityTarget): string | null {
  const enc = encodeURIComponent;
  switch (t.kind) {
    case 'story_mention':
    case 'story_reshared':
      return t.story_id ? `/story/${enc(t.story_id)}` : null;
    // Who reacted, and with what.
    case 'story_reaction':
      return t.story_id ? `/story/${enc(t.story_id)}?viewers=1` : null;
    case 'story_comment':
    case 'story_comment_reply':
    case 'story_comment_mention':
      return t.story_id ? `/story/${enc(t.story_id)}?comments=1` : null;
    case 'post_reaction':
      return t.post_id ? `/post/${enc(t.post_id)}?reactions=1` : null;
    case 'post_comment':
    case 'post_comment_reply':
    case 'post_comment_mention':
      return t.post_id ? `/post/${enc(t.post_id)}?comments=1` : null;
    case 'channel_comment_reply':
    case 'channel_comment_mention':
      return t.channel_id && t.post_id ? `/channel/${enc(t.channel_id)}?post=${enc(t.post_id)}&comments=1` : null;
    case 'channel_post':
      return t.channel_id && t.post_id ? `/channel/${enc(t.channel_id)}?post=${enc(t.post_id)}` : null;
    case 'channel_live':
      return t.live_id ? `/live/${enc(t.live_id)}` : t.channel_id ? `/channel/${enc(t.channel_id)}` : null;
    case 'group_mention':
      return t.chat_id ? `/chat/${enc(t.chat_id)}${t.message_id ? `?message=${enc(String(t.message_id))}` : ''}` : null;
    // A new part plays from that part; the rest open the collab's card.
    case 'story_collab_contribution':
      return t.story_id ? `/story/${enc(t.story_id)}` : collabRoute(t.collab_id);
    case 'story_collab_invite':
    case 'story_collab_accepted':
    case 'story_collab_declined':
    case 'story_collab_left':
    case 'story_collab_expiring':
      return collabRoute(t.collab_id);
    // Gone from the list: the screen says why.
    case 'story_collab_removed':
      return collabRoute(t.collab_id, 'removed');
    case 'story_collab_ended':
      return collabRoute(t.collab_id, 'ended');
    // One that is over by now says so on its own screen, and so does a table.
    case 'live_started':
    case 'live_invite':
    case 'live_cohost_invite':
      return t.live_id ? `/live/${enc(t.live_id)}` : null;
    case 'game_invite':
    case 'game_request':
    case 'game_accepted':
    case 'game_wanted':
      return t.table_id ? `/play/${enc(t.table_id)}` : '/play';
    case 'game_wanted_anyone':
      if (t.table_id) return `/play/${enc(t.table_id)}`;
      return t.detail ? `/play/match?game=${enc(t.detail)}` : '/play';
    case 'call_missed':
    case 'chat_accepted':
    case 'chat_no_contact':
      return t.chat_id ? `/chat/${enc(t.chat_id)}` : null;
    case 'event_reminder':
    case 'event_starting':
      return t.chat_id ? `/chat/${enc(t.chat_id)}${t.detail ? `?message=${enc(t.detail)}` : ''}` : null;
    case 'anon_invite':
      return t.conversation_id ? `/anon/join?id=${enc(t.conversation_id)}` : null;
    case 'creation_approved':
    case 'creation_refused':
    case 'creation_off':
      return t.detail ? `/developer/made/${enc(t.detail)}` : '/developer';
    case 'creation_feedback':
      return t.detail ? `/developer/made/${enc(t.detail)}/comments` : '/developer';
    case 'creation_error':
      return t.detail ? `/developer/made/${enc(t.detail)}/errors` : '/developer';
    // Nothing is accepted by opening it: the page says first what the creator will know.
    case 'creation_test_invite':
      return t.detail ? `/testing/${enc(t.detail)}` : '/testing';
    case 'creator_strike':
    case 'creator_closed':
    case 'creator_opened':
      return '/developer';
    case 'creator_answered':
      return t.detail ? `/developer/answer?creation=${enc(t.detail)}` : '/developer/answer';
    // Where a sign-in that was not mine is ended.
    case 'new_login':
    case 'credential_changed':
      return '/sessions';
    case 'bot_verified':
    case 'bot_rejected':
      return t.detail ? `/bots/verify?id=${enc(t.detail)}` : '/bots';
    // Where it is connected again, or told what to tell.
    case 'app_event':
    case 'app_expired': {
      const app = parseAppDetail(t.detail);
      return app ? appRoute(app.app) : '/connections';
    }
  }
  return null;
}

/** Where a tapped push about what people make goes. Its `type` is the same word as the entry's kind, with a dot. */
export function creationPushRoute(type: string | undefined, id: string | undefined): string | null {
  if (!type || !/^(creation|creator|testing)\./.test(type)) return null;
  const kind = type === 'testing.invite' ? 'creation_test_invite' : type === 'creation.waiting' ? 'creation_approved' : type.replace('.', '_');
  return activityRoute({ kind, detail: id });
}

/** The address of what an entry is about, when it is at another app. */
export function activityLink(t: ActivityTarget): string | null {
  return (t.kind === 'app_event' && parseAppDetail(t.detail)?.url) || null;
}

/** The collaborative stories screen, scrolled to one, or saying why it is gone. */
export function collabRoute(collabId: string | undefined, gone?: 'removed' | 'ended'): string | null {
  if (!collabId) return null;
  const q = `collab=${encodeURIComponent(collabId)}`;
  return `/story-collabs?${q}${gone ? `&gone=${gone}` : ''}`;
}

/** What the server says changed in the account, each with a line of its own. */
const SECURITY_CHANGES = new Set([
  'pin_set',
  'pin_changed',
  'pin_removed',
  'pin_reset',
  'email_verified',
  'email_removed',
  'phone_changed',
  'session_revoked',
  'sessions_revoked',
  'new_login_rejected',
]);

/** Kinds nobody in particular did: the line is a sentence of its own. */
const IMPERSONAL = new Set<string>([
  'story_recap',
  'story_collab_expiring',
  'game_wanted_anyone',
  'chat_no_contact',
  'anon_invite',
  'event_reminder',
  'event_starting',
  'new_login',
  'credential_changed',
  'bot_verified',
  'bot_rejected',
  'creation_approved',
  'creation_refused',
  'creation_off',
  'creation_test_invite',
  'creation_feedback',
  'creation_error',
  'creator_strike',
  'creator_closed',
  'creator_opened',
  'creator_answered',
  // Only one that cannot be read: the others are told by the app itself.
  'app_event',
  'app_expired',
]);

export function isImpersonal(kind: ActivityKind | string): boolean {
  return IMPERSONAL.has(kind);
}

/** People reacting to what I published: the emoji they left say more than a sign. */
export const isReaction = (kind: ActivityKind | string): boolean => kind === 'story_reaction' || kind === 'post_reaction';

/** The sign that tells an entry's sort at a glance. */
export function activityIcon(kind: ActivityKind | string) {
  if (kind.startsWith('live_') || kind === 'channel_live') return 'radio' as const;
  if (kind.startsWith('game_')) return 'game-controller' as const;
  if (kind === 'creation_test_invite') return 'flask' as const;
  if (kind.startsWith('creation_') || kind.startsWith('creator_')) return 'construct' as const;
  if (/^(story|post|channel)_comment/.test(kind)) return 'chatbubble' as const;
  if (isReaction(kind)) return 'heart' as const;
  switch (kind) {
    case 'story_recap':
      return 'stats-chart' as const;
    case 'story_mention':
    case 'group_mention':
      return 'at' as const;
    case 'channel_post':
      return 'megaphone' as const;
    case 'call_missed':
      return 'call' as const;
    case 'chat_accepted':
      return 'checkmark' as const;
    case 'chat_no_contact':
      return 'hand-left' as const;
    case 'anon_invite':
      return 'eye-off' as const;
    case 'event_reminder':
    case 'event_starting':
      return 'calendar' as const;
    case 'new_login':
    case 'credential_changed':
      return 'shield-checkmark' as const;
    case 'story_collab_expiring':
      return 'time' as const;
    case 'bot_verified':
    case 'bot_rejected':
      return 'hardware-chip' as const;
    case 'app_event':
      return 'link' as const;
    case 'app_expired':
      return 'unlink' as const;
  }
  return kind.startsWith('story_') ? ('albums' as const) : ('notifications' as const);
}

/** Lines that also read of several people, or of the same thing several times. */
const PLURAL = new Set([
  'activity.story_reaction',
  'activity.story_comment',
  'activity.post_reaction',
  'activity.post_comment',
  'activity.comment_reply',
  'activity.comment_mention',
  'activity.group_mention',
  'activity.group_mention_unnamed',
  'activity.collab_contribution',
  'activity.channel_post',
  'activity.call_missed',
  'activity.call_missed_video',
  'activity.call_missed_in',
]);

/** Lines about one person, or one place, that count how often instead of how many. */
const REPEATED = new Set([
  'activity.channel_post',
  'activity.group_mention_unnamed',
  'activity.call_missed',
  'activity.call_missed_video',
  'activity.call_missed_in',
]);

/**
 * i18n key for the line under the name. `where` is the group it happened in,
 * and `detail` the word the server sent with the kind. `people` and `times` are
 * for an entry that stands for many.
 */
export function activityLabelKey(
  kind: ActivityKind | string,
  how: { detail?: string; where?: string; named?: boolean; people?: number; times?: number } = {},
): string {
  const key = labelKey(kind, how);
  if (key.startsWith('activity.app_')) return (how.times ?? 1) > 1 && kind === 'app_event' ? `${key}_many` : key;
  const many = REPEATED.has(key) ? (how.times ?? 1) > 1 : (how.people ?? 1) > 1;
  return many && PLURAL.has(key) ? `${key}_many` : key;
}

/** Lines about an app that say where it happened, in a repository or a board. */
const APP_WHERE = new Set(['pull_request', 'issue', 'commit', 'star', 'new_card']);

function appLabelKey(kind: string, detail: string, where: string): string {
  const { event = '', what = '' } = parseAppDetail(detail) ?? {};
  if (isShareEvent(event)) return `activity.app_${event}_${what === 'story' || what === 'reel' ? what : 'post'}`;
  if (kind === 'app_expired') return event ? 'activity.app_stopped' : 'activity.app_expired';
  if (!isAppEvent(event) || (APP_WHERE.has(event) && !where)) return 'activity.app_other';
  return `activity.app_${event}`;
}

function labelKey(
  kind: ActivityKind | string,
  { detail = '', where = '', named = true }: { detail?: string; where?: string; named?: boolean },
): string {
  switch (kind) {
    case 'story_reaction':
      return 'activity.story_reaction';
    case 'story_comment':
      return 'activity.story_comment';
    case 'post_reaction':
      return 'activity.post_reaction';
    case 'post_comment':
      return 'activity.post_comment';
    case 'story_recap':
      return 'activity.story_recap';
    case 'story_mention':
      return 'activity.story_mention';
    case 'story_reshared':
      return 'activity.story_reshared';
    case 'story_comment_reply':
    case 'post_comment_reply':
    case 'channel_comment_reply':
      return 'activity.comment_reply';
    case 'story_comment_mention':
    case 'post_comment_mention':
    case 'channel_comment_mention':
      return 'activity.comment_mention';
    case 'channel_post':
      return 'activity.channel_post';
    case 'channel_live':
      return 'activity.channel_live';
    case 'group_mention':
      return named ? 'activity.group_mention' : 'activity.group_mention_unnamed';
    case 'live_started':
      return where ? 'activity.live_started_in' : 'activity.live_started';
    case 'live_invite':
      return 'activity.live_invite';
    case 'live_cohost_invite':
      return 'activity.live_cohost_invite';
    case 'game_invite':
    case 'game_request':
    case 'game_accepted':
    case 'game_wanted':
    case 'game_wanted_anyone':
      return `activity.${kind}`;
    case 'call_missed':
      if (where) return 'activity.call_missed_in';
      return detail === 'video' ? 'activity.call_missed_video' : 'activity.call_missed';
    case 'chat_accepted':
      return 'activity.chat_accepted';
    case 'chat_no_contact':
      return 'activity.chat_no_contact';
    case 'anon_invite':
      return 'activity.anon_invite';
    case 'bot_verified':
    case 'bot_rejected':
    case 'event_reminder':
    case 'event_starting':
      return where ? `activity.${kind}_in` : `activity.${kind}`;
    case 'creation_approved':
    case 'creation_refused':
    case 'creation_off':
    case 'creation_test_invite':
    case 'creation_feedback':
    case 'creation_error':
    case 'creator_strike':
    case 'creator_closed':
    case 'creator_opened':
    case 'creator_answered':
      return `activity.${kind}`;
    case 'new_login':
      return 'activity.new_login';
    case 'credential_changed':
      return SECURITY_CHANGES.has(detail) ? `activity.security_${detail}` : 'activity.security_changed';
    case 'app_event':
    case 'app_expired':
      return appLabelKey(kind, detail, where);
    case 'story_collab_expiring':
      return 'activity.collab_expiring';
    case 'story_collab_invite':
      return 'activity.collab_invite';
    case 'story_collab_accepted':
      return 'activity.collab_accepted';
    case 'story_collab_declined':
      return 'activity.collab_declined';
    case 'story_collab_contribution':
      return 'activity.collab_contribution';
    case 'story_collab_left':
      return 'activity.collab_left';
    case 'story_collab_removed':
      return 'activity.collab_removed';
    case 'story_collab_ended':
      return 'activity.collab_ended';
  }
  return 'activity.generic';
}
