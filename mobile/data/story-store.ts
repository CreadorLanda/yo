import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { mediaFileURL, uploadMedia } from '@/data/api/media';
import { renderStory } from '@/data/story-render';
import type { Wear } from '@/data/lens/look';
import { prepareVideo } from '@/data/video-upload';
import {
  createStory,
  getStory,
  listStories,
  mapPoll,
  mapPolls,
  mapStoryDTO,
  reactStory,
  sentStory,
  setCommentSettings,
  voteStoryPoll,
  type StoryDTO,
  type StoryKind,
  type MomentVisibility,
  type StoryVisibility,
} from '@/data/api/stories';
import { ApiError } from '@/data/api/client';
import { mediaIdFromURL } from '@/data/media-cache';
import { refreshMoments } from '@/data/moment-store';
import { forgetOnItsWay, keepOnItsWay, leftOnItsWay } from '@/data/on-its-way';
import { shareOut } from '@/data/share-out';
import type { Story } from '@/data/mock';
import { groupCollabs } from '@/data/story-collab';
import { storyRequest } from '@/data/story-request';
import { applyMyReactions } from '@/data/story-reactions';
import { parseStoryCaption } from '@/data/story-composition';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/**
 * Stories feed — backend only. No mock seed.
 * Supports WhatsApp-style background publish with optimistic UI + toast.
 */

let feed: Story[] = [];
let booted = false;
let loading = false;
let lastError: string | null = null;
/** localId → last failed job for retry */
const failedJobs = new Map<string, StoryPublishInput>();
/** What a caller wants to hear back about a publish; kept across a retry. */
type PublishHooks = {
  /** After the server confirmed it. `shared` ends once the other apps it goes to were told. */
  onPublished?: (shared: Promise<void>) => void;
  /** After the upload or the POST failed. */
  onFailed?: (localId: string) => void;
};
const publishedHooks = new Map<string, PublishHooks>();
const listeners = new Set<() => void>();

/**
 * Take stories off the feed once they expire.
 *
 * The feed is fetched once and then only patched, and nothing ever looked at
 * when a story ends: one posted yesterday stayed on the screen, its photo
 * already deleted on the server, as a "No longer available" card until the
 * next pull to refresh. A timer now drops each story at its own expiry, and
 * the app coming back to the front checks again, since timers stop while it
 * is in the background.
 */
let pruneTimer: ReturnType<typeof setTimeout> | null = null;

function dropExpired(): boolean {
  const now = Date.now();
  if (!feed.some((s) => s.expiresAt !== undefined && s.expiresAt <= now)) return false;
  feed = feed.filter((s) => s.expiresAt === undefined || s.expiresAt > now);
  return true;
}

function schedulePrune() {
  if (pruneTimer) clearTimeout(pruneTimer);
  pruneTimer = null;
  const next = feed.reduce<number | null>(
    (min, s) => (s.expiresAt !== undefined && (min === null || s.expiresAt < min) ? s.expiresAt : min),
    null,
  );
  if (next === null) return;
  // A timer this long is held back on Android; an hour is enough to notice.
  const wait = Math.min(Math.max(0, next - Date.now()) + 500, 60 * 60 * 1000);
  pruneTimer = setTimeout(() => {
    pruneTimer = null;
    emit();
  }, wait);
}

function emit() {
  dropExpired();
  // The parts of a collaborative story are watched as one, in order.
  feed = groupCollabs(feed);
  schedulePrune();
  listeners.forEach((l) => l());
}

