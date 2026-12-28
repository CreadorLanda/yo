import { t } from '@/i18n';
import type { StoryReactionCount } from '@/data/story-reactions';

import { api } from './client';
import { mediaFileURL } from './media';
import { parseStoryCaption } from '@/data/story-composition';

export type StoryKind = 'image' | 'video' | 'text' | 'audio' | 'poll' | 'question';
/** custom is "only share with": the people the author picked. */
export type StoryVisibility = 'public' | 'contacts' | 'close' | 'custom';
/** Who sees a story kept on its author's profile, chosen apart from the story's own audience. */
export type MomentVisibility = 'public' | 'contacts' | 'private';

export interface StoryDTO {
  id: string;
  author_id?: string;
  author_name?: string;
  author_username?: string;
  author_avatar?: string;
  kind: StoryKind;
  caption: string;
  media_url?: string;
  accent: string;
  visibility: StoryVisibility;
  is_anonymous: boolean;
  /** Set when the author keeps the story on their profile as a moment. */
  moment_visibility?: MomentVisibility;
  /** On a close-friends story: the list's ring colour, name and emoji. */
  close_color?: string;
  close_name?: string;
  close_emoji?: string;
  duration_sec: number;
  expires_at: string;
  created_at: string;
  viewers: number;
  is_viewed: boolean;
  is_own: boolean;
  allow_comments?: boolean;
  allow_anonymous_replies?: boolean;
  /** Only the author reads the comments; a commenter sees their own thread. */
  comments_private?: boolean;
  /** Every emoji on the story with how many people left it, busiest first. */
  reactions?: StoryReactionCount[];
  /** What the reader themselves left, in the order they picked it. */
  my_reactions?: string[];
  /** How a poll story has been answered. Absent on other kinds and on servers without votes. */
  poll?: StoryPollDTO;
  /** Every poll on the story, in sticker order; `poll` is the first. */
  polls?: StoryPollDTO[];
  /** The track played under the story. Absent when there is none. */
  music?: { url: string; title: string; start_ms: number };
  /** Set on a story added to a collaborative story, with its roster. */
  collab_id?: string;
  collab?: StoryCollabDTO;
  /** The story names the reader (#655), and where. Never on your own story. */
  mentions_me?: boolean;
  mention_kind?: StoryMentionKind;
  /** The author lets the people it mentions add it to their own. */
  allow_mention_reshare?: boolean;
  /** The reader may add it to their own status now. */
  can_reshare?: boolean;
  /** On a reshare: whose story it was, and the original while you may still watch it. */
  reshared_from?: StoryResharedFromDTO;
}

/** Where a story names the reader: a mention sticker, a typed @handle, or a comment. */
export type StoryMentionKind = 'sticker' | 'caption' | 'comment';

export interface StoryResharedFromDTO {
  /** Absent once the original is deleted, ended or no longer shown to you. */
  story_id?: string;
  author_id: string;
  author_name?: string;
  author_username?: string;
  author_avatar?: string;
}

/** Someone who may add to a collaborative story. */
export interface CollabContributorDTO {
  user_id: string;
  username: string;
  display_name?: string;
  avatar_uri?: string;
  is_owner: boolean;
  /** How many live stories they added. */
  stories: number;
  /**
   * Invited and not answered yet. Only the owner and the invited person see
   * such an entry; nobody else is told about an invite.
   */
  pending?: boolean;
}

/** A collaborative story: one story several contacts add to. */
export interface StoryCollabDTO {
  id: string;
  owner_id: string;
  title: string;
  visibility: Exclude<StoryVisibility, 'custom'>;
  expires_at: string;
  created_at: string;
  is_owner: boolean;
  /** You were invited and have not answered: accept to add to it, or decline. */
  invited?: boolean;
  /** In the order they joined, the owner first. */
  contributors: CollabContributorDTO[];
}

