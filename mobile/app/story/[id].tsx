import Ionicons from '@expo/vector-icons/Ionicons';

import { Avatar } from '@/components/ui/avatar';
import { DRAG_AWAY, KEEP_KEYBOARD, Modal, closeKeyboard } from '@/components/ui/keyboard-away';
import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { AnonInbox } from '@/components/story/anon-inbox';
import { MentionText } from '@/components/mentions/mention-text';
import { storyText, storyTextBoxStyle, storyTextInk, storyTextStyle } from '@/components/story/story-text';
import { PollCard } from '@/components/story/poll-card';
import { openMentionedUser, StoryMentionSuggest } from '@/components/story/story-mention-suggest';
import { ReactionBar } from '@/components/story/reaction-bar';
import { ReactionTray } from '@/components/ui/reaction-tray';
import { StoryVideo } from '@/components/story/story-video';
import {
  setStoryMusicMuted,
  StoryMusicPlayer,
  toggleStoryMusicMuted,
  useStoryMusicMuted,
} from '@/components/story/story-music';
import { StoryVignette } from '@/components/story/story-vignette';
import { Text, TextInput } from '@/components/ui/text';
import { appAlert } from '@/data/dialog-store';
import { AnswerCard } from '@/components/story/answer-card';
import { StoryPlayCard } from '@/components/story/play-card';
import { StoryRankCard } from '@/components/story/rank-card';
import { AnswersSheet } from '@/components/story/answers-sheet';
import { CloseBadgeSheet } from '@/components/story/close-badge-sheet';
import { MentionSheet } from '@/components/story/mention-sheet';
import { reshareMediaId, reshareRoute } from '@/data/story-reshare-policy';
import { CollabStrip } from '@/components/story/collab-strip';
import { CloseFriendsSheet } from '@/components/story/close-friends-sheet';
import { ViewersSheet } from '@/components/story/viewers-sheet';
import { CachedImage } from '@/components/ui/cached-image';
import { ensureLocal, mediaIdFromURL } from '@/data/media-cache';
import { encodeTextBody } from '@/data/link-preview';
import * as Haptics from 'expo-haptics';
import { type Href, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import {
  KeyboardAvoidingView as KeyboardLiftView,
  KeyboardStickyView,
} from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SLIDE_FADE_MS, SLIDE_SWAP_MS as STORY_TURN_MS, SlideSwap } from '@/components/ui/slide-swap';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useVolumeUp } from '@/hooks/use-volume-up';
import {
  addComment,
  deleteStory,
  listComments,
  deleteComment,
  setStoryCommentReactions,
  viewStory,
  writeAnon,
  answerStoryQuestion,
  type StoryAnswer,
  type StoryCommentDTO,
} from '@/data/api/stories';
import {
  createChat,
  sendMessage as apiSendMessage,
} from '@/data/api/messages';
import { upsertChat } from '@/data/chat-store';
import { encryptForPeerOrFail, ensureKeysPublished } from '@/data/crypto';
import type { Story, StoryComment } from '@/data/mock';
import { MAX_REACTIONS_PER_ITEM } from '@/data/reactions';
import { nextVisibleCommentCount, visibleCommentBatch } from '@/data/story-comment-pagination';
import { StoryDrawing } from '@/components/story/story-drawing';
import { parseStoryCaption, storyPositionTranslation } from '@/data/story-composition';
import { toggleReaction } from '@/data/story-reactions';
import {
  bootstrapStories,
  ensureStory,
  markStoryViewedLocal,
  removeStoryLocal,
  setStoryReactions,
  updateStoryComments,
  useStories,
  voteStoryPollLocal,
} from '@/data/story-store';
import { getMomentsLoaded, refreshMoments, removeMyMoment, useMoments } from '@/data/moment-store';
import { useMiniChatOpen } from '@/data/in-app-banner';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

type ReplyMode = 'comment' | 'private';

const { width: STORY_WIDTH, height: STORY_HEIGHT } = Dimensions.get('window');