AppState.addEventListener('change', (state) => {
  if (state === 'active' && dropExpired()) emit();
});

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export type StoryPublishInput = {
  kind: StoryKind;
  caption: string;
  /** Local file URI for image/video/audio or a text-story background. */
  localMediaUri?: string | null;
  /**
   * Several files, or a shrunk video, the server makes into the one video
   * published. `localMediaUri` is then only what the card shows meanwhile.
   */
  render?: import('./story-layout').StoryRender;
  /** What is still to be done to a video as it goes out: its filter, and the stretch of it. Everything in one encoding. */
  film?: { wear: Wear; cut?: { startMs: number; endMs: number } };
  mediaMimeType?: string;
  audioDurationMs?: number;
  accent?: string;
  visibility?: StoryVisibility;
  isAnonymous?: boolean;
  durationSec?: number;
  /** Hours before it expires. Server clamps to 1..72; omit for 24. */
  ttlHours?: number;
  allowComments?: boolean;
  allowAnonymousReplies?: boolean;
  commentsPrivate?: boolean;
  /** Keep it on the profile as a moment, for this audience. */
  momentVisibility?: MomentVisibility;
  /** User ids: with visibility custom, the whole audience. */
  onlyShareWith?: string[];
  /** User ids the story is hidden from. */
  hideFrom?: string[];
  /** A track from this device, played under the story. */
  music?: import('./story-music').StoryMusicDraft;
  /**
   * Add it to a collaborative story. The collab decides who sees it, so the
   * audience, anonymity and moment fields above are not sent.
   */
  collabId?: string;
  /** The collaborative story's name, for the status toast. */
  collabTitle?: string;
  /**
   * A story you were mentioned in, added to your own (#655). The server
   * refuses anonymity, a moment or a collab with it, so none is sent.
   */
  resharedFromStoryId?: string;
  /** Its author's name, for the card while it uploads. */
  resharedFromName?: string;
  /** Let the people this story mentions reshare it. Absent: the account default. */
  allowMentionReshare?: boolean;
  /** Other apps it goes to once it is posted here (#337). */
  shareOut?: import('./share-out').ShareOut;
  /** The name it goes by, for one that is kept elsewhere on this phone and may be tried anew. */
  clientId?: string;
  /** Display fields for optimistic card. */
  authorName?: string;
  authorUsername?: string;
  authorAvatar?: string;
};

/** Load feed from API. Replaces local feed (empty when offline / no stories). */
export async function bootstrapStories(force = false): Promise<void> {
  if (loading) return;
  if (booted && !force) return;
  loading = true;
  lastError = null;
  emit();
  try {
    const list = await listStories();
    // The server knows nothing of one on its way up, nor of one that did not
    // get there: they went from the screen, and nobody was told (#815).
    feed = [...feed.filter((s) => s.uploadStatus), ...(list ?? []).map(mapStoryDTO)];
    booted = true;
  } catch (e) {
    lastError = e instanceof Error ? e.message : 'stories_load_failed';
    // Keep previous feed if we already had data; otherwise stay empty. Not
    // marked loaded: a load that failed (a 401 before sign-in, no network)
    // must be retried, not mistaken for an empty feed.
  } finally {
    loading = false;
    emit();
  }
}

/** Force refresh (pull-to-refresh / after publish). */
export async function refreshStories(): Promise<void> {
  booted = false;
  await bootstrapStories(true);
}

export function useStories(): Story[] {
  return useSyncExternalStore(subscribe, () => feed);
}

export function useStoriesLoading(): boolean {
  return useSyncExternalStore(subscribe, () => loading);
}

export function useStoriesError(): string | null {
  return useSyncExternalStore(subscribe, () => lastError);
}

export function getStoriesLocal(): Story[] {
  return feed;
}

export function getStoryLocal(id: string): Story | undefined {
  return feed.find((s) => s.id === id);
}

/** Fetch one story if missing from feed (deep link / viewer). */
export async function ensureStory(id: string): Promise<Story | undefined> {
  const local = getStoryLocal(id);
  if (local) return local;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
  try {
    const dto = await getStory(id);
    const s = mapStoryDTO(dto);
    feed = [s, ...feed.filter((x) => x.id !== s.id)];
    emit();
    return s;
  } catch {
    return undefined;
  }
}

export function prependStoryFromDTO(dto: StoryDTO) {
  const s = mapStoryDTO(dto);
  feed = [s, ...feed.filter((x) => x.id !== s.id)];
  emit();
}

export function markStoryViewedLocal(id: string) {
  feed = feed.map((s) => (s.id === id ? { ...s, isViewed: true } : s));
  emit();
}

/**
 * The author blocks or reopens comments, or makes them private, after
 * publishing (#601). The feed moves first so the switch answers the tap, and
 * a refusal puts it back and says so.
 */
export async function updateStoryComments(
  id: string,
  change: { allowComments?: boolean; commentsPrivate?: boolean },
): Promise<void> {
  const before = feed.find((s) => s.id === id);
  if (!before) return;
  patchStoryLocal(id, change);
  try {
    await setCommentSettings(id, {
      allow_comments: change.allowComments,
      comments_private: change.commentsPrivate,
    });
  } catch {
    patchStoryLocal(id, {
      allowComments: before.allowComments,
      commentsPrivate: before.commentsPrivate,
    });
    showToast(t('chats.action_failed_title'));
  }
}

function patchStoryLocal(id: string, patch: Partial<Story>) {
  feed = feed.map((s) => (s.id === id ? { ...s, ...patch } : s));
  emit();
}

