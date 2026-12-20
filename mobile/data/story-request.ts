import type { createStory } from '@/data/api/stories';
import type { StoryPublishInput } from '@/data/story-store';

/**
 * The body of the publish request. In a collaborative story the collab decides
 * who watches and until when, and the server refuses what cannot apply to a
 * shared story, so none of it is sent. Music is the author's own and goes with
 * either kind.
 */
export function storyRequest(
  input: StoryPublishInput,
  mediaUrl?: string,
  musicUrl?: string,
): Parameters<typeof createStory>[0] {
  const base = {
    kind: input.kind,
    caption: input.caption,
    media_url: mediaUrl,
    accent: input.accent,
    duration_sec: input.durationSec,
    allow_comments: input.allowComments,
    allow_anonymous_replies: input.allowAnonymousReplies,
    comments_private: input.commentsPrivate || undefined,
    music_url: musicUrl,
    music_title: musicUrl ? input.music?.title : undefined,
    music_start_ms: musicUrl ? input.music?.startMs : undefined,
    allow_mention_reshare: input.allowMentionReshare,
  };
  if (input.collabId) return { ...base, collab_id: input.collabId };
  // A reshare of a mention (#655) is never anonymous nor kept as a moment:
  // the server refuses both.
  if (input.resharedFromStoryId) {
    return {
      ...base,
      reshared_from_story_id: input.resharedFromStoryId,
      visibility: input.visibility,
      ttl_hours: input.ttlHours,
      only_share_with: input.visibility === 'custom' ? input.onlyShareWith : undefined,
      hide_from: input.hideFrom?.length ? input.hideFrom : undefined,
    };
  }
  return {
    ...base,
    visibility: input.visibility,
    is_anonymous: input.isAnonymous,
    ttl_hours: input.ttlHours,
    moment_visibility: input.momentVisibility,
    only_share_with: input.visibility === 'custom' ? input.onlyShareWith : undefined,
    hide_from: input.hideFrom?.length ? input.hideFrom : undefined,
  };
}
