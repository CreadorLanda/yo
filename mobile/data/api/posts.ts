import type { StoryVisibility } from '@/data/mock';
import type { StoryReactionCount } from '@/data/story-reactions';

import { api } from './client';
import type { CommentDTO } from './stories';

export type PostKind = 'post' | 'reel';
/** Who sees it: the same audiences as a story. */
export type PostVisibility = StoryVisibility;

export interface PostMediaDTO {
  id: string;
  kind: 'image' | 'video';
  /** Relative API path, e.g. /api/media/{id}/file */
  url: string;
  width?: number;
  height?: number;
  duration_ms?: number;
}

/** What the author lets people do on a post. */
export type PostPolicyDTO = {
  allow_comments: boolean;
  allow_anonymous_replies: boolean;
  /** Only the author reads the comments; each commenter sees their own threads. */
  comments_private: boolean;
  allow_reactions: boolean;
};

/** An older server sends none of what a post took from stories. */
export interface PostDTO extends Partial<PostPolicyDTO> {
  id: string;
  author_id: string;
  author_name?: string;
  author_username?: string;
  author_avatar?: string;
  kind: PostKind;
  caption: string;
  visibility: PostVisibility;
  /** For the author: how many people it is only for, and how many it is hidden from. */
  only_count?: number;
  hide_count?: number;
  /** In slide order. Never null. */
  media: PostMediaDTO[];
  is_own: boolean;
  created_at: string;
  /** Until when it is also among the stories. An older server does not say. */
  stories_until?: string;
  /** The ones I may read. */
  comment_count?: number;
  /** Busiest first; empty while reactions are off. */
  reactions?: StoryReactionCount[];
  my_reactions?: string[];
}

export type CreatePostBody = Partial<PostPolicyDTO> & {
  kind: PostKind;
  caption?: string;
  visibility?: PostVisibility;
  /** Ids from the media upload, in slide order. */
  media_ids: string[];
  /** With visibility custom, and only then: the people it is for. */
  only_share_with?: string[];
  hide_from?: string[];
  /** How long it is also among the stories: 1 to 72, and 24 when left out. */
  stories_hours?: number;
  /** The name it has here: the same one again is the same post (#815). */
  client_id?: string;
};

export function createPost(body: CreatePostBody) {
  return api.post<PostDTO>('/api/posts', body);
}

/** What was published under that name, when the answer never came. 404 when it did not arrive, or the server is from before. */
export const sentPost = (clientId: string) => api.get<PostDTO>(`/api/posts/sent/${encodeURIComponent(clientId)}`);

/**
 * One page of someone's grid, newest first.
 *
 * `before` is the `created_at` of the last post already shown, so paging does
 * not shift when something new is published in between.
 */
export function listPosts(opts: { author?: string; kind?: PostKind; before?: string; limit?: number } = {}) {
  const q = new URLSearchParams();
  if (opts.author) q.set('author', opts.author);
  if (opts.kind) q.set('kind', opts.kind);
  if (opts.before) q.set('before', opts.before);
  if (opts.limit) q.set('limit', String(opts.limit));
  const qs = q.toString();
  return api.get<PostDTO[]>(qs ? `/api/posts?${qs}` : '/api/posts');
}

/** One page of the posts of mine and of the people I know that are still among the stories, newest first. A server from before it answers 400. */
export function listFeed(opts: { before?: string; limit?: number } = {}) {
  const q = new URLSearchParams();
  if (opts.before) q.set('before', opts.before);
  if (opts.limit) q.set('limit', String(opts.limit));
  return api.get<PostDTO[]>(`/api/posts/feed?${q.toString()}`);
}

export function getPost(id: string) {
  return api.get<PostDTO>(`/api/posts/${id}`);
}

export function deletePost(id: string) {
  return api.del<void>(`/api/posts/${id}`);
}

/** Open or close comments and reactions. Author only. */
export function patchPostSettings(id: string, patch: Partial<PostPolicyDTO>) {
  return api.patch<PostDTO>(`/api/posts/${id}/settings`, patch);
}

/** Everything I leave on it, in place of what I had left. */
export function setPostReactions(id: string, emojis: readonly string[]) {
  return api.put<PostDTO>(`/api/posts/${id}/reactions`, { reactions: emojis });
}

export type PostReactorDTO = {
  user_id: string;
  username: string;
  display_name?: string;
  avatar_uri?: string;
  emojis: string[];
};

/** Who reacted, the last one first. Author only. */
export function listPostReactors(id: string) {
  return api.get<PostReactorDTO[]>(`/api/posts/${id}/reactions`);
}

export function listPostComments(id: string) {
  return api.get<CommentDTO[]>(`/api/posts/${id}/comments`);
}

export function addPostComment(id: string, body: string, opts: { parentId?: number; anonymous?: boolean } = {}) {
  return api.post<CommentDTO>(`/api/posts/${id}/comments`, {
    body,
    parent_id: opts.parentId,
    is_anonymous: opts.anonymous ?? false,
  });
}

/** My own, or any on my own post. The replies go with it. */
export function deletePostComment(commentId: number) {
  return api.del<void>(`/api/post-comments/${commentId}`);
}

export function setPostCommentReactions(commentId: number, emojis: readonly string[]) {
  return api.put<void>(`/api/post-comments/${commentId}/reactions`, { reactions: emojis });
}
