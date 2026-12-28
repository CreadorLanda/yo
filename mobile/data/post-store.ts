import { useSyncExternalStore } from 'react';

import { bakeWear } from '@/data/lens/bake';
import { isBare } from '@/data/lens/look';
import { t } from '@/i18n';

import { ApiError } from './api/client';
import { uploadMedia } from './api/media';
import { prepareVideo } from './video-upload';
import {
  createPost,
  deletePost,
  getPost,
  listFeed,
  listPosts,
  patchPostSettings,
  sentPost,
  setPostReactions,
  type PostDTO,
  type PostKind,
  type PostPolicyDTO,
  type PostVisibility,
} from './api/posts';
import type { CapturedItem } from './camera-modes';
import { effectRender } from './effect-render';
import { shareOut, type ShareOut } from './share-out';
import { applyMyReactions, tapReaction, type StoryReactionCount } from './story-reactions';
import { renderReel, renderStory } from './story-render';
import { forgetOnItsWay, keepOnItsWay, leftOnItsWay } from './on-its-way';
import { showToast } from './toast-store';

/**
 * Posts and reels: the grid on each profile, and the one that is open.
 *
 * One list per author, keyed by user id or `me`, and one of everybody I know,
 * `FEED`, for the Stories tab, where a post is for as long as its author chose.
 * What changes on a post, a reaction or a setting, changes wherever it is shown.
 *
 * Publishing works the way stories do. The composer closes at once, a tile
 * appears in the grid marked as uploading, and the upload carries on behind
 * it; a toast says how it ended. A failed one stays in the grid so it can be
 * retried rather than silently lost.
 */

export type PostSlide = {
  id: string;
  kind: 'image' | 'video';
  /** A server path, or a local file while the post is still uploading. */
  uri: string;
  width?: number;
  height?: number;
  durationMs?: number;
};

/** What the author lets people do on a post. */
export type PostPolicy = {
  allowComments: boolean;
  allowAnonReplies: boolean;
  /** Only the author reads the comments. */
  commentsPrivate: boolean;
  allowReactions: boolean;
};

export type Post = PostPolicy & {
  id: string;
  kind: PostKind;
  caption: string;
  visibility: PostVisibility;
  slides: PostSlide[];
  createdAt: string;
  /** Until when it is also among the stories, in ms. */
  storiesUntil: number;
  isOwn: boolean;
  authorId?: string;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  /** Mine: how many people it is only for, and how many it is hidden from. */
  onlyCount: number;
  hideCount: number;
  /** The ones I may read. */
  commentCount: number;
  reactions: StoryReactionCount[];
  myReactions: string[];
  /** Present only on a tile that has not reached the server. */
  uploadStatus?: 'uploading' | 'failed';
};

export type PostPublishInput = {
  kind: PostKind;
  caption: string;
  visibility: PostVisibility;
  /** Ids of the people it is only for, or is hidden from. */
  onlyShareWith: string[];
  hideFrom: string[];
  /** How long it is also among the stories. */
  storiesHours: number;
  policy: PostPolicy;
  items: CapturedItem[];
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  /** Other apps it goes to once it is posted here (#337). */
  shareOut?: ShareOut;
};

const HOUR = 3_600_000;
/** What a post is given when nobody says how long. */
export const STORIES_HOURS = 24;

/** Still among the stories, or never sent: one that failed waits there to be tried again. */
export const isInStories = (p: Pick<Post, 'storiesUntil' | 'uploadStatus'>, now: number) => !!p.uploadStatus || p.storiesUntil > now;

export type PostsState = {
  posts: Post[];
  loading: boolean;
  loaded: boolean;
  error: boolean;
  /** There are older ones to ask for. */
  more: boolean;
};

const PAGE = 30;
/** What I and the people I know have among the stories. */
export const FEED = 'feed';
/** Where a post of mine is shown. */
const MINE = ['me', FEED];
const EMPTY: PostsState = { posts: [], loading: false, loaded: false, error: false, more: false };
const byAuthor = new Map<string, PostsState>();
/** Opened from a link or a notification, and in no list here. */
const alone = new Map<string, Post>();
const failedJobs = new Map<string, PostPublishInput>();
const listeners = new Set<() => void>();