export default function StoryViewerScreen() {
  // `moments` is set when opened from a profile's moments: the viewer then
  // plays that author's moments, of any age, instead of the stories feed.
  // `comments` opens the comments straight away: a reply or a mention in
  // them, opened from the activity tab or its push (#547).
  const { id, moments: momentsOf, comments: openComments } = useLocalSearchParams<{
    id: string;
    moments?: string;
    comments?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const allStories = useStories();
  const momentState = useMoments(momentsOf);
  // Include own stories so "Your frame" opens the real API story.
  const visibleStories = momentsOf ? momentState.moments : allStories;

  /**
   * The story on screen, by id, and how many steps the viewer has taken.
   *
   * This was a bare index into the feed. The feed is a list that gets
   * replaced — a refresh, a story fetched for a deep link put in front, one
   * expiring — and the index stayed put while the stories under it moved: the
   * viewer jumped to someone else, or pointed past the end and showed the
   * empty "add a story" screen. Following the id keeps it on the story the
   * person is watching whatever happens to the list around it.
   *
   * `step` only moves when the viewer moves, so the turn between stories
   * does not play because the list shifted under one that stayed.
   */
  const [at, setAt] = useState<{ id: string | null; step: number }>({ id: null, step: 0 });
  const lastIndex = useRef(0);
  const found = at.id ? visibleStories.findIndex((item) => item.id === at.id) : -1;
  // A story that has left the list (deleted, expired) hands over to the one
  // now in its place.
  const index =
    found >= 0 ? found : Math.max(0, Math.min(lastIndex.current, visibleStories.length - 1));
  lastIndex.current = index;
  const [paused, setPaused] = useState(false);
  // Shared by every story, music and video alike; on until the viewer mutes it.
  const soundMuted = useStoryMusicMuted();
  const [reply, setReply] = useState('');
  /** The question sticker being answered, while its answer box is open. */
  const [answering, setAnswering] = useState<{ question: string; sticker: number } | null>(null);
  /** Your own story's answers sheet. */
  const [answersOpen, setAnswersOpen] = useState(false);
  // The close-friends badge's explanation, and (own story) the list editor.
  const [closeInfo, setCloseInfo] = useState<'badge' | 'list' | null>(null);
  // "You were mentioned…" (#655), and the file being fetched to reshare it.
  const [mentionOpen, setMentionOpen] = useState(false);
  const [reshareBusy, setReshareBusy] = useState(false);
  const [answer, setAnswer] = useState('');
  const [reactBurst, setReactBurst] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [replyMode, setReplyMode] = useState<ReplyMode>('comment');
  const [replyAnonymous, setReplyAnonymous] = useState(false);
  // The reply field has the focus or holds a draft: the reply options and
  // the full reaction bar show only then.
  const [composing, setComposing] = useState(false);
  // Holding the heart opens the full set of emoji.
  const [heartTrayOpen, setHeartTrayOpen] = useState(false);
  const [localComments, setLocalComments] = useState<Record<string, StoryComment[]>>({});
  const [hydrating, setHydrating] = useState(true);

  // Ensure feed + target story exist from the API (no mock fallback).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setHydrating(true);
      if (momentsOf) {
        // The grid that opened this has the list already; this only matters
        // when the route is opened cold.
        if (!getMomentsLoaded(momentsOf)) await refreshMoments(momentsOf);
      } else {
        await bootstrapStories().catch(() => {});
        if (id) await ensureStory(id).catch(() => {});
      }
      if (!cancelled) setHydrating(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [id, momentsOf]);

  /**
   * Position on the story the route asked for — once.
   *
   * `id` is fixed for the life of this screen, but `visibleStories` gets a
   * new identity on every store emit, and marking a story viewed is itself
   * an emit. Re-running meant advancing to the second story marked it seen,
   * which fired this, which found the original id back at index 0 and threw
   * the viewer there — so it was impossible to move past the first one.
   */
  const positionedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!id || visibleStories.length === 0) return;
    if (positionedFor.current === id) return;
    if (visibleStories.some((item) => item.id === id)) {
      positionedFor.current = id;
      setAt((prev) => ({ id, step: prev.step }));
    }
  }, [id, visibleStories]);

  const story = visibleStories[index];
  // Volume up turns the sound on, as on other apps (#535). Only on a story that
  // has a sound to turn on.
  const unmute = useCallback(() => setStoryMusicMuted(false), []);
  const storyHasSound = !!story && (story.kind === 'video' || !!story.music);
  useVolumeUp(soundMuted && storyHasSound, unmute);
  const commentsShownFor = useRef<string | null>(null);
  useEffect(() => {
    if (openComments !== '1' || !story || story.id !== id || commentsShownFor.current === id) return;
    commentsShownFor.current = id;
    setCommentsOpen(true);
  }, [openComments, story, id]);
  // Anchor on whatever is showing once the story it followed is gone, so the
  // next change to the list is followed from here.
  const storyIdNow = story?.id;
  useEffect(() => {
    if (at.id && storyIdNow && storyIdNow !== at.id && found < 0) {
      setAt((prev) => ({ id: storyIdNow, step: prev.step }));
    }
  }, [at.id, storyIdNow, found]);
  // Nothing left to watch: close instead of showing an empty screen.
  useEffect(() => {
    if (!hydrating && visibleStories.length === 0) router.back();
  }, [hydrating, visibleStories.length]);
  // Whether this story belongs to someone else than the last one shown: then
  // the picture turns like a cube and its words wait for the turn.
  const authorKey = story ? (story.authorId ?? story.user) : undefined;
  const [shown, setShown] = useState({ step: at.step, author: authorKey, turned: false });
  if (shown.step !== at.step) setShown({ step: at.step, author: authorKey, turned: shown.author !== authorKey });
  const turnedAuthor = shown.turned;
  const isOwnStory = !!story?.isOwn;
  const [replyTo, setReplyTo] = useState<{ id: number; author: string } | null>(null);
  const [viewersOpen, setViewersOpen] = useState(false);
  const [anonOpen, setAnonOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  /**
   * Delete this story, then get out of its way.
   *
   * The local removal happens first so the viewer never renders a story the
   * server has already dropped — the request is confirmed by the time the
   * next frame draws. Advancing rather than always closing keeps a run of
   * your own stories watchable while you prune them.
   */
  const removeStory = () => {
    if (!story || deleting) return;
    const doomed = story.id;
    const hasNext = index < visibleStories.length - 1;
    setDeleting(true);
    deleteStory(doomed)
      .then(() => {
        removeStoryLocal(doomed);
        if (momentsOf) void refreshMoments(momentsOf);
        if (hasNext) setPaused(false);
        else router.back();
      })
      .catch(() => {
        setToast(t('stories.delete_failed'));
        setPaused(false);
      })
      .finally(() => setDeleting(false));
  };

  /** Take this moment off my profile; the story stays up until it expires. */
  const unkeepMoment = () => {
    if (!story) return;
    const hasNext = index < visibleStories.length - 1;
    removeMyMoment(story.id)
      .then(() => {
        // Playing my moments, this one has just left the list. In the feed
        // the story itself is still up, so it stays on screen.
        if (!momentsOf) {
          setToast(t('moments.removed'));
          setPaused(false);
        } else if (hasNext) setPaused(false);
        else router.back();
      })
      .catch(() => {
        setToast(t('moments.remove_failed'));
        setPaused(false);
      });
  };
  // The sheet covers the story, so let the timer stop while it is open.
  useEffect(() => {
    if (viewersOpen) setPaused(true);
  }, [viewersOpen]);

  // Swiping from someone else's story onto your own leaves the mode on
  // 'private', and the tab that would change it back is no longer rendered
  // — the composer would keep pretending to send private replies to
  // yourself.
  useEffect(() => {
    if (isOwnStory && replyMode === 'private') setReplyMode('comment');
  }, [isOwnStory, replyMode]);
  const progress = useSharedValue(0);

  // Mark viewed on server + local when story changes (skip optimistic uploads).
  //
  // After the turn, not during it. Marking a story seen is a store emit, and
  // every screen reading the feed re-renders on it — this one included, with
  // two stories mounted while the cube turns. Doing that in the same frame as
  // the switch is most of the stutter between stories.
  const markId = story?.id;
  const markPending = !!story?.uploadStatus;
  useEffect(() => {
    if (!markId || markPending) return;
    const timer = setTimeout(() => {
      if (/^[0-9a-f-]{36}$/i.test(markId)) {
        viewStory(markId).catch(() => {});
      }
      markStoryViewedLocal(markId);
    }, STORY_TURN_MS + 60);
    return () => clearTimeout(timer);
  }, [markId, markPending]);

  /**
   * Comments from the server, replacing the fixture the sheet used to read.
   *
   * `story.comments` only ever existed on the bundled mock, so every real
   * story opened an empty sheet no matter how much had been written on it.
   * Optimistic local entries still sit on top until the fetch lands.
   */
  const [serverComments, setServerComments] = useState<StoryCommentDTO[]>([]);
  const commentsFor = story?.id;
  useEffect(() => {
    if (!commentsFor || !/^[0-9a-f-]{36}$/i.test(commentsFor)) {
      setServerComments([]);
      return;
    }
    let cancelled = false;
    listComments(commentsFor)
      .then((list) => {
        if (!cancelled) setServerComments(list ?? []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [commentsFor]);

  const comments = useMemo(() => {
    if (!story) return [] as StoryComment[];

    const toUI = (c: StoryCommentDTO): StoryComment => ({
      id: String(c.id),
      author: c.is_anonymous ? t('stories.anonymous_author') : c.author_name || c.author_username,
      avatarUri: c.author_avatar,
      text: c.body,
      postedAt: relativeCommentTime(c.created_at),
      isAnonymous: c.is_anonymous,
      // Comes from the server, which knows the author of an anonymous
      // comment without telling anyone who it is.
      isMine: c.is_mine,
      reactions: c.reactions ?? [],
      myReactions: c.my_reactions ?? [],
    });

    // The server sends one flat list with parent_id; the sheet renders a
    // tree. Nesting here rather than server-side keeps the wire format
    // simple and means an unmatched parent — a reply whose top comment was
    // deleted — degrades to a top-level row instead of disappearing.
    const tops = new Map<string, StoryComment>();
    for (const c of serverComments) {
      if (c.parent_id == null) tops.set(String(c.id), { ...toUI(c), replies: [] });
    }
    for (const c of serverComments) {
      if (c.parent_id == null) continue;
      const parent = tops.get(String(c.parent_id));
      if (parent) parent.replies = [...(parent.replies ?? []), toUI(c)];
      else tops.set(String(c.id), toUI(c));
    }

    const extra = localComments[story.id] ?? [];
    return [...extra, ...Array.from(tops.values())];
  }, [story, serverComments, localComments]);

  /**
   * Remove a comment.
   *
   * The rule already existed on the server — author of the comment or author
   * of the story — and no client ever called it, so nothing written under a
   * story could be taken back by either of the two people entitled to.
   *
   * The row goes immediately and comes back if the request fails: a delete
   * that appears to work and silently didn't is worse than one that visibly
   * failed.
   */
  const toggleStoryCommentReaction = (commentId: number, emoji: string) => {
    let nextForApi: string[] | undefined;
    setServerComments((prev) => prev.map((comment) => {
      if (comment.id !== commentId) return comment;
      const current = comment.my_reactions ?? [];
      const next = current.includes(emoji)
        ? current.filter((item) => item !== emoji)
        : current.length >= MAX_REACTIONS_PER_ITEM ? current : [...current, emoji];
      if (next.length === current.length && next.every((item, i) => item === current[i])) return comment;
      nextForApi = next;
      return { ...comment, my_reactions: next };
    }));
    if (nextForApi) void setStoryCommentReactions(commentId, nextForApi);
  };

  const removeComment = (commentId: number) => {
    const snapshot = serverComments;
    setServerComments((prev) => prev.filter((c) => c.id !== commentId && c.parent_id !== commentId));
    deleteComment(commentId).catch(() => {
      setServerComments(snapshot);
      appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
    });
  };

  // Warm the neighbours so a swipe lands on a picture, not a spinner: the one
  // behind and the next two ahead, videos included — a video has no cover
  // until its file is local, so it is the one that shows up late.
  // Image.prefetch cannot do this: it fetches without credentials, so it
  // primed a 401 for every story either side of this one.
  //
  // Keyed on the ids rather than the list, which is rebuilt on every store
  // emit and would re-run this for nothing.
  const neighbourMedia = [index - 1, index + 1, index + 2]
    .map((i) => visibleStories[i])
    .filter((item): item is Story => !!item && item.kind !== 'text' && item.kind !== 'audio')
    .map((item) => mediaIdFromURL(item.coverUri))
    .filter((mediaId): mediaId is string => !!mediaId)
    .join(',');
  useEffect(() => {
    if (!neighbourMedia) return;
    for (const mediaId of neighbourMedia.split(',')) void ensureLocal(mediaId);
  }, [neighbourMedia]);

  // The mini chat opened from a message banner covers the story (#656):
  // hold it while it is up, carry on when it closes.
  const miniChatOpen = useMiniChatOpen();
  const pausedForMini = useRef(false);
  useEffect(() => {
    if (miniChatOpen) {
      pausedForMini.current = true;
      setPaused(true);
    } else if (pausedForMini.current) {
      pausedForMini.current = false;
      setPaused(false);
    }
  }, [miniChatOpen]);

  // Pause auto-advance while comments sheet is open.
  useEffect(() => {
    if (commentsOpen) setPaused(true);
    else setPaused(false);
  }, [commentsOpen]);

  /**
   * Everything that used to sit in the header as its own button: who the
   * story is for, when it goes, the anonymous inbox and deleting it. Out of
   * the way of the picture, still one tap from it.
   */
  const openStoryMenu = () => {
    if (!story) return;
    setPaused(true);
    const resume = () => setPaused(false);
    const about = [
      t(`stories.visibility_${story.visibility ?? 'contacts'}`),
      t('stories.expires', { time: story.expiresIn }),
    ].join(' · ');
    const actions: { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }[] = [];
    if (isOwnStory && story.isAnonymous) {
      actions.push({ text: t('anon.inbox_title'), onPress: () => setAnonOpen(true) });
    }
    if (isOwnStory && story.momentVisibility) {
      // On a moment, taking it off the profile is the gentler choice and
      // comes first.
      actions.push({ text: t('moments.remove'), onPress: unkeepMoment });
    }
    if (isOwnStory && !story.isAnonymous) {
      // Comments are the author's to close or hide, any time after publishing.
      const open = story.allowComments !== false;
      actions.push({
        text: open ? t('stories.comments_blocked_action') : t('stories.comments_allow_action'),
        onPress: () => {
          void updateStoryComments(story.id, { allowComments: !open });
          resume();
        },
      });
      if (open) {
        const priv = story.commentsPrivate === true;
        actions.push({
          text: priv ? t('stories.comments_make_public') : t('stories.comments_make_private'),
          onPress: () => {
            void updateStoryComments(story.id, { commentsPrivate: !priv });
            resume();
          },
        });
      }
    }
    if (isOwnStory) {
      actions.push({
        text: t('stories.delete'),
        style: 'destructive',
        onPress: () =>
          appAlert(t('stories.delete_title'), t('stories.delete_body'), [
            { text: t('common.cancel'), style: 'cancel', onPress: resume },
            { text: t('stories.delete'), style: 'destructive', onPress: removeStory },
          ]),
      });
    }
    actions.push({ text: t('common.cancel'), style: 'cancel', onPress: resume });
    appAlert(story.isAnonymous ? t('stories.anonymous_author') : story.user, about, actions);
  };

  // Moving names the story to go to, not "one more than now": the end of a
  // story could fire twice before the screen caught up, and each "+1" took
  // the viewer one further, past the end of the list.
  const closing = useRef(false);
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    router.back();
  }, []);
  const goPrev = useCallback(() => {
    setReply('');
    setCommentsOpen(false);
    const prev = visibleStories[index - 1];
    if (prev) setAt((cur) => (cur.id === prev.id ? cur : { id: prev.id, step: cur.step - 1 }));
    else close();
  }, [index, visibleStories, close]);

  const goNext = useCallback(() => {
    setReply('');
    setCommentsOpen(false);
    const next = visibleStories[index + 1];
    if (next) setAt((cur) => (cur.id === next.id ? cur : { id: next.id, step: cur.step + 1 }));
    else close();
  }, [index, visibleStories, close]);

  // Read out the three fields the countdown depends on.
  //
  // Depending on `story` itself restarted the timer on every store emit —
  // the object is rebuilt each time — so the bar kept jumping back to zero
  // and a story never finished on its own. Naming the fields keeps the
  // dependency list both honest and stable.
  const storyId = story?.id;
  const storyDuration = story?.durationSec;

  // The story the bar was last started for. A new story starts from zero; the
  // same story coming back from a pause carries on from where it stopped,
  // instead of making the viewer sit through it again.
  const timedFor = useRef<string | undefined>(undefined);
  // The end of a story only moves on from that story. A countdown finishing
  // as the viewer is already on the next one must not skip that one too.
  const goNextRef = useRef(goNext);
  goNextRef.current = goNext;
  const storyIdRef = useRef(storyId);
  storyIdRef.current = storyId;
  const finishStory = useCallback((finishedId: string) => {
    if (finishedId === storyIdRef.current) goNextRef.current();
  }, []);
  useEffect(() => {
    if (!storyId || paused) {
      cancelAnimation(progress);
      return;
    }
    const durationMs = Math.max(4, storyDuration ?? 0) * 1000;
    // A new story runs its whole length. Reading the bar back from here is
    // a read across threads: right after the last story ended it could
    // still say "full", and the new one was over before it was drawn — the
    // whole set then flashed past in a second.
    const fresh = timedFor.current !== storyId;
    timedFor.current = storyId;
    if (fresh) progress.value = 0;
    const left = fresh ? 1 : Math.min(1, Math.max(0.05, 1 - progress.value));
    const id = storyId;
    progress.value = withTiming(
      1,
      { duration: durationMs * left, easing: Easing.linear },
      (finished) => {
        if (finished) runOnJS(finishStory)(id);
      },
    );
    return () => cancelAnimation(progress);
  }, [storyId, storyDuration, paused, progress, finishStory]);

  const longPress = Gesture.LongPress()
    .minDuration(160)
    .onStart(() => {
      runOnJS(setPaused)(true);
    })
    .onEnd(() => {
      runOnJS(setPaused)(false);
    })
    .onFinalize(() => {
      runOnJS(setPaused)(false);
    });

  /**
   * Swipe sideways to move between stories.
   *
   * The only way through a set was tapping the left or right half, which is
   * discoverable but blunt: every move is the same canned turn regardless of
   * intent. A drag says which way and how much you meant it.
   *
   * Composed with the long press rather than replacing it — holding still
   * pauses, and a hold that turns into a drag becomes a swipe.
   */
  const swipe = Gesture.Pan()
    .activeOffsetX([-18, 18])
    // Vertical slack, or a thumb dragging down the reply sheet takes a story
    // with it. The comment sheet and the reply box both live below.
    .failOffsetY([-24, 24])
    .onEnd((e) => {
      const far = Math.abs(e.translationX) > 60;
      const fast = Math.abs(e.velocityX) > 500;
      if (!far && !fast) return;
      runOnJS(e.translationX < 0 ? goNext : goPrev)();
    });

  const storyGestures = Gesture.Race(swipe, longPress);

  /**
   * A chip is a toggle, not a send button: with several reactions allowed,
   * tapping one that is already lit has to mean "take it back", and the whole
   * set goes to the server in one call.
   */
  const onToggleReaction = (emoji: string) => {
    if (!story) return;
    const mine = story.myReactions ?? [];
    const adding = !mine.includes(emoji);
    // At the limit a new emoji takes the place of the oldest, so one tap on
    // the heart always lands instead of being turned away with a toast.
    const kept = adding && mine.length >= MAX_REACTIONS_PER_ITEM ? mine.slice(mine.length - MAX_REACTIONS_PER_ITEM + 1) : mine;
    if (adding) {
      setReactBurst(emoji);
      setTimeout(() => setReactBurst(null), 700);
    }
    setToast(adding ? t('stories.react_sent') : t('stories.react_removed'));
    setTimeout(() => setToast(null), 1400);
    void setStoryReactions(story.id, toggleReaction(kept, emoji));
  };

  /** Write to the story's author in private: their chat, or the blind channel on an anonymous story. */
  const sendPrivately = async (text: string) => {
    if (!story) return;
    if (story.isAnonymous && /^[0-9a-f-]{36}$/i.test(story.id)) {
      try {
        await writeAnon(story.id, text);
        setToast(t('anon.sent'));
      } catch {
        appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
      }
    } else {
      try {
        if (!story.authorId) throw new Error('no_author');
        const { chat_id, chat } = await createChat(story.authorId);
        upsertChat(chat);
        await ensureKeysPublished();
        // Sealed with the story it answers, so the chat shows the reply
        // under that story and can open it again (#522).
        const kind = story.kind === 'image' || story.kind === 'video' || story.kind === 'text' ? story.kind : 'other';
        const media = story.coverUri ? mediaIdFromURL(story.coverUri) : null;
        const body = encodeTextBody(text, null, { id: story.id, kind, ...(media ? { media } : {}) });
        const payload = await encryptForPeerOrFail(story.authorId, body, {
          peerUsername: story.username.replace(/^@/, ''),
        });
        await apiSendMessage(chat_id, payload, 'text');
        setToast(t('stories.private_reply_sent'));
      } catch {
        appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
      }
    }
  };

  const closeAnswer = () => {
    Keyboard.dismiss();
    setAnswering(null);
    setAnswer('');
    setPaused(false);
  };

  /**
   * An answer is kept with the story, where its author reads them all
   * together and can share one. It used to go out as a private message:
   * one chat per answer, and nothing at all to someone without keys.
   */
  const sendAnswer = async () => {
    const text = answer.trim();
    const target = answering;
    if (!text || !target || !story) return;
    closeAnswer();
    try {
      await answerStoryQuestion(story.id, target.sticker, text);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setToast(t('stories.answer_sent'));
    } catch {
      setToast(t('stories.answer_failed'));
    }
    setTimeout(() => setToast(null), 1400);
  };

  /**
   * Add a story you were mentioned in to your own (#655): its picture or video
   * is fetched to this device and the editor opens on it, the caption ready to
   * change. The server checks again on publish.
   */
  const startReshare = async () => {
    if (!story || reshareBusy) return;
    const mediaId = reshareMediaId(story);
    const fail = () => {
      setToast(t('stories.reshare_failed'));
      setTimeout(() => setToast(null), 1800);
    };
    if (!mediaId) {
      fail();
      return;
    }
    setPaused(true);
    setReshareBusy(true);
    const local = await ensureLocal(mediaId, { mime: story.kind === 'video' ? 'video/mp4' : 'image/jpeg' });
    setReshareBusy(false);
    if (!local) {
      setPaused(false);
      fail();
      return;
    }
    setMentionOpen(false);
    router.push(reshareRoute(story, local) as Href);
  };

  /** Put an answer on a new story: the composer opens with it as a sticker. */
  const shareAnswer = (a: StoryAnswer) => {
    setAnswersOpen(false);
    router.push({ pathname: '/camera', params: { answerQ: a.question, answerA: a.body } });
  };

  const sendReply = async () => {
    const text = reply.trim();
    if (!text || !story) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Keyboard.dismiss();

    if (replyMode === 'private') {
      setReply('');
      await sendPrivately(text);
      setTimeout(() => setToast(null), 1400);
      return;
    }

    if (story.allowComments === false) {
      setToast(t('stories.comments_off'));
      setTimeout(() => setToast(null), 1400);
      return;
    }

    postComment(text, replyAnonymous);
    setReply('');
    if (!commentsOpen) setCommentsOpen(true);
  };

  /**
   * Post a comment. The only place that does.
   *
   * There used to be two copies of this — one behind the composer, one
   * behind the sheet's own input — and only the first was ever wired to the
   * server. Comments typed where people actually type them went into local
   * state and nowhere else, so they vanished on reload.
   */
  const postComment = (raw: string, anonymous: boolean, parentId?: number) => {
    const text = raw.trim();
    if (!text || !story) return;

    const anon = anonymous && story.allowAnonymousReplies !== false;
    const optimistic: StoryComment = {
      id: `local-${Date.now()}`,
      author: anon ? t('stories.anonymous_author') : 'You',
      avatarUri: anon
        ? 'https://api.dicebear.com/9.x/shapes/png?seed=anon-me&backgroundColor=374151&size=200'
        : 'https://api.dicebear.com/9.x/avataaars/png?seed=you&backgroundColor=EEF2FF&size=200',
      text,
      postedAt: t('channel.just_now'),
      isAnonymous: anon,
    };
    const storyId = story.id;
    // A reply shows up nested straight away; only top-level comments go into
    // the optimistic list, or a reply would briefly appear as its own thread
    // and then jump under its parent when the fetch lands.
    if (parentId == null) {
      setLocalComments((prev) => ({
        ...prev,
        [storyId]: [optimistic, ...(prev[storyId] ?? [])],
      }));
    } else {
      setServerComments((prev) => [
        ...prev,
        {
          id: -Date.now(),
          story_id: storyId,
          parent_id: parentId,
          body: text,
          author_id: '',
          author_name: 'You',
          author_username: '',
          author_avatar: '',
          is_anonymous: anon,
          is_mine: true,
          created_at: new Date().toISOString(),
        },
      ]);
    }
    setToast(t('stories.comment_sent'));
    setTimeout(() => setToast(null), 1400);

    if (!/^[0-9a-f-]{36}$/i.test(storyId)) return;

    const dropOptimistic = () => {
      if (parentId == null) {
        setLocalComments((prev) => ({
          ...prev,
          [storyId]: (prev[storyId] ?? []).filter((c) => c.id !== optimistic.id),
        }));
      } else {
        // Negative ids are the placeholders minted above; the server never
        // issues one, so this cannot remove a real row.
        setServerComments((prev) => prev.filter((c) => c.id > 0));
      }
    };

    addComment(storyId, text, { anonymous: anon, parentId })
      .then((saved) => {
        // Swap the placeholder for the stored row, so the id is real and a
        // later delete has something to act on.
        dropOptimistic();
        setServerComments((prev) => [...prev, saved]);
      })
      .catch(() => {
        dropOptimistic();
        setToast(t('stories.comment_failed'));
        setTimeout(() => setToast(null), 1600);
      });
  };

  if (!story) {
    return (
      <ScreenSafeArea style={styles.fallback}>
        <StatusBar style="light" />
        <Pressable onPress={() => router.back()} style={styles.closeFallback}>
          <Ionicons name="close" size={26} color="#FFFFFF" />
        </Pressable>
        <Text style={{ color: 'rgba(255,255,255,0.7)', textAlign: 'center', marginTop: 24 }}>
          {hydrating ? '…' : t('stories.add_title')}
        </Text>
      </ScreenSafeArea>
    );
  }

  const isTextStory =
    (story.kind === 'text' && !story.coverUri) ||
    story.kind === 'poll' ||
    story.kind === 'question' ||
    !story.coverUri;
  const isAudio = story.kind === 'audio';
  const interactive = story.composition ?? parseStoryCaption(story.kind, story.caption);
  const safeAreaCanvasOffset = insets.top + Spacing.sm;
  const captionTranslation = storyPositionTranslation(
    interactive.textPosition ?? { x: 0.5, y: 0.5 },
    STORY_WIDTH,
    STORY_HEIGHT,
  );
  // Every @handle in the caption. On a story anyone can be named; the server
  // decides who is told, so there is no list of known people to check.
  const captionMentions = Array.from(
    (story.caption ?? '').matchAll(/(?:^|[^\p{L}\p{N}_.@])@([\p{L}\p{N}_.]{1,32})/gu),
    (m) => m[1].replace(/\.+$/, ''),
  );
  const displayName = story.isAnonymous ? t('stories.anonymous_author') : story.user;
  const commentsEnabled = story.allowComments !== false;
  const totalComments = comments.length + comments.reduce((n, c) => n + (c.replies?.length ?? 0), 0);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />

      <SlideSwap index={at.step} group={story.authorId ?? story.user}>
        {isTextStory || isAudio ? (
          <View style={[styles.textBackdrop, { backgroundColor: isAudio ? '#12141A' : story.accent }]}>
            <View style={styles.textOrbA} />
            <View style={styles.textOrbB} />
            <View style={styles.textGrain} />
          </View>
        ) : (
          <>
            {/* A video brings its own still and its own failures. Drawing its file
                as a picture fetched all of it a second time, and no iPhone can
                draw a video that way. */}
            {story.kind === 'video' ? (
              // A song on the story is its sound, as the author heard it in the editor.
              <StoryVideo
                url={story.coverUri}
                active
                paused={paused}
                muted={soundMuted || !!story.music}
                onExpired={momentsOf ? undefined : () => removeStoryLocal(story.id)}
              />
            ) : (
              // Through the cache, not straight to <Image>. The media endpoint
              // is authenticated and expo-image cannot attach the header, so
              // every story cover came back 401 and rendered as nothing.
              <CachedImage
                url={story.coverUri}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                // No fade: the cube turn is the transition. A fade on top of
                // it made a preloaded picture look like it arrived late.
                transition={0}
                // Gone from the server: drop it and move on to the next one
                // rather than play a "No longer available" card for its length.
                onExpired={momentsOf ? undefined : () => removeStoryLocal(story.id)}
              />
            )}
            <StoryVignette />
            {story.kind === 'text' ? <View style={styles.textStoryImageContrast} /> : null}
          </>
        )}

      </SlideSwap>

      {/*
        The chrome stays put.
        
        All of this used to be inside the transition, so the progress bar, the
        avatar and the reply row turned away with the photo. Only the picture
        is changing; the frame around it is not.
      */}
      <ScreenSafeArea style={[styles.safe, StyleSheet.absoluteFill]} edges={['top']} extraTop={Spacing.sm}>
          <View style={styles.progressRow}>
            {visibleStories.map((item, i) => (
              <View key={item.id} style={styles.progressTrack}>
                {i < index ? (
                  <View style={[styles.progressFill, { width: '100%' }]} />
                ) : i === index ? (
                  <ProgressFill progress={progress} />
                ) : (
                  <View style={[styles.progressFill, { width: 0 }]} />
                )}
              </View>
            ))}
          </View>

          <View style={styles.header}>
            <View
              style={[
                styles.avatarRing,
                {
                  borderColor:
                    story.closeColor ?? (story.isViewed ? 'rgba(255,255,255,0.45)' : story.accent),
                },
              ]}
            >
              <Avatar
                uri={story.avatarUri}
                id={story.authorId}
                username={story.username}
                size={27}
                style={styles.avatar}
              />
            </View>

            {/* One line, like the reference: who and when. The audience
                and the expiry are still there, a tap away in the menu, so
                they no longer take a second line over the picture. */}
            <View style={styles.identityCol}>
              <View style={styles.identity}>
                <Text style={styles.name} numberOfLines={1}>
                  {displayName}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {story.postedAt}
                </Text>
                {/* A close-friends story says so, in the list's colour, with
                    the name and emoji its author gave the list. */}
                {story.closeColor ? (
                  <Pressable
                    onPress={() => {
                      setPaused(true);
                      setCloseInfo('badge');
                    }}
                    hitSlop={8}
                    accessibilityRole="button"
                    style={[styles.closeChip, { borderColor: story.closeColor }]}
                  >
                    {story.closeEmoji ? (
                      <Text style={styles.closeEmoji}>{story.closeEmoji}</Text>
                    ) : (
                      <Ionicons name="star" size={10} color={story.closeColor} />
                    )}
                    <Text style={styles.closeLabel} numberOfLines={1}>
                      {story.closeName || t('stories.privacy_close')}
                    </Text>
                  </Pressable>
                ) : null}
                {/* A reshare of a mention (#655): where it came from, cut short
                    when the line is full. The sheet has the rest. */}
                {story.resharedFrom ? (
                  <Pressable
                    onPress={() => {
                      setPaused(true);
                      setCloseInfo('badge');
                    }}
                    hitSlop={8}
                    accessibilityRole="button"
                    style={styles.reshareLine}
                  >
                    <Ionicons name="repeat" size={12} color="rgba(255,255,255,0.85)" />
                    <Text style={styles.reshareLineText} numberOfLines={1}>
                      {isOwnStory || !story.resharedFrom.name
                        ? t('stories.reshare_mark')
                        : t('stories.reshare_of', { name: story.resharedFrom.name })}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              {/* The story names you (#655): who, where, and whether you may
                  add it to your own status, a tap away. */}
              {story.mentionsMe && !isOwnStory ? (
                <Pressable
                  onPress={() => {
                    setPaused(true);
                    setMentionOpen(true);
                  }}
                  hitSlop={6}
                  accessibilityRole="button"
                  style={styles.mentionLine}
                >
                  <Ionicons name="at" size={12} color="rgba(255,255,255,0.85)" />
                  <Text style={styles.mentionLineText} numberOfLines={1}>
                    {t('stories.mentioned_in')}
                  </Text>
                  <Ionicons name="chevron-forward" size={12} color="rgba(255,255,255,0.7)" />
                </Pressable>
              ) : null}
              {/* The song, on the line under the name: read with who posted it,
                  over nothing in the picture, clear of the tap zones. Tapping it
                  mutes. Keyed by story so each starts its own track. */}
              {interactive.forwarded ? (
                <View style={styles.forwardedSign}>
                  <Ionicons name="arrow-redo-outline" size={12} color="rgba(255,255,255,0.85)" />
                  <Text style={styles.forwardedSignText}>{t('chat.forwarded')}</Text>
                </View>
              ) : null}
              {story.music ? (
                <StoryMusicPlayer
                  key={`music-${story.id}`}
                  music={story.music}
                  durationSec={story.durationSec}
                  active
                  paused={paused}
                />
              ) : null}
            </View>

            {paused && !commentsOpen ? (
              <Animated.View entering={FadeIn.duration(120)} style={styles.pausePill}>
                <Ionicons name="pause" size={12} color="#FFF" />
                <Text style={styles.pauseText}>{t('stories.hold_to_pause')}</Text>
              </Animated.View>
            ) : null}

            {/* A video's own sound. A story with a song mutes from the song's line instead. */}
            {story.kind === 'video' && !story.music ? (
              <Pressable
                onPress={toggleStoryMusicMuted}
                hitSlop={12}
                style={styles.iconButton}
                accessibilityRole="button"
                accessibilityLabel={t(soundMuted ? 'stories.sound_unmute' : 'stories.sound_mute')}
              >
                <Ionicons name={soundMuted ? 'volume-mute' : 'volume-high'} size={22} color="#FFFFFF" />
              </Pressable>
            ) : null}

            <Pressable
              onPress={openStoryMenu}
              hitSlop={12}
              style={styles.iconButton}
              accessibilityLabel={t('stories.more')}
            >
              <Ionicons name="ellipsis-horizontal" size={22} color="#FFFFFF" />
            </Pressable>

            <Pressable
              onPress={() => router.back()}
              hitSlop={12}
              style={styles.iconButton}
              accessibilityLabel={t('stories.close')}
            >
              <Ionicons name="close" size={26} color="#FFFFFF" />
            </Pressable>
          </View>

          {story.collab ? <CollabStrip story={story} /> : null}

          <GestureDetector gesture={storyGestures}>
            <View style={styles.tapLayer}>
              <Pressable onPress={goPrev} style={styles.tapZone} accessibilityLabel={t('stories.previous')} />
              <Pressable onPress={goNext} style={styles.tapZone} accessibilityLabel={t('stories.next')} />
            </View>
          </GestureDetector>

          {/* box-none so only the poll card takes touches; everything else
              passes through to the tap zones underneath. */}
          {/* Keyed by story so the words and stickers arrive with their own
              picture instead of landing on the last one while it turns away. */}
          <Animated.View
            key={story.id}
            entering={FadeIn.duration(SLIDE_FADE_MS).delay(turnedAuthor ? STORY_TURN_MS / 2 : 0)}
            // Text positions are normalized against the full window, like in
            // the composer. Counter ScreenSafeArea's top padding so both
            // screens share the same origin.
            style={[styles.storyBody, { top: -safeAreaCanvasOffset }]}
            pointerEvents="box-none"
          >
            {interactive.drawing ? <StoryDrawing strokes={interactive.drawing} /> : null}

            {isAudio ? (
              <View style={styles.audioCard} pointerEvents="none">
                <View style={styles.audioOrb}>
                  <Ionicons name="mic" size={34} color="#FFF" />
                </View>
                <Text style={styles.audioLabel}>{t('stories.play_audio')}</Text>
                <Text style={styles.audioDuration}>{story.audioSec ?? story.durationSec}s</Text>
              </View>
            ) : null}

            {story.caption && story.kind !== 'poll' && story.kind !== 'question' ? (
              // A caption that mentions someone takes touches, so the name
              // can be tapped; any other lets taps through to the zones.
              <View
                pointerEvents={captionMentions.length ? 'auto' : 'none'}
                style={[storyTextBoxStyle(interactive.textColor, interactive.textBg), {
                  transform: [
                    { translateX: captionTranslation.x },
                    { translateY: captionTranslation.y },
                    { rotate: `${interactive.textRotation ?? 0}deg` },
                    { scale: interactive.textScale ?? 1 },
                  ],
                }]}
              >
                <MentionText
                  text={story.caption}
                  usernames={captionMentions}
                  mentionColor={storyTextInk(interactive.textColor, interactive.textBg)}
                  // The caption is already bold and white: underline the
                  // names so they read as something to tap.
                  mentionStyle={styles.captionMention}
                  onMentionPress={(u) => {
                    setPaused(true);
                    void openMentionedUser(u);
                  }}
                  // The composer's own style: a text story keeps its big
                  // words even with a picture behind them.
                  style={storyTextStyle(
                    story.kind === 'text' ? 'large' : 'overlay',
                    interactive.textColor,
                    interactive.textBg,
                    interactive.textFont,
                  )}
                />
              </View>
            ) : null}
          </Animated.View>

          {/* Every sticker on its own layer, centred where the author put it:
              the same screen fractions the composer stored. Only a poll takes
              touches; the rest let taps through to the tap zones. */}
          <Animated.View
            key={`stickers-${story.id}`}
            entering={FadeIn.duration(SLIDE_FADE_MS).delay(turnedAuthor ? STORY_TURN_MS / 2 : 0)}
            style={[StyleSheet.absoluteFill, { top: -safeAreaCanvasOffset }]}
            pointerEvents="box-none"
          >
            {interactive.stickers.map((sticker, index) => (
              <View
                key={`sticker-${index}`}
                style={styles.stickerLayer}
                pointerEvents="box-none"
              >
                <View
                  pointerEvents="box-none"
                  style={[
                    sticker.type === 'mention' ? null : styles.pollSlot,
                    {
                      transform: [
                        { translateX: ((sticker.position?.x ?? 0.5) - 0.5) * STORY_WIDTH },
                        { translateY: ((sticker.position?.y ?? 0.42) - 0.5) * STORY_HEIGHT },
                        { rotate: `${sticker.rotation ?? 0}deg` },
                        { scale: sticker.scale ?? 1 },
                      ],
                    },
                  ]}
                >
                  {sticker.type === 'poll' ? (
                    <PollCard
                      question={sticker.question || story.caption}
                      options={
                        sticker.options?.length ? sticker.options : [t('stories.poll_yes'), t('stories.poll_no')]
                      }
                      poll={(story.polls ?? (story.poll ? [story.poll] : [])).find((p) => p.sticker === index)}
                      accent={story.accent}
                      isOwn={!!story.isOwn}
                      onVote={(option) => voteStoryPollLocal(story.id, option, index)}
                    />
                  ) : sticker.type === 'question' ? (
                    <View style={styles.pollPreview}>
                      <Text style={styles.pollEyebrow}>{t('stories.question_mode')}</Text>
                      <Text style={styles.pollQuestion}>{sticker.question}</Text>
                      <Pressable
                        onPress={() => {
                          setPaused(true);
                          // On your own story the answers are yours to read.
                          if (story.isOwn) setAnswersOpen(true);
                          else setAnswering({ question: sticker.question || story.caption || '', sticker: index });
                        }}
                        accessibilityRole="button"
                        style={[styles.pollOpt, { backgroundColor: '#EEF2FF' }]}
                      >
                        <Text style={[styles.pollOptText, { color: story.accent }]}>
                          {story.isOwn ? t('stories.answers_see') : t('stories.answer_placeholder')}
                        </Text>
                      </Pressable>
                    </View>
                  ) : sticker.type === 'answer' ? (
                    <AnswerCard question={sticker.question ?? ''} answer={sticker.answer ?? ''} />
                  ) : sticker.type === 'play' ? (
                    <StoryPlayCard
                      tableId={sticker.tableId ?? ''}
                      game={sticker.game ?? ''}
                      onOpen={() => {
                        setPaused(true);
                        router.push(`/play/${sticker.tableId}`);
                      }}
                    />
                  ) : sticker.type === 'rank' && sticker.rank ? (
                    <StoryRankCard
                      rank={sticker.rank}
                      color={story.accent}
                      authorId={story.authorId}
                      isOwn={!!story.isOwn}
                      onLeave={() => setPaused(true)}
                    />
                  ) : (
                    <Pressable
                      onPress={() => {
                        if (!sticker.username) return;
                        setPaused(true);
                        void openMentionedUser(sticker.username);
                      }}
                      accessibilityRole="button"
                      style={[styles.mentionTag, { backgroundColor: colors.surface }]}
                    >
                      <Text style={[styles.mentionTagText, { color: colors.text }]}>@{sticker.username}</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            ))}
          </Animated.View>

          {reactBurst ? (
            <Animated.View
              entering={FadeInDown.springify()}
              exiting={FadeOut.duration(200)}
              style={styles.burst}
              pointerEvents="none"
            >
              <Text style={styles.burstEmoji}>{reactBurst}</Text>
            </Animated.View>
          ) : null}

          {toast ? (
            <Animated.View entering={FadeIn.duration(150)} style={styles.toast}>
              <Text style={styles.toastText}>{toast}</Text>
            </Animated.View>
          ) : null}
      </ScreenSafeArea>


      <AnonInbox
        visible={anonOpen}
        onClose={() => {
          setAnonOpen(false);
          setPaused(false);
        }}
      />

      {story.closeColor || story.resharedFrom ? (
        <CloseBadgeSheet
          visible={closeInfo === 'badge'}
          story={story}
          onEditList={() => setCloseInfo('list')}
          onOpenOriginal={(id) => {
            setCloseInfo(null);
            router.push(`/story/${encodeURIComponent(id)}`);
          }}
          onClose={() => {
            setCloseInfo(null);
            setPaused(false);
          }}
        />
      ) : null}
      {story.isOwn ? (
        <CloseFriendsSheet
          visible={closeInfo === 'list'}
          onClose={() => {
            setCloseInfo(null);
            setPaused(false);
          }}
        />
      ) : null}

      {story.mentionsMe && !isOwnStory ? (
        <MentionSheet
          visible={mentionOpen}
          story={story}
          busy={reshareBusy}
          onReshare={() => void startReshare()}
          onClose={() => {
            setMentionOpen(false);
            setPaused(false);
          }}
        />
      ) : null}

      {story.isOwn ? (
        <AnswersSheet
          visible={answersOpen}
          storyId={story.id}
          onShare={shareAnswer}
          onClose={() => {
            setAnswersOpen(false);
            setPaused(false);
          }}
        />
      ) : null}
      <ViewersSheet
        visible={viewersOpen}
        storyId={story.id}
        totalViewers={story.viewers}
        pollOptions={Object.fromEntries(
          interactive.stickers.flatMap((st, i) => (st.type === 'poll' ? [[i, st.options ?? []]] : [])),
        )}
        onClose={() => {
          setViewersOpen(false);
          setPaused(false);
        }}
      />

      {/* While writing, the story steps back so the reply row reads on its own
          instead of over a sticker. A tap on it closes the keyboard. */}
      {composing ? (
        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(150)} style={styles.composeScrim}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => Keyboard.dismiss()} accessibilityRole="button" />
        </Animated.View>
      ) : null}

      {/* Rides on top of the keyboard: absolute at the bottom, the reply box
          was left underneath it on Android. */}
      <KeyboardStickyView
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}
        offset={{ closed: 0, opened: Math.max(insets.bottom, Spacing.md) - Spacing.sm }}
      >
        {isOwnStory ? (
          // Your own story: what it is doing, in one row. Viewers opens the
          // list of who saw it (and what they voted, on a poll).
          <View style={styles.ownRow}>
            <Pressable onPress={() => setViewersOpen(true)} hitSlop={8} style={styles.ownStat}>
              <Ionicons name="eye-outline" size={18} color="#FFF" />
              <Text style={styles.ownStatText}>{t('stories.views', { count: story.viewers })}</Text>
            </Pressable>
            {commentsEnabled ? (
              <Pressable onPress={() => setCommentsOpen(true)} hitSlop={8} style={styles.ownStat}>
                <Ionicons name="chatbubble-outline" size={18} color="#FFF" />
                <Text style={styles.ownStatText}>
                  {t('stories.comments_count', { count: totalComments || story.replies })}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <>
            {/* The extras only while you are writing: how the reply goes,
                whether it is anonymous, and the full set of reactions. At
                rest the bottom of the story is one row, like the reference. */}
            {composing ? (
              <Animated.View entering={FadeIn.duration(140)} style={styles.composeExtras}>
                <ReactionBar
                  counts={story.reactions ?? []}
                  mine={story.myReactions ?? []}
                  onToggle={onToggleReaction}
                  onSheetOpenChange={setPaused}
                />
                <View style={styles.composeOptions}>
                  <ModeChip
                    active={replyMode === 'comment'}
                    label={t('stories.comment_public')}
                    disabled={!commentsEnabled}
                    onPress={() => setReplyMode('comment')}
                  />
                  <ModeChip
                    active={replyMode === 'private'}
                    label={t('stories.reply_private')}
                    onPress={() => setReplyMode('private')}
                  />
                  {replyMode === 'comment' && commentsEnabled && story.allowAnonymousReplies !== false ? (
                    <Pressable
                      onPress={() => setReplyAnonymous((v) => !v)}
                      style={styles.anonToggle}
                      hitSlop={6}
                    >
                      <Ionicons
                        name={replyAnonymous ? 'checkbox' : 'square-outline'}
                        size={16}
                        color="rgba(255,255,255,0.85)"
                      />
                      <Text style={styles.anonToggleText}>{t('stories.reply_as_anonymous')}</Text>
                    </Pressable>
                  ) : null}
                </View>
              </Animated.View>
            ) : null}

            {/* Only to someone the story names, while its author allows it (#655). */}
            {story.canReshare && !composing ? (
              <Pressable
                onPress={() => void startReshare()}
                disabled={reshareBusy}
                style={({ pressed }) => [styles.resharePill, pressed && { opacity: 0.85 }]}
                accessibilityRole="button"
                accessibilityState={{ disabled: reshareBusy }}
              >
                {reshareBusy ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <View style={styles.resharePillIcon}>
                    <Ionicons name="ellipse-outline" size={18} color="#FFFFFF" />
                    <Ionicons name="add" size={11} color="#FFFFFF" style={styles.resharePillPlus} />
                  </View>
                )}
                <Text style={styles.resharePillText}>
                  {reshareBusy ? t('stories.reshare_opening') : t('stories.reshare_add')}
                </Text>
              </Pressable>
            ) : null}

            <View style={styles.replyRow} {...KEEP_KEYBOARD}>
              <View style={styles.replyPill}>
                <TextInput
                  value={reply}
                  onChangeText={setReply}
                  onFocus={() => {
                    setComposing(true);
                    setPaused(true);
                    // Comments off leaves only the private reply.
                    if (!commentsEnabled) setReplyMode('private');
                  }}
                  onBlur={() => {
                    if (!reply.trim()) setComposing(false);
                    if (!commentsOpen) setPaused(false);
                  }}
                  placeholder={
                    replyMode === 'private' || !commentsEnabled
                      ? t('stories.reply_placeholder')
                      : t('stories.comment_placeholder')
                  }
                  placeholderTextColor="rgba(255,255,255,0.7)"
                  style={styles.input}
                  returnKeyType="send"
                  onSubmitEditing={sendReply}
                />
              </View>
              {reply.trim() ? (
                <Pressable
                  onPress={sendReply}
                  hitSlop={8}
                  style={styles.rowIcon}
                  accessibilityLabel={t('stories.send_comment')}
                >
                  <Ionicons name="send" size={24} color="#FFFFFF" />
                </Pressable>
              ) : (
                <>
                  {/* Tap likes; hold for any other emoji. */}
                  <Pressable
                    onPress={() => onToggleReaction('❤️')}
                    onLongPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      setPaused(true);
                      setHeartTrayOpen(true);
                    }}
                    delayLongPress={280}
                    hitSlop={8}
                    style={styles.rowIcon}
                    accessibilityLabel={t('stories.like')}
                    accessibilityHint={t('stories.like_hold_hint')}
                  >
                    <Ionicons
                      name={(story.myReactions ?? []).includes('❤️') ? 'heart' : 'heart-outline'}
                      size={27}
                      color={(story.myReactions ?? []).includes('❤️') ? '#FF3B5C' : '#FFFFFF'}
                    />
                  </Pressable>
                  {commentsEnabled ? (
                    <Pressable
                      onPress={() => setCommentsOpen(true)}
                      hitSlop={8}
                      style={styles.rowIcon}
                      accessibilityLabel={t('stories.view_comments')}
                    >
                      <Ionicons name="chatbubble-outline" size={25} color="#FFFFFF" />
                      {totalComments > 0 ? (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText}>{totalComments > 99 ? '99+' : totalComments}</Text>
                        </View>
                      ) : null}
                    </Pressable>
                  ) : null}
                </>
              )}
            </View>
          </>
        )}
      </KeyboardStickyView>

      <Modal transparent visible={answering != null} animationType="fade" onRequestClose={closeAnswer}>
        <KeyboardAvoidingView behavior="padding" style={styles.answerWrap}>
          <Pressable style={styles.answerScrim} onPress={closeAnswer} />
          <View style={[styles.answerCard, { marginBottom: Math.max(insets.bottom, Spacing.lg) }]}>
            <Text style={styles.pollEyebrow}>{t('stories.question_mode')}</Text>
            <Text style={styles.pollQuestion}>{answering?.question}</Text>
            <TextInput
              value={answer}
              onChangeText={setAnswer}
              autoFocus
              multiline
              maxLength={500}
              placeholder={t('stories.answer_placeholder')}
              placeholderTextColor="#6B7280"
              style={styles.answerInput}
            />
            <Pressable
              onPress={sendAnswer}
              disabled={!answer.trim()}
              accessibilityRole="button"
              style={[styles.answerSend, { backgroundColor: story.accent, opacity: answer.trim() ? 1 : 0.5 }]}
            >
              <Text style={styles.answerSendText}>{t('stories.answer_send')}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <ReactionTray
        visible={heartTrayOpen}
        activeEmoji={story.myReactions?.[0]}
        onSelect={(emoji) => {
          setHeartTrayOpen(false);
          setPaused(false);
          onToggleReaction(emoji);
        }}
        onClose={() => {
          setHeartTrayOpen(false);
          setPaused(false);
        }}
      />

      <CommentsSheet
        visible={commentsOpen}
        story={story}
        comments={comments}
        bottomInset={insets.bottom}
        onClose={() => {
          setCommentsOpen(false);
          // The reply target only exists while its banner is on screen. The
          // composer behind the sheet has no banner, so a target left set
          // would post to the wrong place with nothing to warn you.
          setReplyTo(null);
        }}
        replyTo={replyTo}
        onCancelReplyTo={() => setReplyTo(null)}
        onReplyTo={(id, author) => setReplyTo({ id, author })}
        // The story's author moderates their own thread; everyone else can
        // only remove what they wrote.
        canModerate={!!story.isOwn}
        onDeleteComment={removeComment}
        onReact={toggleStoryCommentReaction}
        onReply={(text, anonymous) => {
          if (!text.trim()) return;
          postComment(text, anonymous, replyTo?.id);
          setReplyTo(null);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        }}
      />
    </View>
  );
}