/**
 * Replace your reactions on a story.
 *
 * The feed moves first so the chip answers the tap, then the server's own
 * counts land on top: somebody else may have reacted in between, and their
 * number is the true one.
 *
 * A failure puts the old set back. Leaving a chip lit that the server never
 * accepted is worse than the tap appearing not to register — the count would
 * be wrong until the next refresh, with nothing to say so.
 */
export async function setStoryReactions(id: string, emojis: string[]): Promise<void> {
  const story = getStoryLocal(id);
  if (!story) return;
  const previousMine = story.myReactions ?? [];
  const previousCounts = story.reactions ?? [];

  patchStoryLocal(id, {
    reactions: applyMyReactions(previousCounts, previousMine, emojis),
    myReactions: emojis,
  });

  // A story still uploading has no server id to react to yet.
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;

  try {
    const dto = await reactStory(id, emojis);
    patchStoryLocal(id, {
      reactions: dto.reactions ?? [],
      myReactions: dto.my_reactions ?? [],
    });
  } catch {
    patchStoryLocal(id, { reactions: previousCounts, myReactions: previousMine });
    showToast(t('stories.react_failed'), 'error', 2600);
  }
}

/**
 * Vote on one poll of a story, or change your vote on it.
 *
 * Moves the bar at once, like a reaction, then settles on the server's counts:
 * other people vote too. A failure puts the old result back.
 */
export async function voteStoryPollLocal(id: string, option: number, sticker = 0): Promise<void> {
  const story = getStoryLocal(id);
  if (!story || story.isOwn) return;
  const previousPolls = story.polls;
  const previousPoll = story.poll;
  const current = (story.polls ?? (story.poll ? [story.poll] : [])).find((p) => p.sticker === sticker);
  if (current?.myVote === option) return;
  const counts = [...(current?.counts ?? [])];
  while (counts.length <= option) counts.push(0);
  let total = current?.total ?? 0;
  if (current?.myVote != null && counts[current.myVote] > 0) {
    counts[current.myVote] -= 1;
  } else {
    total += 1;
  }
  counts[option] += 1;
  const next = { sticker, counts, total, myVote: option };
  const others = (story.polls ?? (story.poll ? [story.poll] : [])).filter((p) => p.sticker !== sticker);
  const polls = [...others, next].sort((a, b) => a.sticker - b.sticker);
  patchStoryLocal(id, { polls, poll: polls[0] });

  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  try {
    const dto = await voteStoryPoll(id, option, sticker);
    patchStoryLocal(id, { poll: dto.poll ? mapPoll(dto.poll) : undefined, polls: mapPolls(dto) });
  } catch {
    patchStoryLocal(id, { poll: previousPoll, polls: previousPolls });
    showToast(t('stories.poll_vote_failed'), 'error', 2600);
  }
}

/**
 * Your own stories carry your photo as it was when they were fetched. After
 * a new one is saved they would show the old one until the next refresh.
 */
export function setOwnStoriesAvatarLocal(avatarUri: string) {
  if (!feed.some((s) => s.isOwn && s.avatarUri !== avatarUri)) return;
  feed = feed.map((s) => (s.isOwn && !s.isAnonymous ? { ...s, avatarUri } : s));
  emit();
}

export function removeStoryLocal(id: string) {
  feed = feed.filter((s) => s.id !== id);
  failedJobs.delete(id);
  publishedHooks.delete(id);
  void forgetOnItsWay(id);
  emit();
}

export function storiesBooted() {
  return booted;
}

export function useHasUploadingStory(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => feed.some((s) => s.isOwn && s.uploadStatus === 'uploading'),
  );
}

/**
 * Queue a story publish in the background (WhatsApp-style):
 * 1. Optimistic card appears immediately as "uploading"
 * 2. Upload media + POST /stories off the UI thread of the composer
 * 3. Toast reports progress / success / failure
 * Caller should navigate back right after invoking this.
 */
