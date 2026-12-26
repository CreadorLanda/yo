import { api } from './client';

/** Kinds the server records (#547). */
export type ServerActivityKind =
  | 'story_mention'
  /** Someone you mentioned added your story to theirs (#655); story_id is the reshare. */
  | 'story_reshared'
  /** On my own story, one entry per story: people reacted to it, or commented on it. */
  | 'story_reaction'
  | 'story_comment'
  /** How my stories did, once they ended: detail is a JSON object. */
  | 'story_recap'
  | 'story_comment_reply'
  | 'story_comment_mention'
  /** The same on my own post or reel: post_id with no channel_id. */
  | 'post_reaction'
  | 'post_comment'
  | 'post_comment_reply'
  | 'post_comment_mention'
  | 'channel_comment_reply'
  | 'channel_comment_mention'
  | 'channel_post'
  | 'channel_live'
  // Collaborative stories (#654): the entry carries collab_id, and the
  // collab's name as its preview.
  | 'story_collab_invite'
  | 'story_collab_accepted'
  | 'story_collab_declined'
  | 'story_collab_contribution'
  | 'story_collab_left'
  | 'story_collab_removed'
  | 'story_collab_ended'
  | 'story_collab_expiring'
  // Lives outside a channel; chat_title is the group it is in, if any.
  | 'live_started'
  | 'live_invite'
  | 'live_cohost_invite'
  // Game tables (#260): detail is the game.
  | 'game_invite'
  | 'game_request'
  | 'game_accepted'
  | 'game_wanted'
  | 'game_wanted_anyone'
  /** detail is "voice" or "video". */
  | 'call_missed'
  | 'chat_accepted'
  | 'chat_no_contact'
  | 'anon_invite'
  // Group events (#336): detail is the message that holds the event.
  | 'event_reminder'
  | 'event_starting'
  // What people make for Zwo: detail is the creation, and preview its name, or the reason or the words that came with it.
  | 'creation_approved'
  | 'creation_refused'
  | 'creation_off'
  | 'creation_test_invite'
  | 'creation_feedback'
  | 'creation_error'
  | 'creator_strike'
  | 'creator_closed'
  | 'creator_opened'
  | 'creator_answered'
  // The account: preview is the device that signed in, detail what changed.
  | 'new_login'
  | 'credential_changed'
  // An app I connected (#337): detail is a JSON object (see parseAppDetail).
  | 'app_event'
  | 'app_expired'
  // The team answered a request to verify a bot (#327): detail is the bot's
  // id, preview its @username.
  | 'bot_verified'
  | 'bot_rejected';

export type ActivityActorDTO = { id: string; name: string; username: string; avatar_url: string };

export type ActivityItemDTO = {
  id: number;
  kind: ServerActivityKind;
  created_at: string;
  read: boolean;
  /** null when anonymous, or when the channel itself did it. */
  actor: ActivityActorDTO | null;
  story_id?: string;
  story_comment_id?: number;
  channel_id?: string;
  channel_title?: string;
  channel_avatar?: string;
  /** In a channel, or on a profile where there is no channel_id. */
  post_id?: string;
  post_comment_id?: number;
  channel_comment_id?: string;
  live_id?: string;
  collab_id?: string;
  chat_id?: string;
  /** The group's name, while I am in it. */
  chat_title?: string;
  /** An anonymous conversation. */
  conversation_id?: string;
  table_id?: string;
  /** A game, "voice" or "video", what changed in the account. */
  detail?: string;
  preview: string;
  /** How many people share the entry; one, or absent on an older server. */
  people?: number;
  /** The last few of them who have a name, newest first. */
  actors?: ActivityActorDTO[];
  /** The emoji they left, the most used first. */
  emojis?: { emoji: string; count: number }[];
  /** Where it stands in the list, newest first. */
  seq?: number;
};

export type ActivityPageDTO = { items: ActivityItemDTO[]; unread: number; next?: number };

/**
 * `after` is the last page. An older server pages by its last entry's id
 * instead of a cursor, and answers with everything whatever `only` says.
 */
export function listActivity(
  after?: { next?: number; lastId: number },
  only: { kinds?: ServerActivityKind[]; unread?: boolean } = {},
  limit = 30,
) {
  const narrow = `${only.kinds ? `&kinds=${only.kinds.join(',')}` : ''}${only.unread ? '&unread=1' : ''}`;
  return api.get<ActivityPageDTO>(
    `/api/activity?cursor=${after?.next ?? 0}&before=${after?.lastId ?? 0}&limit=${limit}${narrow}`,
  );
}

export function activityUnread() {
  return api.get<{ unread: number }>('/api/activity/unread');
}

/** `kind` reads every entry of that kind, in one chat, on one story or post, or in all. */
export function markActivityRead(body: {
  ids?: number[];
  all?: boolean;
  kind?: ServerActivityKind;
  chat_id?: string;
  story_id?: string;
  post_id?: string;
}) {
  return api.post<void>('/api/activity/read', body);
}

/** How much of one kind of activity I get: in the tab and as a push, only in the tab, or not at all. */
export type ActivityLevel = 'all' | 'quiet' | 'off';
/** What is not there is at 'all'. */
export type ActivityRulesDTO = { rules: Partial<Record<ServerActivityKind, Exclude<ActivityLevel, 'all'>>> };

export function getActivityRules() {
  return api.get<ActivityRulesDTO>('/api/activity/rules');
}

export function putActivityRules(kinds: ServerActivityKind[], level: ActivityLevel) {
  return api.put<ActivityRulesDTO>('/api/activity/rules', { kinds, level });
}