export interface StoryPollDTO {
  /** The poll's index in the story's sticker list. Absent on older servers: 0. */
  sticker?: number;
  /** Votes per option, in the poll's order. */
  counts: number[];
  total: number;
  /** The option the reader picked, absent until they vote. */
  my_vote?: number;
}

export function listStories() {
  return api.get<StoryDTO[]>('/api/stories');
}

export function getStory(id: string) {
  return api.get<StoryDTO>(`/api/stories/${id}`);
}

export function createStory(body: {
  kind: StoryKind;
  caption?: string;
  media_url?: string;
  accent?: string;
  visibility?: StoryVisibility;
  is_anonymous?: boolean;
  duration_sec?: number;
  ttl_hours?: number;
  allow_comments?: boolean;
  allow_anonymous_replies?: boolean;
  comments_private?: boolean;
  moment_visibility?: MomentVisibility;
  /** With visibility custom: the only people who get the story. */
  only_share_with?: string[];
  /** Never shown the story, whatever its visibility, nor as a moment. */
  hide_from?: string[];
  /** One of the author's own audio uploads, played under the story from music_start_ms. */
  music_url?: string;
  music_title?: string;
  music_start_ms?: number;
  /**
   * Add it to a collaborative story you are in. The collab decides who sees it
   * and until when; anonymity, a moment and audience lists are refused.
   */
  collab_id?: string;
  /**
   * Add a story you were mentioned in to your own (#655). Refused unless it
   * names you in its caption or a sticker and its author allows it; a reshare
   * cannot be anonymous, a moment or part of a collaborative story.
   */
  reshared_from_story_id?: string;
  /** Let the people this story mentions reshare it. Absent: your account default. */
  allow_mention_reshare?: boolean;
  /** The name it has here: the same one again is the same story (#815). */
  client_id?: string;
}) {
  return api.post<StoryDTO>('/api/stories', body);
}

/** What was published under that name, when the answer never came. 404 when it did not arrive, 410 when it did and its time has passed. */
export const sentStory = (clientId: string) => api.get<StoryDTO>(`/api/stories/sent/${encodeURIComponent(clientId)}`);

/**
 * One page of an author's moments, newest first: stories kept on a profile,
 * of any age. `author` is a user id, or `me`. Someone who may see none gets an
 * empty page.
 */
export function listMoments(author: string, before?: string) {
  const q = new URLSearchParams({ author });
  if (before) q.set('before', before);
  return api.get<StoryDTO[]>(`/api/stories/moments?${q.toString()}`);
}

/** The author blocks or reopens comments on a published story, or makes them private. */
export function setCommentSettings(
  id: string,
  settings: { allow_comments?: boolean; comments_private?: boolean },
) {
  return api.patch<StoryDTO>(`/api/stories/${id}/comment-settings`, settings);
}

/** Keep a story on the profile, change who sees it there, or take it off with `''`. */
export function setMoment(id: string, visibility: MomentVisibility | '') {
  return api.put<StoryDTO>(`/api/stories/${id}/moment`, { visibility });
}

export type StoryViewer = {
  user_id: string;
  username: string;
  display_name?: string;
  avatar_uri?: string;
  viewed_at: string;
  /** The first of `emojis`. Kept by the server for older clients. */
  emoji?: string;
  /** Every emoji this viewer left, oldest first. Absent when they left none. */
  emojis?: string[];
  /** The option this viewer picked on a poll story, absent when they have not voted. */
  poll_vote?: number;
  /** Every poll this viewer answered on the story. */
  poll_votes?: { sticker: number; option: number }[];
};

/**
 * Who has seen a story. Author only — the server refuses anyone else.
 *
 * The reaction each viewer left comes back on the same row: a bare roll
 * call is not what an author opens this for.
 */
/** One answer to a question sticker, as the story's author reads it. */
export type StoryAnswer = {
  id: number;
  sticker: number;
  question: string;
  body: string;
  user_id: string;
  username: string;
  display_name?: string;
  avatar_uri?: string;
  created_at: string;
};