const get = (author: string): PostsState => byAuthor.get(author) ?? EMPTY;

function set(author: string, next: Partial<PostsState>) {
  byAuthor.set(author, { ...get(author), ...next });
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** `me`, someone's id, or `FEED`. */
export function usePosts(author: string): PostsState {
  return useSyncExternalStore(subscribe, () => get(author));
}

export function usePost(id: string): Post | undefined {
  return useSyncExternalStore(subscribe, () => findPost(id));
}

/** A post in some grid, one still uploading, or the one that is open. */
export function findPost(id: string): Post | undefined {
  for (const { posts } of byAuthor.values()) {
    const found = posts.find((p) => p.id === id);
    if (found) return found;
  }
  return alone.get(id);
}

/** Change a post wherever it is. */
function edit(id: string, change: (p: Post) => Post) {
  for (const [author, state] of byAuthor) {
    if (state.posts.some((p) => p.id === id)) {
      byAuthor.set(author, { ...state, posts: state.posts.map((p) => (p.id === id ? change(p) : p)) });
    }
  }
  const one = alone.get(id);
  if (one) alone.set(id, change(one));
  listeners.forEach((l) => l());
}

function forget(id: string) {
  for (const [author, state] of byAuthor) {
    byAuthor.set(author, { ...state, posts: state.posts.filter((p) => p.id !== id) });
  }
  alone.delete(id);
  listeners.forEach((l) => l());
}

/** A post as the server has it now. Its pictures stay the ones on screen. */
function put(dto: PostDTO) {
  const next = mapPostDTO(dto);
  if (!findPost(next.id)) alone.set(next.id, next);
  edit(next.id, (p) => ({ ...next, slides: next.slides.map((s) => p.slides.find((old) => old.id === s.id) ?? s) }));
}

export function mapPostDTO(dto: PostDTO): Post {
  return {
    id: dto.id,
    kind: dto.kind,
    caption: dto.caption,
    visibility: dto.visibility,
    slides: (dto.media ?? []).map((m) => ({
      id: m.id,
      kind: m.kind,
      uri: m.url,
      width: m.width,
      height: m.height,
      durationMs: m.duration_ms,
    })),
    createdAt: dto.created_at,
    storiesUntil: Date.parse(dto.stories_until ?? '') || Date.parse(dto.created_at) + STORIES_HOURS * HOUR,
    isOwn: dto.is_own,
    authorId: dto.author_id,
    authorName: dto.author_name ?? '',
    authorUsername: dto.author_username ?? '',
    authorAvatar: dto.author_avatar ?? '',
    // A server from before these has no such thing to offer.
    allowComments: dto.allow_comments ?? false,
    allowAnonReplies: dto.allow_anonymous_replies ?? false,
    commentsPrivate: dto.comments_private ?? false,
    allowReactions: dto.allow_reactions ?? false,
    onlyCount: dto.only_count ?? 0,
    hideCount: dto.hide_count ?? 0,
    commentCount: dto.comment_count ?? 0,
    reactions: dto.reactions ?? [],
    myReactions: dto.my_reactions ?? [],
  };
}

const ask = (author: string, page: { before?: string; limit: number }) => (author === FEED ? listFeed(page) : listPosts({ author, ...page }));

/** The newest page of someone's grid, or of the feed. */
export async function refreshPosts(author: string): Promise<void> {
  if (get(author).loading) return;
  set(author, { loading: true, error: false });
  try {
    const list = await ask(author, { limit: PAGE });
    // Tiles on their way up, or stuck, which the server knows nothing of. Read
    // after the await: a publish may have started meanwhile, and its tile must
    // not be dropped by a list fetched before it existed.
    const pending = get(author).posts.filter((p) => p.uploadStatus);
    set(author, { posts: [...pending, ...list.map(mapPostDTO)], loading: false, loaded: true, more: list.length === PAGE });
  } catch (e) {
    // A server from before the feed: there is none, and nothing failed.
    const none = author === FEED && e instanceof ApiError && (e.status === 400 || e.status === 404);
    set(author, { loading: false, loaded: true, error: !none });
  }
}

export async function loadMorePosts(author: string): Promise<void> {
  const { posts, loading, more } = get(author);
  const last = posts.filter((p) => !p.uploadStatus).at(-1);
  if (loading || !more || !last) return;
  set(author, { loading: true });
  try {
    const list = await ask(author, { before: last.createdAt, limit: PAGE });
    const have = new Set(get(author).posts.map((p) => p.id));
    set(author, {
      posts: [...get(author).posts, ...list.map(mapPostDTO).filter((p) => !have.has(p.id))],
      loading: false,
      more: list.length === PAGE,
    });
  } catch {
    set(author, { loading: false });
    showToast(t('posts.load_failed'), 'error', 3200);
  }
}

/**
 * Bring the open post up to date. `gone` when it does not exist, or is no longer
 * for me; it then leaves every grid here.
 */
export async function loadPost(id: string): Promise<'ok' | 'gone' | 'failed'> {
  try {
    put(await getPost(id));
    return 'ok';
  } catch (e) {
    if (!(e instanceof ApiError) || (e.status !== 404 && e.status !== 400)) return 'failed';
    forget(id);
    return 'gone';
  }
}

/** What I last asked to leave on each post, while the server does not have it. */
const wanted = new Map<string, string[]>();

/**
 * Add or take back one of my reactions. Shown at once and sent one at a time:
 * two quick taps would otherwise race, and leave what the first one said.
 */
export async function reactToPost(id: string, emoji: string): Promise<void> {
  const post = findPost(id);
  if (!post) return;
  const busy = wanted.has(id);
  const mine = tapReaction(post.myReactions, emoji);
  wanted.set(id, mine);
  edit(id, (p) => ({ ...p, myReactions: mine, reactions: applyMyReactions(p.reactions, p.myReactions, mine) }));
  if (busy) return;
  try {
    for (let next = wanted.get(id); next; ) {
      const dto = await setPostReactions(id, next);
      const last = wanted.get(id);
      if (last === next) {
        wanted.delete(id);
        put(dto);
        return;
      }
      next = last;
    }
  } catch {
    wanted.delete(id);
    showToast(t('posts.react_failed'), 'error', 3200);
    await loadPost(id);
  }
}

/** Open or close comments and reactions on a post of mine. It goes back if the server refuses. */
export async function changePostPolicy(id: string, patch: Partial<PostPolicy>): Promise<void> {
  const before = findPost(id);
  if (!before) return;
  edit(id, (p) => ({ ...p, ...patch }));
  try {
    put(await patchPostSettings(id, policyDTO(patch)));
  } catch {
    edit(id, (p) => ({
      ...p,
      allowComments: before.allowComments,
      allowAnonReplies: before.allowAnonReplies,
      commentsPrivate: before.commentsPrivate,
      allowReactions: before.allowReactions,
    }));
    showToast(t('posts.settings_failed'), 'error', 3200);
  }
}

function policyDTO(p: Partial<PostPolicy>): Partial<PostPolicyDTO> {
  return {
    allow_comments: p.allowComments,
    allow_anonymous_replies: p.allowAnonReplies,
    comments_private: p.commentsPrivate,
    allow_reactions: p.allowReactions,
  };
}

/** The comments were read, or one was written or removed: how many there are now. */
export function setPostCommentCount(id: string, count: number): void {
  if (findPost(id)?.commentCount !== count) edit(id, (p) => ({ ...p, commentCount: count }));
}

/**
 * Publish in the background. The caller closes the composer right after.
 */
export function queuePostPublish(input: PostPublishInput): string {
  const localId = `pending_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  showPending(localId, input, 'uploading');
  showToast(t(input.kind === 'reel' ? 'posts.sending_reel' : 'posts.sending_post'), 'info', 0);
  void runPublish(localId, input, true);
  return localId;
}

/** Its tile, in the lists where a post of mine is. */
function showPending(localId: string, input: PostPublishInput, uploadStatus: 'uploading' | 'failed', at = new Date()): void {
  const tile: Post = {
    id: localId,
    kind: input.kind,
    caption: input.caption,
    visibility: input.visibility,
    slides: input.items.map((item, i) => ({
      id: `${localId}_${i}`,
      kind: item.kind === 'video' ? 'video' : 'image',
      uri: item.uri,
      width: item.width,
      height: item.height,
      durationMs: item.durationMs,
    })),
    createdAt: at.toISOString(),
    storiesUntil: at.getTime() + input.storiesHours * HOUR,
    isOwn: true,
    authorName: input.authorName,
    authorUsername: input.authorUsername,
    authorAvatar: input.authorAvatar,
    ...input.policy,
    onlyCount: input.onlyShareWith.length,
    hideCount: input.hideFrom.length,
    commentCount: 0,
    reactions: [],
    myReactions: [],
    uploadStatus,
  };
  for (const list of MINE) set(list, { posts: [tile, ...get(list).posts] });
}

/**
 * What was on its way when the system closed the app (#815). What arrived all the
 * same is left to the server's list, and the rest is there to be tried again.
 * How many of those there are.
 */
export async function restorePosts(): Promise<number> {
  let left = 0;
  for (const { id, at, what } of await leftOnItsWay<PostPublishInput>('post')) {
    if (findPost(id)) continue;
    const there = await sentPost(id).catch(() => null);
    if (there) {
      await forgetOnItsWay(id);
      alsoTo(what, there);
      continue;
    }
    if (findPost(id)) continue;
    failedJobs.set(id, what);
    showPending(id, what, 'failed', new Date(at));
    left += 1;
  }
  return left;
}

export function retryPostPublish(localId: string): boolean {
  const job = failedJobs.get(localId);
  if (!job) return false;
  failedJobs.delete(localId);
  edit(localId, (p) => ({ ...p, uploadStatus: 'uploading' }));
  showToast(t(job.kind === 'reel' ? 'posts.sending_reel' : 'posts.sending_post'), 'info', 0);
  void runPublish(localId, job);
  return true;
}

/** Drop a tile that never reached the server. */
export function discardPendingPost(localId: string): void {
  void forgetOnItsWay(localId);
  failedJobs.delete(localId);
  forget(localId);
}

/** The same one with its filter in the file, or as it is when it has none. */
async function dressed(item: CapturedItem): Promise<CapturedItem> {
  const { wear, ...rest } = item;
  if (!wear || isBare(wear)) return item;
  if (item.kind === 'video') return { ...rest, uri: (await prepareVideo(item.uri, { spanMs: item.durationMs ?? 60_000, wear })).uri, mimeType: 'video/mp4' };
  return { ...rest, ...(await bakeWear(item.uri, wear, item.mimeType)), mimeType: 'image/jpeg' };
}

/** The other apps it was to go to: they come after the answer, which never did. */
function alsoTo({ shareOut: to, kind, caption }: PostPublishInput, there: PostDTO): void {
  if (to) void shareOut(to, { kind, caption, mediaIds: (there.media ?? []).map((m) => m.id) });
}

function arrived(localId: string, { kind }: PostPublishInput, post: Post): void {
  failedJobs.delete(localId);
  void forgetOnItsWay(localId);
  for (const list of MINE) set(list, { posts: [post, ...get(list).posts.filter((p) => p.id !== localId && p.id !== post.id)] });
  showToast(t(kind === 'reel' ? 'posts.posted_reel' : 'posts.posted_post'), 'success', 2600);
}

/** Changes when somebody signs out. */
let session = 0;

/** `first`: it was never tried. Another try asks before if the one before it arrived, and only its answer was lost. */
async function runPublish(localId: string, input: PostPublishInput, first = false): Promise<void> {
  const mine = session;
  try {
    const there = first ? null : await sentPost(localId).catch((e: unknown) => (e instanceof ApiError ? null : Promise.reject(e)));
    if (there) {
      arrived(localId, input, mapPostDTO(there));
      alsoTo(input, there);
      return;
    }
    if (first) input = await keepOnItsWay('post', localId, input);
    // One at a time, in order. Slides are large, and a failure halfway is
    // cheaper to retry than ten uploads racing each other on a phone link.
    const mediaIds: string[] = [];
    const drawnInto = new Set<number>();
    for (let i = 0; i < input.items.length; i++) {
      const asked = input.items[i];
      if (asked.kind === 'video' && asked.effect) {
        // Filmed with an effect: the server draws it into the clip, over the
        // filter that goes on it on the way there.
        const done = await renderStory(await effectRender(asked, asked.effect, { wear: asked.wear }));
        mediaIds.push(done.id);
        drawnInto.add(i);
        continue;
      }
      if (asked.parts) {
        mediaIds.push((await renderReel(asked.parts)).id);
        drawnInto.add(i);
        continue;
      }
      const item = await dressed(asked);
      if (item !== asked) {
        // Its filter is on it from here on: on the tile, and should it have to be sent again.
        input = { ...input, items: input.items.map((was, at) => (at === i ? item : was)) };
        edit(localId, (p) => ({ ...p, slides: p.slides.map((s, at) => (at === i ? { ...s, uri: item.uri } : s)) }));
      }
      const video = item.kind === 'video';
      const up = await uploadMedia({
        uri: video ? (await prepareVideo(item.uri, { spanMs: item.durationMs ?? 60_000 })).uri : item.uri,
        mimeType: item.mimeType ?? (video ? 'video/mp4' : 'image/jpeg'),
        width: item.width,
        height: item.height,
        durationMs: item.durationMs,
      });
      mediaIds.push(up.id);
    }
    // Signed out meanwhile: it would go out as whoever is in now.
    if (mine !== session) return;
    const dto = await createPost({
      kind: input.kind,
      caption: input.caption,
      visibility: input.visibility,
      media_ids: mediaIds,
      only_share_with: input.onlyShareWith.length > 0 ? input.onlyShareWith : undefined,
      hide_from: input.hideFrom.length > 0 ? input.hideFrom : undefined,
      stories_hours: input.storiesHours,
      ...policyDTO(input.policy),
      client_id: localId,
    });
    if (mine !== session) return;
    const mapped = mapPostDTO(dto);
    // Keep showing the local files: they are already on the device, and the
    // server copies would have to be downloaded to show the same picture. Not
    // where that copy is another video, with the effect or all of the parts in it.
    mapped.slides = mapped.slides.map((slide, i) => ({ ...slide, uri: drawnInto.has(i) ? slide.uri : (input.items[i]?.uri ?? slide.uri) }));
    arrived(localId, input, mapped);
    if (input.shareOut) void shareOut(input.shareOut, { kind: input.kind, caption: input.caption, mediaIds });
  } catch (e) {
    if (mine !== session) return;
    const detail = e && typeof e === 'object' && 'message' in e ? String((e as { message?: string }).message) : '';
    failedJobs.set(localId, input);
    edit(localId, (p) => ({ ...p, uploadStatus: 'failed' }));
    showToast(detail ? `${t('posts.post_failed')}: ${detail}` : t('posts.post_failed'), 'error', 4200);
  }
}

/** Delete on the server first; the tile goes only once that is confirmed. */
export async function removeMyPost(id: string): Promise<void> {
  await deletePost(id);
  forget(id);
}

/**
 * Drop everything on sign-out. Module state outlives the account that
 * fetched it, and the next person would open their profile to someone
 * else's grid.
 */
export function resetPostStore(): void {
  session += 1;
  failedJobs.clear();
  wanted.clear();
  byAuthor.clear();
  alone.clear();
  listeners.forEach((l) => l());
}
