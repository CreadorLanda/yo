import type { CommentDTO } from '@/data/api/stories';
import type { StoryComment } from '@/data/mock';
import { t } from '@/i18n';

function toRow(c: CommentDTO): StoryComment {
  return {
    id: String(c.id),
    author: c.is_anonymous ? t('stories.anonymous_author') : c.author_name || c.author_username,
    avatarUri: c.author_avatar,
    text: c.body,
    postedAt: relativeCommentTime(c.created_at),
    isAnonymous: c.is_anonymous,
    // Comes from the server, which knows the author of an anonymous comment
    // without telling anyone who it is.
    isMine: c.is_mine,
    reactions: c.reactions ?? [],
    myReactions: c.my_reactions ?? [],
  };
}

/**
 * The server sends one flat list with parent_id; the sheet draws a tree.
 * Nesting here keeps the wire format simple and means an unmatched parent, a
 * reply whose top comment was deleted, becomes a row of its own instead of
 * disappearing.
 */
export function commentTree(list: readonly CommentDTO[]): StoryComment[] {
  const tops = new Map<string, StoryComment>();
  for (const c of list) {
    if (c.parent_id == null) tops.set(String(c.id), { ...toRow(c), replies: [] });
  }
  for (const c of list) {
    if (c.parent_id == null) continue;
    const parent = tops.get(String(c.parent_id));
    if (parent) parent.replies = [...(parent.replies ?? []), toRow(c)];
    else tops.set(String(c.id), toRow(c));
  }
  return [...tops.values()];
}

export function relativeCommentTime(iso: string): string {
  const m = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return t('channel.just_now');
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}