/** Answer a question sticker; it is kept with the story for its author. */
export function answerStoryQuestion(id: string, sticker: number, body: string) {
  return api.post<void>(`/api/stories/${id}/answers`, { sticker, body });
}

/** The answers to a story's questions, newest first. Author only. */
export async function storyAnswers(id: string): Promise<StoryAnswer[]> {
  const res = await api.get<{ answers: StoryAnswer[] }>(`/api/stories/${id}/answers`);
  return res?.answers ?? [];
}

/** Someone on the caller's close-friends list. */
export type CloseFriendDTO = { id: string; username: string; display_name: string; avatar_uri: string };

/** The caller's close-friends list and how its stories look. */
export type CloseFriendsDTO = { name: string; emoji: string; color: string; friends: CloseFriendDTO[] };

export function getCloseFriends() {
  return api.get<CloseFriendsDTO>('/api/stories/close-friends');
}

export function putCloseFriends(friendIds: string[]) {
  return api.put<CloseFriendsDTO>('/api/stories/close-friends', { friend_ids: friendIds });
}

export function patchCloseFriends(look: { name?: string; emoji?: string; color?: string }) {
  return api.patch<CloseFriendsDTO>('/api/stories/close-friends', look);
}

export function storyViewers(id: string) {
  return api.get<StoryViewer[]>(`/api/stories/${id}/viewers`);
}

export function viewStory(id: string) {
  return api.post<StoryDTO>(`/api/stories/${id}/view`);
}

/**
 * Set the whole set of reactions the reader leaves on a story, replacing
 * whatever they left before. An empty array takes them all back.
 *
 * Returns the story with the counts as they now stand, so the bar can settle
 * on the server's numbers rather than keeping its own guess.
 */
export function reactStory(id: string, emojis: readonly string[]) {
  return api.post<StoryDTO>(`/api/stories/${id}/react`, { reactions: emojis });
}

/**
 * Pick one option of a poll story; voting again replaces the earlier pick.
 * Returns the story with the counts as they now stand.
 */
export function voteStoryPoll(id: string, option: number, sticker?: number) {
  return api.post<StoryDTO>(`/api/stories/${id}/vote`, sticker == null ? { option } : { option, sticker });
}

/**
 * The emoji the server accepts as reactions.
 *
 * The app ships its own copy in `data/story-reactions.ts` so the bar draws
 * offline and on the first frame; this is here to check that copy against the
 * server rather than to render from.
 */
export function storyReactionCatalogue() {
	return api.get<{ standard: string[]; extended: string[]; all?: string[] }>('/api/stories/reactions');
}

/** Start a collaborative story. Collaborators are chosen from your contacts, up to nine. */
export function createCollab(body: {
  title?: string;
  visibility?: Exclude<StoryVisibility, 'custom'>;
  ttl_hours?: number;
  collaborator_ids: string[];
}) {
  return api.post<StoryCollabDTO>('/api/story-collabs', body);
}

/** The live collaborative stories you may add to, newest first. */
export function listMyCollabs() {
  return api.get<StoryCollabDTO[]>('/api/story-collabs');
}

export function getCollab(id: string) {
  return api.get<StoryCollabDTO>(`/api/story-collabs/${id}`);
}

/** Owner only. */
export function addCollabMembers(id: string, userIds: string[]) {
  return api.post<StoryCollabDTO>(`/api/story-collabs/${id}/members`, { user_ids: userIds });
}

/** Say yes to an invite. Declining is removeCollabMember with your own id. */
export function acceptCollab(id: string) {
  return api.post<StoryCollabDTO>(`/api/story-collabs/${id}/accept`, {});
}

/**
 * The owner removes someone (what they added goes too), or anyone leaves by
 * passing their own id (what they added stays). Passing your own id while
 * invited declines the invite.
 */
