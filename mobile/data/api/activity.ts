import { api } from './client';

/** Kinds the server records (#547). */
export type ServerActivityKind =
  | 'story_mention'
  /** Someone you mentioned added your story to theirs (#655); story_id is the reshare. */
  | 'story_reshared'
  | 'story_comment_reply'
  | 'story_comment_mention'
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
  | 'credential_changed';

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
  post_id?: string;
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
};

export function listActivity(before = 0, limit = 30) {
  return api.get<{ items: ActivityItemDTO[]; unread: number }>(`/api/activity?before=${before}&limit=${limit}`);
}

export function activityUnread() {
  return api.get<{ unread: number }>('/api/activity/unread');
}

/** `kind` reads every entry of that kind, in one chat or in all. */
export function markActivityRead(body: { ids?: number[]; all?: boolean; kind?: ServerActivityKind; chat_id?: string }) {
  return api.post<void>('/api/activity/read', body);
}