// ── Pieces ──────────────────────────────────────────────────────────────────

/**
 * The bar of the story on screen.
 *
 * Scaled rather than resized: animating `width` asks for a layout pass on
 * every frame, for every frame of every story. A transform is composited and
 * never touches layout.
 */
function ProgressFill({ progress }: { progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    transform: [{ scaleX: Math.min(1, Math.max(0, progress.value)) }],
  }));
  return <Animated.View style={[styles.progressFill, styles.progressFillRunning, style]} />;
}

/** How a reply goes: a public comment or a private message. */
function ModeChip({
  active,
  label,
  onPress,
  disabled,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      style={[styles.modeChip, active && styles.modeChipActive, disabled && { opacity: 0.4 }]}
    >
      <Text style={[styles.modeChipLabel, active && styles.modeChipLabelActive]}>{label}</Text>
    </Pressable>
  );
}

const SHEET_EMOJIS = ['❤️', '🔥', '😂', '👏', '😮', '🙌', '💯', '✨'];

function CommentsSheet({
  visible,
  story,
  comments,
  bottomInset,
  onClose,
  onReply,
  replyTo,
  onReplyTo,
  onCancelReplyTo,
  canModerate,
  onDeleteComment,
  onReact,
}: {
  visible: boolean;
  story: Story;
  comments: StoryComment[];
  bottomInset: number;
  onClose: () => void;
  onReply: (text: string, anonymous: boolean) => void;
  /** Set while composing a reply to a specific comment. */
  replyTo: { id: number; author: string } | null;
  onReplyTo: (id: number, author: string) => void;
  onCancelReplyTo: () => void;
  /** You are the story's author, so you may remove anyone's comment. */
  canModerate: boolean;
  onDeleteComment: (commentId: number) => void;
  onReact: (commentId: number, emoji: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const [anon, setAnon] = useState(false);
  const [visibleCount, setVisibleCount] = useState(5);
  const canAnon = story.allowAnonymousReplies !== false;
  const displayedComments = visibleCommentBatch(comments, visibleCount);

  useEffect(() => {
    if (visible) setVisibleCount(5);
  }, [visible, story.id]);

  return (
    // The keyboard used to open over the comment box: a Modal is its own
    // window, so nothing outside it moved the sheet. Lifted from inside, the
    // way the channel comment sheet does it.
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardLiftView behavior="padding" style={styles.sheetLift}>
        <Pressable style={styles.sheetBackdrop} onPress={onClose}>
          <Pressable
            style={[styles.commentsSheet, { paddingBottom: Math.max(bottomInset, 16) }]}
            onPress={(e) => {
            e.stopPropagation();
            closeKeyboard();
          }}
          >
            <View style={styles.sheetGrip} />
            <View style={styles.sheetHeader}>
              <View>
                <View style={styles.sheetTitleRow}>
                  <Text style={styles.sheetTitle}>{t('stories.comments')}</Text>
                </View>
                <Text style={styles.sheetCount}>
                  {t('stories.comments_count', {
                    count: comments.reduce((total, comment) => total + 1 + (comment.replies?.length ?? 0), 0),
                  })}
                </Text>
              </View>
              <Pressable onPress={onClose} style={styles.sheetClose} hitSlop={10}>
                <Ionicons name="close" size={18} color="#FFF" />
              </Pressable>
            </View>

            <FlatList
              keyboardDismissMode={DRAG_AWAY}
              keyboardShouldPersistTaps="handled"
              data={displayedComments}
              keyExtractor={(item) => item.id}
              style={styles.commentList}
              contentContainerStyle={
                comments.length === 0 ? styles.commentEmptyWrap : styles.commentListContent
              }
              ListEmptyComponent={
                <View style={styles.commentEmptyCard}>
                  <Ionicons name="chatbubbles-outline" size={36} color="rgba(255,255,255,0.35)" />
                  <Text style={styles.commentEmpty}>{t('stories.no_comments')}</Text>
                </View>
              }
              renderItem={({ item }) => (
                <CommentRow
                  comment={item}
                  onReplyTo={onReplyTo}
                  canModerate={canModerate}
                  onDelete={onDeleteComment}
                  onReact={onReact}
                />
              )}
              ListFooterComponent={
                displayedComments.length < comments.length ? (
                  <Pressable
                    onPress={() => setVisibleCount((current) => nextVisibleCommentCount(comments.length, current))}
                    style={styles.moreComments}
                    accessibilityRole="button"
                  >
                    <Text style={styles.moreCommentsText}>
                      {t('stories.view_more_comments', { count: comments.length - displayedComments.length })}
                    </Text>
                  </Pressable>
                ) : null
              }
            />

            {story.commentsPrivate && !story.isOwn ? (
              <Text style={styles.privateNote}>{t('stories.comments_private_note')}</Text>
            ) : null}
            {story.allowComments !== false ? (
              <View style={styles.sheetComposer}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.sheetEmojiRow}
                >
                  {SHEET_EMOJIS.map((e) => (
                    <Pressable
                      key={e}
                      onPress={() => setDraft((d) => d + e)}
                      style={styles.sheetEmojiBtn}
                    >
                      <Text style={styles.sheetEmoji}>{e}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
                {canAnon ? (
                  <Pressable onPress={() => setAnon((v) => !v)} style={styles.anonToggle}>
                    <Ionicons
                      name={anon ? 'checkbox' : 'square-outline'}
                      size={16}
                      color="rgba(255,255,255,0.85)"
                    />
                    <Text style={styles.anonToggleText}>{t('stories.reply_as_anonymous')}</Text>
                  </Pressable>
                ) : null}
                {/* Who the reply is aimed at, with a way out. Without it the
                    composer looks identical whether you are starting a thread
                    or answering one, and the message lands in the wrong place
                    with no warning. */}
                {replyTo ? (
                  <View style={styles.replyBanner}>
                    <Ionicons name="return-down-forward" size={14} color="rgba(255,255,255,0.7)" />
                    <Text style={styles.replyBannerText} numberOfLines={1}>
                      {t('stories.replying_to', { name: replyTo.author })}
                    </Text>
                    <Pressable onPress={onCancelReplyTo} hitSlop={8}>
                      <Ionicons name="close" size={16} color="rgba(255,255,255,0.7)" />
                    </Pressable>
                  </View>
                ) : null}
                {/* @ suggests people, as in the story editor (#431). */}
                <View style={styles.sheetMentionSuggest}>
                  <StoryMentionSuggest text={draft} onChange={setDraft} />
                </View>
                <View style={styles.sheetInputRow} {...KEEP_KEYBOARD}>
                  <TextInput
                    value={draft}
                    onChangeText={setDraft}
                    placeholder={
                      replyTo
                        ? t('stories.replying_to', { name: replyTo.author })
                        : t('stories.comment_placeholder')
                    }
                    placeholderTextColor="rgba(255,255,255,0.45)"
                    style={styles.sheetInput}
                    returnKeyType="send"
                    onSubmitEditing={() => {
                      onReply(draft, anon);
                      setDraft('');
                    }}
                  />
                  <Pressable
                    onPress={() => {
                      onReply(draft, anon);
                      setDraft('');
                    }}
                    style={[
                      styles.sheetSend,
                      {
                        backgroundColor: draft.trim() ? story.accent : 'rgba(255,255,255,0.15)',
                      },
                    ]}
                  >
                    <Ionicons name="send" size={16} color="#FFF" />
                  </Pressable>
                </View>
              </View>
            ) : (
              <Text style={styles.commentsOff}>{t('stories.comments_off')}</Text>
            )}
          </Pressable>
        </Pressable>
      </KeyboardLiftView>
    </Modal>
  );
}

function CommentRow({
  comment,
  onReplyTo,
  canModerate,
  onDelete,
  onReact,
}: {
  comment: StoryComment;
  onReplyTo: (id: number, author: string) => void;
  canModerate: boolean;
  onDelete: (commentId: number) => void;
  onReact: (commentId: number, emoji: string) => void;
}) {
  // Optimistic rows carry a `local-…` id the server has never seen; a reply
  // to one would be orphaned, so it cannot be a reply target until it lands.
  const numericId = /^\d+$/.test(comment.id) ? Number(comment.id) : null;
  const [reactionOpen, setReactionOpen] = useState(false);
  const [visibleReplyCount, setVisibleReplyCount] = useState(5);
  const replies = comment.replies ?? [];
  const displayedReplies = visibleCommentBatch(replies, visibleReplyCount);

  /**
   * Long press to delete — the same gesture as a message, and out of the way
   * of a thread people are reading rather than managing.
   *
   * Deleting your own is one confirmation; deleting someone else's from your
   * own story is worded as moderation, because the person who wrote it will
   * simply find it gone.
   */
  const askDelete = (id: number, mine?: boolean) => {
    if (!mine && !canModerate) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    appAlert(
      mine ? t('stories.delete_comment_title') : t('stories.remove_comment_title'),
      mine ? t('stories.delete_comment_body') : t('stories.remove_comment_body'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.delete'), style: 'destructive', onPress: () => onDelete(id) },
      ],
    );
  };

  return (
    <View style={styles.commentRow}>
      <Avatar uri={comment.avatarUri} username={comment.author} size={36} style={styles.commentAvatar} />
      <View style={styles.commentBody}>
        <Pressable
          onLongPress={() => (numericId != null ? askDelete(numericId, comment.isMine) : undefined)}
          disabled={numericId == null || (!comment.isMine && !canModerate)}
          style={styles.commentBubble}
        >
          <View style={styles.commentMeta}>
            <Text style={styles.commentAuthor}>
              {comment.isAnonymous ? t('stories.anonymous_author') : comment.author}
            </Text>
            <Text style={styles.commentTime}>{comment.postedAt}</Text>
          </View>
          <Text style={styles.commentText}>{comment.text}</Text>
        </Pressable>
        {numericId != null ? (
          <Pressable
            onPress={() =>
              onReplyTo(
                numericId,
                comment.isAnonymous ? t('stories.anonymous_author') : comment.author,
              )
            }
            hitSlop={6}
            style={styles.replyBtn}
            accessibilityRole="button"
          >
            <Text style={styles.replyBtnText}>{t('stories.reply_to_comment')}</Text>
          </Pressable>
        ) : null}
        {numericId != null ? (
          <Pressable onPress={() => setReactionOpen(true)} hitSlop={6} style={styles.replyBtn}>
            <Text style={styles.replyBtnText}>{comment.myReactions?.[0] ?? '＋'}</Text>
          </Pressable>
        ) : null}
        <ReactionTray
          visible={reactionOpen}
          activeEmoji={comment.myReactions?.[0]}
          onSelect={(emoji) => onReact(numericId ?? 0, emoji)}
          onClose={() => setReactionOpen(false)}
        />
        {displayedReplies.map((r) => (
          <View key={r.id} style={styles.nestedReply}>
            <Avatar uri={r.avatarUri} username={r.author} size={24} style={styles.nestedAvatar} />
            <Pressable
              onLongPress={() =>
                /^\d+$/.test(r.id) ? askDelete(Number(r.id), r.isMine) : undefined
              }
              disabled={!/^\d+$/.test(r.id) || (!r.isMine && !canModerate)}
              style={styles.commentBubble}
            >
              <Text style={styles.commentAuthor}>
                {r.isAnonymous ? t('stories.anonymous_author') : r.author}
                <Text style={styles.commentTime}> · {r.postedAt}</Text>
              </Text>
              <Text style={styles.commentText}>{r.text}</Text>
            </Pressable>
          </View>
        ))}
        {displayedReplies.length < replies.length ? (
          <Pressable
            onPress={() => setVisibleReplyCount((current) => nextVisibleCommentCount(replies.length, current))}
            style={styles.moreReplies}
            accessibilityRole="button"
          >
            <Text style={styles.replyBtnText}>
              {t('stories.view_replies', { count: replies.length - displayedReplies.length })}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

// ── Styles ──────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  answerWrap: { flex: 1, justifyContent: 'flex-end' },
  answerScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)' },
  answerCard: {
    marginHorizontal: Spacing.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
    borderRadius: Radii.xl,
    backgroundColor: '#FFFFFF',
  },
  answerInput: {
    minHeight: 48,
    maxHeight: 140,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: '#F3F4F6',
    color: '#111827',
    ...Typography.body,
  },
  answerSend: { height: 44, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  answerSendText: { ...Typography.bodyStrong, color: '#FFFFFF' },
  screen: { flex: 1, backgroundColor: '#0B0C10' },
  fallback: { flex: 1, backgroundColor: '#0B0C10' },
  closeFallback: {
    width: 48,
    height: 48,
    margin: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safe: { flex: 1, paddingHorizontal: Spacing.md },
  textBackdrop: { ...StyleSheet.absoluteFillObject },
  textStoryImageContrast: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.34)' },
  mentionTag: {
    position: 'absolute',
    top: '42%',
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  mentionTagText: { ...Typography.bodyStrong, color: '#111827' },
  textOrbA: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(255,255,255,0.16)',
    top: '18%',
    left: '-12%',
  },
  textOrbB: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: 'rgba(0,0,0,0.12)',
    bottom: '22%',
    right: '-8%',
  },
  textGrain: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255,255,255,0.04)' },
  progressRow: { flexDirection: 'row', gap: 4, paddingTop: Spacing.sm },
  progressTrack: {
    flex: 1,
    height: 2.5,
    borderRadius: Radii.pill,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  progressFill: { height: '100%', backgroundColor: '#FFFFFF', borderRadius: Radii.pill },
  progressFillRunning: { width: '100%', transformOrigin: 'left' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.md,
  },
  avatarRing: {
    width: 34,
    height: 34,
    borderRadius: Radii.pill,
    borderWidth: 2,
    padding: 1.5,
    overflow: 'hidden',
  },
  avatar: { width: '100%', height: '100%', borderRadius: Radii.pill },
  identityCol: { flex: 1, minWidth: 0, gap: 1 },
  forwardedSign: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  forwardedSignText: { ...Typography.caption, color: 'rgba(255,255,255,0.85)', fontStyle: 'italic' },
  identity: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.sm },
  name: { ...Typography.bodyStrong, color: '#FFFFFF', flexShrink: 1 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
    backgroundColor: '#EF4444',
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FFF' },
  livePillText: {
    ...Typography.micro,
    color: '#FFF',
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 0.6,
  },
  meta: { ...Typography.caption, color: 'rgba(255,255,255,0.72)' },
  closeChip: {
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    borderWidth: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    maxWidth: 160,
  },
  closeEmoji: { fontSize: 11 },
  reshareLine: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1, minWidth: 0, alignSelf: 'center' },
  reshareLineText: { ...Typography.caption, color: 'rgba(255,255,255,0.85)', flexShrink: 1 },
  mentionLine: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2, alignSelf: 'flex-start' },
  mentionLineText: { ...Typography.caption, color: 'rgba(255,255,255,0.85)' },
  resharePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  resharePillIcon: { width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  resharePillPlus: { position: 'absolute' },
  resharePillText: { ...Typography.bodyStrong, color: '#FFFFFF' },
  closeLabel: { ...Typography.caption, fontSize: 11, lineHeight: 14, fontWeight: '700', color: '#FFFFFF' },
  pausePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  pauseText: { ...Typography.micro, color: '#FFF', fontWeight: '600' },
  iconButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapLayer: {
    ...StyleSheet.absoluteFillObject,
    top: 100,
    // Above the single reply row; the old footer was three rows taller.
    bottom: 150,
    flexDirection: 'row',
  },
  tapZone: { flex: 1 },
  storyBody: storyText.layer,
  audioCard: { alignItems: 'center', gap: Spacing.sm, marginBottom: Spacing.lg },
  audioOrb: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(79, 70, 229,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  audioLabel: { ...Typography.bodyStrong, color: '#FFF' },
  audioDuration: { ...Typography.caption, color: 'rgba(255,255,255,0.7)' },
  pollSlot: { width: '100%', maxWidth: 320 },
  captionMention: { textDecorationLine: 'underline' },
  // The window's height from the top, as the composer measures positions:
  // this screen runs under the navigation bar, so a full-screen layer is
  // taller there and centred lower.
  stickerLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: STORY_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  pollPreview: {
    width: '100%',
    maxWidth: 320,
    backgroundColor: '#FFF',
    borderRadius: 22,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  pollEyebrow: {
    ...Typography.micro,
    color: '#6B7280',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  pollQuestion: { ...Typography.h3, color: '#111827' },
  pollOpt: {
    minHeight: 46,
    borderRadius: Radii.lg,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pollOptText: { ...Typography.bodyStrong, color: '#111827' },
  burst: { position: 'absolute', alignSelf: 'center', top: '42%' },
  burstEmoji: { fontSize: 72 },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 280,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  toastText: { ...Typography.caption, color: '#FFF', fontWeight: '600' },
  composeScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  liveTicker: {
    gap: 4,
    maxHeight: 88,
    overflow: 'hidden',
  },
  liveTickerRow: {
    flexDirection: 'row',
    gap: 6,
    alignSelf: 'flex-start',
    maxWidth: '92%',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.lg,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  liveTickerAuthor: { ...Typography.micro, color: '#FFF', fontWeight: '800' },
  liveTickerText: { ...Typography.micro, color: 'rgba(255,255,255,0.88)', flexShrink: 1 },
  anonToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
  },
  anonToggleText: { ...Typography.micro, color: 'rgba(255,255,255,0.85)' },
  commentsOff: {
    ...Typography.caption,
    color: 'rgba(255,255,255,0.55)',
    textAlign: 'center',
    paddingVertical: Spacing.sm,
  },
  replyRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  replyPill: {
    flex: 1,
    minHeight: 46,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  rowIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -6,
    minWidth: 17,
    height: 17,
    paddingHorizontal: 4,
    borderRadius: Radii.pill,
    backgroundColor: '#FF3B5C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { ...Typography.micro, color: '#FFF', fontWeight: '700' },
  ownRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, paddingVertical: Spacing.sm },
  ownStat: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ownStatText: { ...Typography.bodyStrong, color: '#FFF' },
  composeExtras: { gap: Spacing.sm },
  composeOptions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
  modeChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  modeChipActive: { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' },
  modeChipLabel: { ...Typography.caption, color: '#FFFFFF', fontWeight: '600' },
  modeChipLabelActive: { color: '#111111' },
  input: {
    ...Typography.body,
    color: '#FFFFFF',
    paddingVertical: Platform.OS === 'ios' ? 12 : 8,
  },
  sheetLift: { flex: 1 },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheetMentionSuggest: { borderRadius: Radii.lg, overflow: 'hidden', marginBottom: Spacing.xs },
  commentsSheet: {
    maxHeight: '78%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: '#12141A',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  sheetGrip: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.28)',
    marginBottom: Spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  sheetTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sheetTitle: { ...Typography.h3, color: '#FFF', fontSize: 18 },
  sheetCount: { ...Typography.caption, color: 'rgba(255,255,255,0.5)', marginTop: 2 },
  sheetClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentList: { maxHeight: 340 },
  commentListContent: { paddingBottom: Spacing.sm, gap: 2 },
  moreComments: { alignSelf: 'center', padding: Spacing.md },
  moreCommentsText: { ...Typography.caption, color: 'rgba(255,255,255,0.72)', fontWeight: '700' },
  privateNote: { ...Typography.caption, color: 'rgba(255,255,255,0.6)', textAlign: 'center', paddingVertical: Spacing.xs },
  commentEmptyWrap: { flexGrow: 1, justifyContent: 'center', paddingVertical: Spacing.xxl },
  commentEmptyCard: { alignItems: 'center', gap: Spacing.sm },
  commentEmpty: { ...Typography.body, color: 'rgba(255,255,255,0.45)', textAlign: 'center' },
  commentRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  commentAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#1F2937' },
  commentBody: { flex: 1, gap: 6 },
  commentBubble: {
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 16,
    borderTopLeftRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  commentMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  commentAuthor: { ...Typography.caption, color: '#FFF', fontWeight: '700' },
  commentTime: { ...Typography.micro, color: 'rgba(255,255,255,0.45)' },
  commentText: { ...Typography.body, color: 'rgba(255,255,255,0.9)', fontSize: 14 },
  nestedReply: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginLeft: Spacing.sm,
  },
  nestedAvatar: { width: 24, height: 24, borderRadius: 12 },
  replyBtn: { paddingVertical: 4, paddingLeft: 4 },
  moreReplies: { paddingVertical: 4, paddingLeft: 4 },
  replyBtnText: { fontSize: 12, fontWeight: '600', color: 'rgba(255,255,255,0.6)' },
  replyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  replyBannerText: { flex: 1, fontSize: 12, color: 'rgba(255,255,255,0.7)' },
  sheetComposer: {
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  sheetEmojiRow: { gap: 8, paddingVertical: 2 },
  sheetEmojiBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  sheetEmoji: { fontSize: 20 },
  sheetInputRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  sheetInput: {
    flex: 1,
    minHeight: 46,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.lg,
    backgroundColor: 'rgba(255,255,255,0.08)',
    color: '#FFF',
    ...Typography.body,
  },
  sheetSend: {
    width: 46,
    height: 46,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetSendText: { ...Typography.caption, color: '#FFF', fontWeight: '700' },
});

/** Short relative time for a comment row. */
function relativeCommentTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return t('channel.just_now');
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}