export function removeCollabMember(id: string, userId: string) {
  return api.del<void>(`/api/story-collabs/${id}/members/${userId}`);
}

/** Owner only: ends the collaborative story and everything added to it. */
export function deleteCollab(id: string) {
  return api.del<void>(`/api/story-collabs/${id}`);
}

export function deleteStory(id: string) {
  return api.del<void>(`/api/stories/${id}`);
}

/** Map API story → UI Story shape, including its structured composition. */
export function mapStoryDTO(s: StoryDTO): import('@/data/mock').Story {
  // Media stories use real URLs; text/audio use accent as the visual (no stock photos).
  const cover =
    s.media_url && (s.kind === 'image' || s.kind === 'video' || s.kind === 'audio' || s.kind === 'text')
      ? mediaFileURL(s.media_url)
      : '';
  const composition = parseStoryCaption(s.kind, s.caption);
  const leftMs = new Date(s.expires_at).getTime() - Date.now();
  const leftH = Math.max(0, Math.round(leftMs / 3600000));
  return {
    id: s.id,
    user: s.is_own ? 'You' : s.author_name || 'Someone',
    username: s.author_username ? `@${s.author_username.replace(/^@/, '')}` : '',
    authorId: s.author_id,
    avatarUri: s.author_avatar || '',
    coverUri: cover,
    kind: s.kind,
    caption: composition.displayCaption,
    composition,
    postedAt: relativeTime(s.created_at),
    expiresIn: leftH > 0 ? `${leftH}h left` : 'expiring',
    durationSec: s.duration_sec || 5,
    accent: s.accent || '#4F46E5',
    // Absent means allowed: an older server that does not send these must
    // not read as "everything switched off".
    allowComments: s.allow_comments !== false,
    allowAnonymousReplies: s.allow_anonymous_replies !== false,
    commentsPrivate: s.comments_private === true,
    viewers: s.viewers,
    // Absent on a server that predates multi-emoji reactions; empty reads
    // the same as "nobody reacted", which is what that server means.
    reactions: s.reactions ?? [],
    myReactions: s.my_reactions ?? [],
    poll: s.poll ? mapPoll(s.poll) : undefined,
    polls: mapPolls(s),
    replies: 0,
    isViewed: s.is_viewed,
    isOwn: s.is_own,
    visibility: s.visibility,
    isAnonymous: s.is_anonymous,
    momentVisibility: s.moment_visibility,
    closeColor: s.close_color || undefined,
    closeName: s.close_name || undefined,
    closeEmoji: s.close_emoji || undefined,
    collabId: s.collab_id,
    collab: s.collab,
    mentionsMe: s.mentions_me === true,
    mentionKind: s.mention_kind,
    canReshare: s.can_reshare === true,
    resharedFrom: s.reshared_from
      ? {
          storyId: s.reshared_from.story_id,
          authorId: s.reshared_from.author_id,
          name: s.reshared_from.author_name || '',
          username: s.reshared_from.author_username || '',
          avatarUri: s.reshared_from.author_avatar || '',
        }
      : undefined,
    createdAt: s.created_at,
    expiresAt: Number.isFinite(Date.parse(s.expires_at)) ? Date.parse(s.expires_at) : undefined,
    music: s.music?.url
      ? { url: s.music.url, title: s.music.title ?? '', startMs: Math.max(0, s.music.start_ms ?? 0) }
      : undefined,
  };
}

export function mapPoll(p: StoryPollDTO): import('@/data/mock').StoryPoll {
  return { sticker: p.sticker ?? 0, counts: p.counts ?? [], total: p.total ?? 0, myVote: p.my_vote };
}

/** Every poll on a story; a server from before the list sends only `poll`. */
export function mapPolls(s: Pick<StoryDTO, 'poll' | 'polls'>): import('@/data/mock').StoryPoll[] | undefined {
  if (s.polls?.length) return s.polls.map(mapPoll);
  return s.poll ? [mapPoll(s.poll)] : undefined;
}

