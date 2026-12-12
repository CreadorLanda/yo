import type { ChannelComment } from '@/data/mock';

/**
 * Channel comment threads (#553). The API returns a post's comments flat,
 * replies carrying `parentId`; the sheet shows them one level deep. These
 * stay pure so the store, the realtime handler and the tests share them.
 */

/** Total comments in a thread, replies included — what the post footer shows. */
export function countComments(list: readonly ChannelComment[]): number {
  return list.reduce((n, c) => n + 1 + (c.replies?.length ?? 0), 0);
}

/**
 * Flat API order → top-level comments, each with its replies. A reply whose
 * parent is missing (deleted, or beyond the page) is shown at the top level
 * rather than dropped.
 */
export function nestComments(flat: readonly ChannelComment[]): ChannelComment[] {
  const top: ChannelComment[] = [];
  const byId = new Map<string, ChannelComment>();
  for (const c of flat) {
    if (c.parentId) continue;
    const node = { ...c, replies: [] as ChannelComment[] };
    byId.set(c.id, node);
    top.push(node);
  }
  for (const c of flat) {
    if (!c.parentId) continue;
    const parent = byId.get(c.parentId);
    if (parent) parent.replies!.push({ ...c });
    else top.push({ ...c });
  }
  return top;
}

function hasComment(list: readonly ChannelComment[], id: string): boolean {
  return list.some((c) => c.id === id || (c.replies ?? []).some((r) => r.id === id));
}

/**
 * Add a comment to a thread: a reply under its parent, anything else at the
 * end. A comment already there is left alone — the author's own comment
 * comes back both as the API response and as the realtime echo.
 */
export function insertComment(
  list: readonly ChannelComment[],
  comment: ChannelComment,
): ChannelComment[] {
  if (hasComment(list, comment.id)) return [...list];
  if (comment.parentId && list.some((c) => c.id === comment.parentId)) {
    return list.map((c) =>
      c.id === comment.parentId ? { ...c, replies: [...(c.replies ?? []), comment] } : c,
    );
  }
  return [...list, comment];
}

/**
 * The server's copy of a comment replaces its optimistic placeholder. When
 * the realtime echo got there first, the placeholder just goes.
 */
export function settleComment(
  list: readonly ChannelComment[],
  placeholderId: string,
  saved: ChannelComment,
): ChannelComment[] {
  const already = hasComment(list, saved.id);
  const swap = (items: readonly ChannelComment[]): ChannelComment[] =>
    items.flatMap((c) => {
      if (c.id === placeholderId) return already ? [] : [saved];
      return c.replies ? [{ ...c, replies: swap(c.replies) }] : [c];
    });
  return swap(list);
}

/** Put new text on a comment or reply, wherever it sits in the thread (#555). */
export function updateCommentText(
  list: readonly ChannelComment[],
  id: string,
  text: string,
  editedAt: string | undefined,
): ChannelComment[] {
  const apply = (c: ChannelComment): ChannelComment =>
    c.id === id ? { ...c, text, editedAt } : c;
  return list.map((c) => {
    const next = apply(c);
    return next.replies ? { ...next, replies: next.replies.map(apply) } : next;
  });
}

/** Drop an optimistic comment that the API refused. */
export function removeComment(list: readonly ChannelComment[], id: string): ChannelComment[] {
  return list
    .filter((c) => c.id !== id)
    .map((c) => (c.replies ? { ...c, replies: c.replies.filter((r) => r.id !== id) } : c));
}
