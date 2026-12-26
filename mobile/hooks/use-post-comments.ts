import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { addPostComment, deletePostComment, listPostComments, setPostCommentReactions } from '@/data/api/posts';
import type { CommentDTO } from '@/data/api/stories';
import { commentTree } from '@/data/comment-tree';
import { appAlert } from '@/data/dialog-store';
import { loadPost, setPostCommentCount } from '@/data/post-store';
import { useProfile } from '@/data/profile-store';
import { applyMyReactions, tapReaction } from '@/data/story-reactions';
import { t } from '@/i18n';

/**
 * The comments of the open post, the newest thread first. Asked for when the
 * sheet opens; what I write, remove or react to shows at once, and goes back if
 * the server refuses.
 */
export function usePostComments(postId: string, open: boolean) {
  const profile = useProfile();
  const [list, setList] = useState<CommentDTO[] | null>(null);
  const [failed, setFailed] = useState(false);
  const asked = useRef(0);

  const load = useCallback(async () => {
    const mine = ++asked.current;
    setFailed(false);
    try {
      const got = (await listPostComments(postId)) ?? [];
      if (mine === asked.current) setList(got);
    } catch {
      if (mine === asked.current) setFailed(true);
    }
  }, [postId]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  const count = list?.length;
  useEffect(() => {
    if (count != null) setPostCommentCount(postId, count);
  }, [postId, count]);

  const change = (fn: (cur: CommentDTO[]) => CommentDTO[]) => setList((cur) => fn(cur ?? []));

  const add = async (text: string, anonymous: boolean, parentId?: number) => {
    const body = text.trim();
    if (!body) return;
    // Below zero: a row nobody can answer or delete until the server has it.
    const local: CommentDTO = {
      id: -Date.now(),
      parent_id: parentId,
      body,
      author_id: '',
      author_name: anonymous ? '' : profile.name,
      author_username: anonymous ? '' : profile.username,
      author_avatar: anonymous ? '' : profile.avatarUri,
      is_anonymous: anonymous,
      is_mine: true,
      created_at: new Date().toISOString(),
    };
    change((cur) => [...cur, local]);
    try {
      const saved = await addPostComment(postId, body, { parentId, anonymous });
      // The list may have been read again meanwhile, with it or without it.
      change((cur) => [...cur.filter((c) => c.id !== local.id && c.id !== saved.id), saved]);
    } catch {
      change((cur) => cur.filter((c) => c.id !== local.id));
      appAlert(t('stories.comment_failed'), body);
      // The author may have closed the comments, or deleted the post.
      void loadPost(postId);
    }
  };

  const remove = async (id: number) => {
    try {
      change((cur) => cur.filter((c) => c.id !== id && c.parent_id !== id));
      await deletePostComment(id);
    } catch {
      appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
      void load();
    }
  };

  const react = async (id: number, emoji: string) => {
    const now = list?.find((c) => c.id === id);
    if (!now) return;
    const mine = now.my_reactions ?? [];
    const next = tapReaction(mine, emoji);
    change((cur) =>
      cur.map((c) =>
        c.id === id ? { ...c, my_reactions: next, reactions: applyMyReactions(c.reactions ?? [], mine, next) } : c,
      ),
    );
    try {
      await setPostCommentReactions(id, next);
    } catch {
      void load();
    }
  };

  const comments = useMemo(() => commentTree(list ?? []).reverse(), [list]);
  return {
    comments,
    state: failed ? ('failed' as const) : list === null ? ('loading' as const) : undefined,
    load,
    add,
    remove,
    react,
  };
}
