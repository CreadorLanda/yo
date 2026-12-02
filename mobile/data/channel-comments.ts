import type { ChannelComment } from './mock';

/** Rebuild the one-level reply tree returned as a flat API list. */
export function nestChannelComments(flat: ChannelComment[]): ChannelComment[] {
  const roots: ChannelComment[] = [];
  const byId = new Map<string, ChannelComment>();
  for (const comment of flat) byId.set(comment.id, { ...comment, replies: [] });
  for (const comment of byId.values()) {
    if (!comment.parentId) {
      roots.push(comment);
      continue;
    }
    const parent = byId.get(comment.parentId);
    if (parent && !parent.parentId) parent.replies = [...(parent.replies ?? []), comment];
    else roots.push(comment);
  }
  return roots.map((root) => ({
    ...root,
    replies: root.replies?.length ? root.replies : undefined,
  }));
}