/** How long ago, in a word. */
export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return t('channel.just_now');
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

// ── Blind channel ───────────────────────────────────────────────────────────
//
// Private replies to an anonymous story. Nothing here carries a user id, a
// username or an avatar — that is the point, and the server enforces it.

export type AnonThread = {
  id: string;
  story_id: string;
  last_message_at: string;
  created_at: string;
  author_revealed: boolean;
  sender_revealed: boolean;
  /** Which side the reader is on — never who the other party is. */
  role: 'author' | 'sender';
  /** First line, so threads can be told apart without a name. */
  preview?: string;
  unread?: number;
  /** Which story this is about. Never carries the story's author. */
  story_kind?: string;
  story_caption?: string;
  story_media_url?: string;
  story_expired: boolean;
};

export type AnonMessage = {
  id: number;
  /** Which side wrote it. Never who. */
  from_author: boolean;
  body: string;
  created_at: string;
};

/**
 * Write privately to a story's author without naming yourself.
 *
 * Succeeds even when the author has blocked you — the server drops it
 * silently, so this resolving is not proof it was delivered.
 */
export function writeAnon(storyId: string, body: string) {
  return api.post<void>(`/api/stories/${storyId}/anon`, { body });
}

/** Threads on the caller's own stories. */
export function anonInbox() {
  return api.get<AnonThread[]>('/api/anon-threads');
}

export function anonMessages(threadId: string) {
  return api.get<AnonMessage[]>(`/api/anon-threads/${threadId}/messages`);
}

export function replyAnon(threadId: string, body: string) {
  return api.post<AnonMessage>(`/api/anon-threads/${threadId}/messages`, { body });
}

/** Author only. The sender is never told. */
export function blockAnon(threadId: string) {
  return api.post<void>(`/api/anon-threads/${threadId}/block`, {});
}

/**
 * Offer to be known.
 *
 * Returns a chat id once both sides have agreed — at which point the blind
 * thread and everything in it is gone, and the conversation continues in a
 * normal chat. Nothing is carried across: those messages were written under
 * anonymity, and moving them would attribute them backwards.
 */
export function revealAnon(threadId: string) {
  return api.post<{ chat_id?: string } | void>(`/api/anon-threads/${threadId}/reveal`, {});
}

// ── Comments ────────────────────────────────────────────────────────────────

/** A comment, on a story or on a post. */
export type CommentDTO = {
  id: number;
  /** Set on replies; always the top-level comment, never a reply to a reply. */
  parent_id?: number;
  body: string;
  /** Empty on anonymous comments — the server strips them, not the client. */
  author_id: string;
  author_name: string;
  author_username: string;
  author_avatar: string;
  is_anonymous: boolean;
  /** True for your own, including your own anonymous ones. */
  is_mine: boolean;
  created_at: string;
  reactions?: StoryReactionCount[];
  my_reactions?: string[];
};

export type StoryCommentDTO = CommentDTO & { story_id: string };

export function listComments(storyId: string) {
  return api.get<StoryCommentDTO[]>(`/api/stories/${storyId}/comments`);
}

export function addComment(
  storyId: string,
  body: string,
  opts: { parentId?: number; anonymous?: boolean } = {},
) {
  return api.post<StoryCommentDTO>(`/api/stories/${storyId}/comments`, {
    body,
    parent_id: opts.parentId,
    is_anonymous: opts.anonymous ?? false,
  });
}

/** Own comment, or any comment on your own story. */
export function deleteComment(commentId: number) {
  return api.del<void>(`/api/story-comments/${commentId}`);
}

export function setStoryCommentReactions(commentId: number, emojis: readonly string[]) {
  return api.post<void>(`/api/story-comments/${commentId}/react`, { reactions: emojis });
}
