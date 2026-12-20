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
  }
  return null;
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
  }
  return 'activity.generic';
}