export function queueStoryPublish(
  input: StoryPublishInput,
  opts?: PublishHooks,
): string {
  const localId = `pending_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  showPending(localId, input, 'uploading');
  showToast(sendingLabel(input), 'info', 0);

  if (opts?.onPublished || opts?.onFailed) publishedHooks.set(localId, opts);
  void runPublish(localId, input, true);
  return localId;
}

function showPending(localId: string, input: StoryPublishInput, uploadStatus: 'uploading' | 'failed'): void {
  const coverUri =
    input.localMediaUri && (input.kind === 'image' || input.kind === 'video' || input.kind === 'text')
      ? input.localMediaUri
      : '';
  const composition = parseStoryCaption(input.kind, input.caption);

  const optimistic: Story = {
    id: localId,
    user: input.isAnonymous ? 'Anonymous' : input.authorName || 'You',
    username: input.authorUsername || '',
    avatarUri: input.authorAvatar || '',
    coverUri,
    kind: input.kind,
    caption: composition.displayCaption,
    composition,
    postedAt: 'now',
    expiresIn: '24h left',
    durationSec: input.durationSec ?? 5,
    accent: input.accent || '#4F46E5',
    viewers: 0,
    replies: 0,
    isViewed: false,
    isOwn: true,
    visibility: input.visibility,
    isAnonymous: input.isAnonymous,
    collabId: input.collabId,
    resharedFrom: input.resharedFromStoryId
      ? { authorId: '', name: input.resharedFromName ?? '', username: '', avatarUri: '' }
      : undefined,
    allowComments: true,
    uploadStatus,
    audioSec: input.kind === 'audio' ? Math.round((input.audioDurationMs ?? 0) / 1000) : undefined,
  };

  feed = [optimistic, ...feed.filter((x) => x.id !== localId)];
  emit();
}

/**
 * What was on its way when the system closed the app (#815). What arrived all the
 * same is left to the server's list, and the rest is there to be tried again.
 * How many of those there are.
 */
export async function restoreStories(): Promise<number> {
  let left = 0;
  for (const { id, what } of await leftOnItsWay<StoryPublishInput>('story')) {
    if (getStoryLocal(id)) continue;
    const there = await sentStory(id).catch((e: unknown) => isOver(e));
    if (there) {
      await forgetOnItsWay(id);
      if (there !== true) void alsoTo(what, there);
      continue;
    }
    if (getStoryLocal(id)) continue;
    failedJobs.set(id, what);
    showPending(id, what, 'failed');
    left += 1;
  }
  return left;
}

/** It was published, and its time has passed since. */
const isOver = (e: unknown): boolean => e instanceof ApiError && e.status === 410;

/**
 * The status toast names the collaborative story a part goes to, from sending
 * to done: "Sending story…" alone said nothing about where it went (#653).
 */
function sendingLabel(input: StoryPublishInput): string {
  if (!input.collabId) return t('stories.sending');
  const name = input.collabTitle?.trim();
  return name ? t('stories.collab_sending_named', { name }) : t('stories.collab_sending');
}

function postedLabel(input: StoryPublishInput): string {
  if (!input.collabId) return t('stories.posted');
  const name = input.collabTitle?.trim();
  return name ? t('stories.collab_posted_named', { name }) : t('stories.collab_posted');
}

/** Retry a failed background publish. */
export function retryStoryPublish(localId: string): boolean {
  const job = failedJobs.get(localId);
  if (!job) return false;
  failedJobs.delete(localId);
  feed = feed.map((s) =>
    s.id === localId ? { ...s, uploadStatus: 'uploading' as const } : s,
  );
  emit();
  showToast(sendingLabel(job), 'info', 0);
  void runPublish(localId, job);
  return true;
}

/** The other apps it was to go to: they come after the answer, which never did. */
function alsoTo({ shareOut: to }: StoryPublishInput, there: StoryDTO): Promise<void> {
  const file = mediaIdFromURL(there.media_url ?? '');
  return to ? shareOut(to, { kind: 'story', mediaIds: file ? [file] : [] }) : Promise.resolve();
}

/** Only once the server has said that it is there. */
function arrived(localId: string, input: StoryPublishInput, story: Story, shared: Promise<void>): void {
  feed = [story, ...feed.filter((x) => x.id !== localId && x.id !== story.id)];
  failedJobs.delete(localId);
  void forgetOnItsWay(localId);
  const hooks = publishedHooks.get(localId);
  publishedHooks.delete(localId);
  try {
    hooks?.onPublished?.(shared);
  } catch {
    /* the story is posted; a hook failing must not report it as failed */
  }
  emit();
  showToast(postedLabel(input), 'success', 2600);
}

/** Changes when somebody signs out. */
let session = 0;

/** `first`: it was never tried. Another try asks before if the one before it arrived, and only its answer was lost. */
async function runPublish(localId: string, input: StoryPublishInput, first = false): Promise<void> {
  const name = input.clientId ?? localId;
  const mine = session;
  try {
    if (!first || input.clientId) {
      const there = await sentStory(name).catch((e: unknown) => (e instanceof ApiError && !isOver(e) ? null : Promise.reject(e)));
      if (there) {
        arrived(localId, input, mapStoryDTO(there), alsoTo(input, there));
        return;
      }
    }
    // One with a name of its own is kept by whoever gave it.
    if (first && !input.clientId) input = await keepOnItsWay('story', localId, input);
    let mediaUrl: string | undefined;
    let mediaId: string | undefined;
    if (input.render) {
      showToast(t('stories.composing'), 'info', 0);
      const made = await renderStory(input.render);
      mediaUrl = made.url;
      mediaId = made.id;
      showToast(sendingLabel(input), 'info', 0);
    } else if (
      input.localMediaUri &&
      (input.kind === 'image' || input.kind === 'video' || input.kind === 'audio' || input.kind === 'text')
    ) {
      // A video goes out encoded down to a size that is quick to send and to
      // fetch; one already small enough, or already cut by the trim tool, is
      // sent as it is (#535).
      let uri = input.localMediaUri;
      if (input.kind === 'video') {
        const { wear, cut } = input.film ?? {};
        uri = (await prepareVideo(uri, { ...cut, spanMs: cut ? cut.endMs - cut.startMs : (input.durationSec ?? 30) * 1000, wear })).uri;
        if (input.film) {
          // Its filter is on it from here on: what the card shows meanwhile, and
          // what is sent again should this fail.
          input = { ...input, localMediaUri: uri, film: undefined };
          feed = feed.map((s) => (s.id === localId ? { ...s, coverUri: uri } : s));
          emit();
        }
      }
      const up = await uploadMedia({
        uri,
        name:
          input.kind === 'audio'
            ? `story-audio-${Date.now()}.m4a`
            : undefined,
        mimeType:
          input.mediaMimeType ||
          (input.kind === 'video'
            ? 'video/mp4'
            : input.kind === 'audio'
              ? 'audio/mp4'
              : 'image/jpeg'),
        durationMs: input.audioDurationMs,
      });
      mediaUrl = up.url;
      mediaId = up.id;
    }
    // The track is its own upload, never mixed into the picture or video.
    let musicUrl: string | undefined;
    if (input.music) {
      const up = await uploadMedia({
        uri: input.music.uri,
        name: input.music.name,
        mimeType: input.music.mimeType,
      });
      musicUrl = up.url;
    }

    // Signed out meanwhile: it would go out as whoever is in now.
    if (mine !== session) return;
    const dto = await createStory({ ...storyRequest(input, mediaUrl, musicUrl), client_id: name });
    if (mine !== session) return;
    if (dto.moment_visibility) void refreshMoments('me');

    const mapped = mapStoryDTO(dto);
    // Prefer local preview until remote media is ready; keep server cover when present.
    if (!mapped.coverUri && input.localMediaUri && (input.kind === 'image' || input.kind === 'video' || input.kind === 'text')) {
      mapped.coverUri = input.localMediaUri;
    } else if (mapped.coverUri) {
      mapped.coverUri = mediaFileURL(mapped.coverUri);
    }

    arrived(localId, input, mapped, input.shareOut ? shareOut(input.shareOut, { kind: 'story', mediaIds: mediaId ? [mediaId] : [] }) : Promise.resolve());
  } catch (e) {
    if (mine !== session) return;
    if (isOver(e)) {
      const hooks = publishedHooks.get(localId);
      removeStoryLocal(localId);
      hooks?.onPublished?.(Promise.resolve());
      showToast(postedLabel(input), 'success', 2600);
      return;
    }
    const detail =
      e && typeof e === 'object' && 'message' in e
        ? String((e as { message?: string }).message)
        : '';
    failedJobs.set(localId, input);
    feed = feed.map((s) =>
      s.id === localId ? { ...s, uploadStatus: 'failed' as const } : s,
    );
    emit();
    showToast(
      detail ? `${t('stories.post_failed')}: ${detail}` : t('stories.post_failed'),
      'error',
      4200,
      localId,
    );
    try {
      publishedHooks.get(localId)?.onFailed?.(localId);
    } catch {
      /* the failure is already shown */
    }
  }
}

/**
 * Drop everything on sign-out.
 *
 * The feed is a module-level array, so it outlived the account that fetched
 * it: signing in as someone else showed the previous user's stories, and
 * `isOwn` came back true on every one of them because the flag was computed
 * for whoever was signed in when they were fetched.
 */
export function resetStoryStore(): void {
  session += 1;
  feed = [];
  booted = false;
  loading = false;
  lastError = null;
  failedJobs.clear();
  publishedHooks.clear();
  emit();
}
