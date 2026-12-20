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
  | 'story_collab_ended';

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
  preview: string;
};

export function listActivity(before = 0, limit = 30) {
  return api.get<{ items: ActivityItemDTO[]; unread: number }>(`/api/activity?before=${before}&limit=${limit}`);
}

export function activityUnread() {
  return api.get<{ unread: number }>('/api/activity/unread');
}

export function markActivityRead(body: { ids?: number[]; all?: boolean }) {
  return api.post<void>('/api/activity/read', body);
}
