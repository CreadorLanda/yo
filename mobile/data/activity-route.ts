/**
 * What an activity entry says and where tapping it goes (#547). Pure, so the
 * mapping is testable; shared by the tab and by a tapped push.
 */
import type { ServerActivityKind } from '@/data/api/activity';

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
};

/** The screen an entry opens, or null when it points nowhere usable. */
export function activityRoute(t: ActivityTarget): string | null {
  const enc = encodeURIComponent;
  switch (t.kind) {
    case 'story_mention':
    case 'story_reshared':
      return t.story_id ? `/story/${enc(t.story_id)}` : null;
    case 'story_comment_reply':
    case 'story_comment_mention':
      return t.story_id ? `/story/${enc(t.story_id)}?comments=1` : null;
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
      return collabRoute(t.collab_id);
    // Gone from the list: the screen says why.
    case 'story_collab_removed':
      return collabRoute(t.collab_id, 'removed');
    case 'story_collab_ended':
      return collabRoute(t.collab_id, 'ended');
  }
  return null;
}

/** The collaborative stories screen, scrolled to one, or saying why it is gone. */
export function collabRoute(collabId: string | undefined, gone?: 'removed' | 'ended'): string | null {
  if (!collabId) return null;
  const q = `collab=${encodeURIComponent(collabId)}`;
  return `/story-collabs?${q}${gone ? `&gone=${gone}` : ''}`;
}

/** i18n key for the line under the name. */
export function activityLabelKey(kind: ActivityKind | string): string {
  switch (kind) {
    case 'story_mention':
      return 'activity.story_mention';
    case 'story_reshared':
      return 'activity.story_reshared';
    case 'story_comment_reply':
    case 'channel_comment_reply':
      return 'activity.comment_reply';
    case 'story_comment_mention':
    case 'channel_comment_mention':
      return 'activity.comment_mention';
    case 'channel_post':
      return 'activity.channel_post';
    case 'channel_live':
      return 'activity.channel_live';
    case 'group_mention':
      return 'activity.group_mention';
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
