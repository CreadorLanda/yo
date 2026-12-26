import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  type ViewToken,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import * as Haptics from 'expo-haptics';

import { ChannelIntro } from '@/components/channel/channel-intro';
import { GameCard, LiveCard, PostFoot } from '@/components/channel/post-parts';
import { AttachTiles } from '@/components/chat/attach-tiles';
import type { MenuTarget } from '@/components/chat/bubble-row';
import type { MenuItem } from '@/components/chat/focus-menu';
import { Frost } from '@/components/chat/frost';
import { MediaEditor, type EditorAsset, type EditorResult } from '@/components/chat/media-editor';
import { ThreadBubble, ThreadMenu } from '@/components/chat/thread-bubble';
import { ThreadComposer } from '@/components/chat/thread-composer';
import { HeaderAction, ThreadHeader, useBar } from '@/components/chat/thread-header';
import { threadStyles } from '@/components/chat/thread-styles';
import { ThreadView } from '@/components/chat/thread-view';
import { AlsoToChips, useAlsoTo } from '@/components/connections/also-to';
import { ActionSheet } from '@/components/ui/action-sheet';
import { EmptyState } from '@/components/ui/empty-state';
import { openInApp } from '@/data/browser';
import { groupThread, type ThreadMessage } from '@/data/bubble-layout';
import { dropPost, publishInChannel, retryPost, useChannelOutbox } from '@/data/channel-outbox';
import { landed, postBubbles, type PostOnItsWay, type Team } from '@/data/channel-thread';
import { GifTooBig, preparePicked } from '@/data/picked-photo';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { formatCount } from '@/components/ui/follow-button';
import { DRAG_AWAY, KEEP_KEYBOARD, Modal, closeKeyboard } from '@/components/ui/keyboard-away';
import { ReactionTray } from '@/components/ui/reaction-tray';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text, TextInput, type TextInputHandle } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { appAlert } from '@/data/dialog-store';
import {
  deleteChannelPost,
  editChannelPost,
  listChannelMembers,
  removeChannelMember,
  setChannelMemberRole,
  setCommentReactions,
  type ChannelPostDTO,
  type CommentEditDTO,
  type CommentEventDTO,
  type PostCardEventDTO,
  type PostViewsDTO,
} from '@/data/api/channels';
import { countComments } from '@/data/channel-comments';
import { MemberSheet } from '@/components/mentions/member-sheet';
import { MentionPopover } from '@/components/mentions/mention-popover';
import { MentionText } from '@/components/mentions/mention-text';
import { memberActions, type MemberAction } from '@/data/member-actions';
import { activeMention, insertMention, matchMentionables, type Mentionable } from '@/data/mentions';

import { ForwardPicker } from '@/components/chat/forward-picker';
import { cardOf } from '@/data/channel-card';
import { encodeTextBody } from '@/data/link-preview';
import { FORWARD_MAX_TARGETS } from '@/data/forward-targets';
import { createChat, sendMessage as apiSendMessage } from '@/data/api/messages';
import { keepRealtime } from '@/data/realtime-socket';
import { displayChatName } from '@/data/chat-identity';
import { refreshChats, upsertChat, useChats } from '@/data/chat-store';
import { getGroup, type GroupMemberDTO } from '@/data/api/groups';
import {
  E2EEUnavailable,
  encryptForGroup,
  encryptForPeerOrFail,
  ensureKeysPublished,
  groupEpoch,
} from '@/data/crypto';
import { reportE2EEBlocked } from '@/data/e2ee-blocked';
import { MediaViewer, type ViewerItem } from '@/components/chat/media-viewer';
import { ChannelLogo } from '@/components/ui/channel-art';
import {
  encodeMediaContent,
  mediaFileURL,
  mediaPathFromURL,
} from '@/data/api/media';
import {
  addCommentToPost,
  applyCommentEdit,
  applyCommentEvent,
  applyPostCard,
  applyPostViews,
  makeMissingCards,
  postEdited,
  canManage,
  canPublish,
  comparePostsNewestFirst,
  editCommentOnPost,
  loadPostComments,
  mergeChannelPost,
  publishChannelPost,
  recordPostViews,
  refreshChannel,
  setPostReactions,
  takeOutPost,
  updateStorePost,
  toggleFollow,
  useChannel,
  useChannelNotifications,
  setChannelNotify,
  useIsFollowing,
} from '@/data/channel-store';
import { type ChannelComment, type ChannelPost } from '@/data/mock';
import { GAME_ID, MAX_ROUNDS, newSeed, parseGamePayload, type GameMessagePayload } from '@/data/game';
import { GameRoom, type GamePlayer } from '@/components/game/game-room';
import { MAX_REACTIONS_PER_ITEM } from '@/data/reactions';
import { getCurrentUser } from '@/data/auth-store';
import { useProfile } from '@/data/profile-store';
import { refreshRunningLives } from '@/data/live-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { officialLinkUrl } from '@/data/link-policy';
import { showToast } from '@/data/toast-store';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { ScrollView as SheetScroll, SheetModal } from '@/components/ui/sheet';
import { VerificationBadge, badgeKind } from '@/components/ui/verification-badge';
import { isLiquidLayout } from '@/data/theme-model';

/** Who can be mentioned in this channel, and what a tap on a mention does (#374). */
const MentionContext = createContext<{ usernames: string[]; onPress?: (username: string) => void }>({ usernames: [] });

const COMMENT_EMOJIS = ['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂'];
const NO_POSTS: ChannelPost[] = [];

type PickedMedia = EditorAsset & { mime?: string; width?: number; height?: number; durationMs?: number };

/** What I left on it. */
const mineOn = (post: ChannelPost) => post.myReactions ?? (post.myReaction ? [post.myReaction] : []);
const pillsOf = (post: ChannelPost) => {
  const mine = mineOn(post);
  return (post.reactions ?? []).map((r) => ({ emoji: r.emoji, count: r.count, mine: mine.includes(r.emoji) }));
};

export default function ChannelScreen() {
  // The signed-in user, not the bundled fixture. CURRENT_USER is a made-up
  // profile, so the comment composer showed someone else's name and initial
  // to every account that opened a channel.
  const profile = useProfile();
  const meId = getCurrentUser()?.id;
  const { chats: storeChats } = useChats();
  const myName = profile.name || t('chat.you');
  // `comments` with `post` opens that post's comments: a reply or a mention
  // there, opened from the activity tab or its push (#547).
  const { id, post: focusPostId, search: openSearch, comments: openComments } = useLocalSearchParams<{
    id: string;
    post?: string;
    search?: string;
    comments?: string;
  }>();
  const channel = useChannel(id);
  const { colors, chat, isDark, layout } = useTheme();
  const bar = useBar();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = Dimensions.get('window');
  const followId = channel?.id ?? id ?? '';
  const isFollowing = useIsFollowing(followId);
  // Kept by the server, per channel: whether its posts and lives reach you
  // as activity and push (#547).
  const notifEnabled = useChannelNotifications(followId);
  const setNotifEnabled = (on: boolean) => {
    if (isFollowing) setChannelNotify(followId, on);
  };
  const publishOk = canPublish(channel);
  const manageOk = canManage(channel);
  const posts = useMemo(() => channel?.posts ?? NO_POSTS, [channel?.posts]);
  const { waiting, sent, rows } = useChannelOutbox(followId);
  const [postDraft, setPostDraft] = useState('');
  // The post whose words the field is changing.
  const [editingPost, setEditingPost] = useState<ChannelPost | null>(null);
  const [attaching, setAttaching] = useState(false);
  // A photo or a video on its way out, with the words under it.
  const [picked, setPicked] = useState<PickedMedia | null>(null);
  const [pickedCaption, setPickedCaption] = useState('');
  // Instagram and Facebook (#337): a private channel's never go by themselves.
  const also = useAlsoTo(
    'channels',
    {
      kind: 'post',
      photos: picked?.type === 'image' ? 1 : 0,
      videos: picked?.type === 'video' ? 1 : 0,
      caption: picked ? pickedCaption : postDraft,
    },
    channel?.settings?.visibility === 'private',
    publishOk && (!!picked || !!postDraft.trim()),
  );
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');
  const [commentAnonymous, setCommentAnonymous] = useState(false);
  const [commentReplyTo, setCommentReplyTo] = useState<{ id: string; author: string } | null>(null);
  // The comment whose text the composer is changing (#555).
  const [commentEditing, setCommentEditing] = useState<{ id: string } | null>(null);
  const [privateReplyTo, setPrivateReplyTo] = useState<{ userId: string; author: string } | null>(null);
  const [expandedComments, setExpandedComments] = useState<Set<string>>(new Set());
  const [commentFocused, setCommentFocused] = useState(false);
  const commentInputRef = useRef<TextInputHandle>(null);
  const commentScrollRef = useRef<ScrollView>(null);
  const [showNotifPrompt, setShowNotifPrompt] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);

  // Hydrate channel + posts from API when opening a real channel.
  useEffect(() => {
    if (!id) return;
    refreshChannel(id).catch(() => {});
    // The websocket carries changes, not the current state. Someone opening a
    // channel after a broadcast began never saw the event that started it.
    void refreshRunningLives();
  }, [id]);

  // Channel posts use the same authenticated user-scoped socket as chats.
  // The server emits only after the insert commits, so every participant
  // replays the same append-only game stream instead of relying on a reload.
  useEffect(() => {
    if (!id || !meId) return;
    // Kept alive across drops and the background; a reconnect refetches the
    // channel so posts made while it was down appear (#544).
    return keepRealtime(
      (event) => {
        if (event.chat_id !== id || !event.payload) return;
        if (event.type === 'channel.post.new') {
          mergeChannelPost(id, event.payload as ChannelPostDTO);
        } else if (event.type === 'channel.post.card') {
          applyPostCard(id, event.payload as PostCardEventDTO);
        } else if (event.type === 'channel.post.views') {
          applyPostViews(id, event.payload as PostViewsDTO);
        } else if (event.type === 'channel.comment.new') {
          applyCommentEvent(id, event.payload as CommentEventDTO);
        } else if (event.type === 'channel.comment.edited') {
          applyCommentEdit(id, event.payload as CommentEditDTO);
        }
      },
      () => {
        refreshChannel(id).catch(() => {});
      },
    );
  }, [id, meId]);

  // The link cards of my posts that the app closed on.
  const loaded = !!channel?.posts.length;
  useEffect(() => {
    if (id && meId && loaded) makeMissingCards(id, meId);
  }, [id, meId, loaded]);

  const chronologicalPosts = useMemo(
    () => [...posts].sort(comparePostsNewestFirst).reverse(),
    [posts],
  );
  const gamePayloads = useMemo<GameMessagePayload[]>(
    () =>
      chronologicalPosts.flatMap((post) => {
        const gameEvent = parseGamePayload(post.gamePayload);
        return gameEvent ? [gameEvent] : [];
      }),
    [chronologicalPosts],
  );
  const gamePlayers = useMemo<GamePlayer[]>(() => {
    const ids = new Set<string>();
    for (const payload of gamePayloads) {
      if (payload.action === 'start') {
        payload.playerIds?.forEach((playerId) => ids.add(playerId));
        if (payload.playerId) ids.add(payload.playerId);
      } else if ('playerId' in payload) {
        ids.add(payload.playerId);
      }
    }
    if (meId) ids.add(meId);
    return [...ids].sort().map((playerId) => ({
      id: playerId,
      name: playerId === meId ? myName : playerId.slice(0, 8),
    }));
  }, [gamePayloads, meId, myName]);

  const commentPost = useMemo(
    () => posts.find((post) => post.id === commentPostId),
    [posts, commentPostId],
  );
  const comments = commentPost?.comments ?? [];

  // The store and the API both work newest-first; only the view is
  // chronological, so nothing else has to care about the direction.
  const orderedPosts = useMemo(
    () => chronologicalPosts.filter((post) => post.type !== 'game' || post.gamePayload?.action === 'start'),
    [chronologicalPosts],
  );
  const listRef = useRef<FlatList<ThreadMessage>>(null);
  const fieldRef = useRef<TextInputHandle>(null);

  // The whole channel's media, so the viewer swipes across it rather than
  // trapping you on the one post you tapped.
  const viewerItems = useMemo<ViewerItem[]>(
    () =>
      orderedPosts
        .filter((p) => p.mediaUri && (p.type ?? 'image') !== 'text')
        .map((p) => ({
          id: p.id,
          uri: mediaFileURL(p.mediaUri!),
          type: p.type === 'video' ? 'video' : 'image',
          timestamp: p.timestamp,
        })),
    [orderedPosts],
  );
  const [viewerAt, setViewerAt] = useState<number | null>(null);
  /**
   * Whether the signed-in user may edit or delete a given post.
   *
   * Mirrors the server rule — the author, or someone who manages the channel
   * — and lives in one place so the button and the request cannot disagree.
   * Offering an action the server will refuse is worse than not offering it.
   */
  const canMutatePost = (post: ChannelPost) =>
    post.type !== 'game' && ((!!meId && post.authorId === meId) || manageOk);

  const mutationFailed = () =>
    appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));

  const confirmDeletePost = (post: ChannelPost) =>
    appAlert(t('channel.delete_post'), t('channel.delete_post_confirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('channel.delete_post'),
        style: 'destructive',
        onPress: () => {
          takeOutPost(followId, post.id);
          deleteChannelPost(post.id).catch(() => {
            mutationFailed();
            // Put it back by refetching rather than re-inserting locally: the
            // channel may have moved on, and guessing the position would put
            // the post somewhere it never was.
            void refreshChannel(followId);
          });
        },
      },
    ]);

  const leaveEditing = () => {
    setEditingPost(null);
    setPostDraft('');
  };

  /** In the field it was written in, as any message. */
  const editPost = (post: ChannelPost) => {
    setAttaching(false);
    setEditingPost(post);
    setPostDraft(post.text);
    fieldRef.current?.focus();
  };

  const saveEdited = async (post: ChannelPost, text: string) => {
    leaveEditing();
    if (text === post.text) return;
    updateStorePost(followId, post.id, (p) => ({ ...p, text }));
    try {
      await editChannelPost(post.id, text);
      postEdited(followId, post, text);
    } catch {
      updateStorePost(followId, post.id, (p) => ({ ...p, text: post.text }));
      mutationFailed();
    }
  };

  /**
   * Forward a channel post into a chat, a group or your story.
   *
   * The message carries where it came from, so the bubble on the other side
   * can offer a way back to this exact post — a forward you cannot trace is
   * a claim with no source.
   */
  const [forwardPost, setForwardPost] = useState<ChannelPost | null>(null);

  /**
   * Search within the channel.
   *
   * Filters what is already loaded rather than asking the server: there is
   * no search endpoint for posts, and pretending otherwise would return a
   * confident empty result for anything older than the current page. The
   * hint says so instead of letting people conclude their post is gone.
   */
  const [searchOpen, setSearchOpen] = useState(openSearch === '1');
  const [postQuery, setPostQuery] = useState('');
  const visiblePosts = useMemo(() => {
    const q = postQuery.trim().toLowerCase();
    if (!q) return orderedPosts;
    return orderedPosts.filter((p) => (p.text ?? '').toLowerCase().includes(q));
  }, [orderedPosts, postQuery]);

  const forwardToChats = async (destChatIds: string[]) => {
    const post = forwardPost;
    setForwardPost(null);
    if (!post || !channel) return;
    for (const id of destChatIds.slice(0, FORWARD_MAX_TARGETS)) await forwardToChat(id, post);
  };

  const forwardToChat = async (destChatId: string, post: ChannelPost) => {
    if (!channel) return;

    const dest = storeChats.find((c) => c.id === destChatId);

    // A media post has to travel as media, not as its caption. Sending
    // post.text meant a photo arrived as an empty text bubble — or as
    // nothing at all when there was no caption.
    //
    // The stored media_url is reused as-is: the bytes already live on the
    // server, so re-uploading a copy per forward would multiply storage for
    // nothing. Channel media is unencrypted, hence no key in the envelope.
    const isMedia = !!post.mediaUri && (post.type === 'image' || post.type === 'video');
    const mediaPath = post.mediaUri ? mediaPathFromURL(post.mediaUri) : null;
    const wireType = isMedia && mediaPath ? (post.type === 'video' ? 'video' : 'image') : 'text';
    const body =
      wireType === 'text'
        ? encodeTextBody(post.text || '', cardOf(post))
        : encodeMediaContent(mediaPath!, post.text ?? '', null);

    try {
      // Groups included. This branch read `type !== 'group'`, so forwarding a
      // post into a group sent it in the clear while the same post sent to
      // one person was sealed.
      let payload: string;
      try {
        await ensureKeysPublished();
        if (dest?.type === 'group') {
          const members = ((await getGroup(destChatId)).members ?? []).map(
            (m: GroupMemberDTO) => ({ user_id: m.user_id, username: m.username }),
          );
          if (members.length === 0) throw new E2EEUnavailable('peer_unknown');
          payload = await encryptForGroup(destChatId, body, members, await groupEpoch(destChatId));
        } else {
          if (!dest?.peer_user_id) throw new E2EEUnavailable('peer_unknown');
          payload = await encryptForPeerOrFail(dest.peer_user_id, body, {
            peerUsername: dest.peer_username,
          });
        }
      } catch (err) {
        reportE2EEBlocked(err);
        return;
      }
      await apiSendMessage(destChatId, payload, wireType, undefined, null, {
        // A channel post is first-hand where it stands, so it carries zero
        // hops; the server adds the one this forward represents.
        forwardCount: 0,
        sourceChannelId: channel.id,
        sourcePostId: post.id,
      });
      await refreshChats();
      appAlert(t('chat.forward_sent', { name: dest ? displayChatName(dest, t('chats.saved_messages'), '') : '' }));
    } catch {
      appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
    }
  };

  const forwardPostToStory = () => {
    const post = forwardPost;
    setForwardPost(null);
    if (!post) return;
    const params = new URLSearchParams();
    if (post.mediaUri) {
      params.set('forwardMedia', post.mediaUri);
      params.set('forwardKind', post.type === 'video' ? 'video' : 'image');
    }
    if (post.text) params.set('forwardText', post.text);
    // The sign at the top of the story, removable before publishing.
    params.set('forwarded', '1');
    router.push(`/camera?${params.toString()}`);
  };

  const openMediaViewer = (post: ChannelPost) => {
    const i = viewerItems.findIndex((v) => v.id === post.id);
    if (i >= 0) setViewerAt(i);
  };
  const jumpToPost = (postId: string) => {
    const at = bubbles.findIndex((m) => m.id === postId);
    if (at < 0) return;
    listRef.current?.scrollToIndex({ index: bubbles.length - 1 - at, viewPosition: 0.4, animated: true });
    setFlash(null);
    setTimeout(() => setFlash(postId), 260);
  };
  const toLatest = () => listRef.current?.scrollToOffset({ offset: 0, animated: true });
  // A post counts as seen once most of it has been on screen for a moment —
  // not when it merely flicks past (#553). Stable refs: FlatList rejects a
  // viewability callback that changes between renders.
  const viewChannelRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    viewChannelRef.current = channel?.id;
  }, [channel?.id]);
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60, minimumViewTime: 600 }).current;
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken<ThreadMessage>[] }) => {
      const seen = viewableItems.filter((v) => v.isViewable && v.item).map((v) => v.item.id);
      if (seen.length && viewChannelRef.current) recordPostViews(viewChannelRef.current, seen);
    },
  ).current;
  const reactToPost = (postId: string, emoji: string) => {
    const post = posts.find((p) => p.id === postId);
    if (!post || !channel || !reactOk) return;
    const current = mineOn(post);
    const next = current.includes(emoji)
      ? current.filter((item) => item !== emoji)
      : current.length >= MAX_REACTIONS_PER_ITEM
        ? current
        : [...current, emoji];
    if (next === current) return;
    Haptics.selectionAsync().catch(() => {});
    setPostReactions(channel.id, postId, next);
  };

  const openCommentSheet = (postId: string) => {
    if (!commentsOk) return;
    closeKeyboard();
    setCommentPostId(postId);
    setCommentDraft('');
    setCommentAnonymous(false);
    if (channel) void loadPostComments(channel.id, postId);
  };

  const commentsShownFor = useRef<string | null>(null);
  const openCommentsRef = useRef(openCommentSheet);
  openCommentsRef.current = openCommentSheet;
  const hasFocusPost = !!focusPostId && orderedPosts.some((p) => p.id === focusPostId);
  useEffect(() => {
    if (openComments !== '1' || !focusPostId || !hasFocusPost || commentsShownFor.current === focusPostId) return;
    commentsShownFor.current = focusPostId;
    openCommentsRef.current(focusPostId);
  }, [openComments, focusPostId, hasFocusPost]);

  // Coming from a forwarded post or a notification: go to it. One that is not
  // among the loaded leaves the channel where it opens, at the newest.
  const jumpedTo = useRef<string | null>(null);
  const jumpRef = useRef(jumpToPost);
  jumpRef.current = jumpToPost;
  useEffect(() => {
    if (!focusPostId || !hasFocusPost || jumpedTo.current === focusPostId) return;
    jumpedTo.current = focusPostId;
    const timer = setTimeout(() => jumpRef.current(focusPostId), 300);
    return () => clearTimeout(timer);
  }, [focusPostId, hasFocusPost]);

  const closeCommentSheet = () => {
    setCommentEditing(null);
    setCommentPostId(null);
    setCommentDraft('');
    setCommentAnonymous(false);
    setCommentReplyTo(null);
    setExpandedComments(new Set());
    setCommentFocused(false);
  };

  const handleFollowPress = () => {
    if (!followId) return;
    if (!isFollowing) toggleFollow(followId);
    setShowNotifPrompt(true);
  };

  const handleUnfollow = () => {
    if (!followId) return;
    if (isFollowing) toggleFollow(followId);
  };

  const submitComment = async () => {
    const text = commentDraft.trim();
    if (!text || !commentPostId || !channel) return;
    if (privateReplyTo) {
      try {
        const { chat_id, chat } = await createChat(privateReplyTo.userId);
        upsertChat(chat);
        await ensureKeysPublished();
        const payload = await encryptForPeerOrFail(privateReplyTo.userId, text, {
          peerUsername: chat.peer_username,
        });
        await apiSendMessage(chat_id, payload, 'text');
        setCommentDraft('');
        setPrivateReplyTo(null);
        appAlert(t('channel.reply_private'), t('stories.private_reply_sent'));
      } catch {
        appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
      }
      return;
    }
    if (commentEditing) {
      const editingId = commentEditing.id;
      setCommentDraft('');
      setCommentEditing(null);
      const ok = await editCommentOnPost(channel.id, commentPostId, editingId, text);
      if (!ok) appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
      return;
    }
    const replyTo = commentReplyTo;
    // Replies are saved like comments, under their parent (#553). The store
    // updates the post, and the screen follows it.
    addCommentToPost(channel.id, commentPostId, text, commentAnonymous, myName, replyTo?.id);
    if (replyTo) {
      setExpandedComments((prev) => new Set(prev).add(replyTo.id));
    } else {
      setTimeout(() => commentScrollRef.current?.scrollToEnd({ animated: true }), 120);
    }
    setCommentDraft('');
    setCommentAnonymous(false);
    setCommentReplyTo(null);
  };

  const toggleCommentReaction = (commentId: string, emoji: string) => {
    if (!commentPostId) return;
    let nextForApi: string[] | undefined;
    const flip = (c: ChannelComment): ChannelComment => {
      if (c.id === commentId) {
        const current = c.myReactions ?? [];
        const next = current.includes(emoji)
          ? current.filter((item) => item !== emoji)
          : current.length >= MAX_REACTIONS_PER_ITEM
            ? current
            : [...current, emoji];
        if (next === current || (next.length === current.length && next.every((item, i) => item === current[i]))) return c;
        nextForApi = next;
        return { ...c, myReactions: next, reactions: [...(c.reactions ?? [])] };
      }
      return c.replies ? { ...c, replies: c.replies.map(flip) } : c;
    };
    updateStorePost(followId, commentPostId, (post) => ({
      ...post,
      comments: (post.comments ?? []).map(flip),
    }));
    if (nextForApi) void setCommentReactions(commentId, nextForApi);
  };

  const toggleReplies = (commentId: string) => {
    setExpandedComments((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
  };

  const openEditComment = (comment: ChannelComment) => {
    setPrivateReplyTo(null);
    setCommentReplyTo(null);
    setCommentEditing({ id: comment.id });
    setCommentDraft(comment.text);
    setTimeout(() => commentInputRef.current?.focus(), 80);
  };

  const openReplyTo = (target: { id: string; author: string }) => {
    setCommentEditing(null);
    setPrivateReplyTo(null);
    setCommentReplyTo(target);
    setTimeout(() => commentInputRef.current?.focus(), 80);
  };

  const openPrivateReplyTo = (target: { userId: string; author: string }) => {
    setCommentEditing(null);
    setCommentReplyTo(null);
    setPrivateReplyTo(target);
    setTimeout(() => commentInputRef.current?.focus(), 80);
  };

  // ── Mentions (#374) ──
  const [channelMembers, setChannelMembers] = useState<Mentionable[]>([]);
  const [commentCursor, setCommentCursor] = useState<number | null>(null);
  const [postCursor, setPostCursor] = useState<number | null>(null);
  const [sheetPerson, setSheetPerson] = useState<Mentionable | null>(null);
  const channelId = channel?.id;
  useEffect(() => {
    if (!channelId) return;
    let live = true;
    listChannelMembers(channelId)
      .then((list) => {
        if (!live) return;
        setChannelMembers(
          list.map((m) => ({
            id: m.user_id,
            name: m.display_name || m.username,
            username: m.username.replace(/^@/, ''),
            avatarUri: m.avatar_uri,
            role: m.role,
          })),
        );
      })
      // Someone who only follows may not list members: mentions just stay plain.
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [channelId]);
  // The channel's team, plus whoever commented on the open post: followers
  // are not members, but someone who commented can be answered by name.
  const mentionPeople = useMemo(() => {
    const byId = new Map(channelMembers.map((m) => [m.id, m]));
    const walk = (list: ChannelComment[]) => {
      for (const c of list) {
        if (c.authorId && c.authorUsername && !byId.has(c.authorId)) {
          byId.set(c.authorId, { id: c.authorId, name: c.authorName || c.authorUsername, username: c.authorUsername });
        }
        walk(c.replies ?? []);
      }
    };
    walk(commentPost?.comments ?? []);
    return [...byId.values()];
  }, [channelMembers, commentPost?.comments]);
  const mentionCandidates = mentionPeople.filter((m) => m.id !== meId);
  const commentMention = activeMention(commentDraft, commentCursor ?? commentDraft.length);
  const commentMatches = commentMention ? matchMentionables(mentionCandidates, commentMention.query) : [];
  const postMention = activeMention(postDraft, postCursor ?? postDraft.length);
  const postMatches = postMention ? matchMentionables(mentionCandidates, postMention.query) : [];
  const mentionCtx = useMemo(
    () => ({
      usernames: mentionPeople.map((m) => m.username),
      onPress: (username: string) => {
        const person = mentionPeople.find((m) => m.username.toLowerCase() === username.toLowerCase());
        if (person) setSheetPerson(person);
      },
    }),
    [mentionPeople],
  );
  const myChannelRole = channelMembers.find((m) => m.id === meId)?.role ?? (channel?.role === 'none' ? undefined : channel?.role);
  const sheetActions: MemberAction[] = sheetPerson
    ? memberActions({ kind: 'channel', myRole: myChannelRole, myId: meId, target: sheetPerson })
    : [];
  const runMemberAction = (action: MemberAction) => {
    const person = sheetPerson;
    if (!person || !channelId) return;
    setSheetPerson(null);
    const failed = () => appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
    const reload = () =>
      listChannelMembers(channelId)
        .then((list) => setChannelMembers(list.map((m) => ({ id: m.user_id, name: m.display_name || m.username, username: m.username.replace(/^@/, ''), avatarUri: m.avatar_uri, role: m.role }))))
        .catch(() => {});
    if (action === 'remove') {
      appAlert(t('mentions.remove_title', { name: person.name }), t('mentions.remove_body'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('mentions.action_remove'), style: 'destructive', onPress: () => void removeChannelMember(channelId, person.id).then(reload).catch(failed) },
      ]);
      return;
    }
    const role = action === 'make_admin' ? 'admin' : action === 'make_publisher' ? 'publisher' : 'member';
    void setChannelMemberRole(channelId, person.id, role).then(reload).catch(failed);
  };
  const messagePerson = (person: Mentionable) => {
    setSheetPerson(null);
    createChat(person.id)
      .then((res) => {
        // The new chat has to be in the store first, or it opens titled "Chat".
        upsertChat(res.chat);
        router.push(`/chat/${res.chat_id}`);
      })
      .catch(() => appAlert(t('chats.action_failed_title'), t('chats.action_failed_body')));
  };

  // ── The posts, as the messages of any chat ──
  const team = useMemo<Team>(
    () => new Map(channelMembers.map((m) => [m.id, { name: m.name, avatar: m.avatarUri }])),
    [channelMembers],
  );
  const here = useMemo(() => landed(posts, waiting, meId), [posts, waiting, meId]);
  const left = useMemo(() => {
    const gone = new Set(here.values());
    return waiting.filter((w) => !gone.has(w.id));
  }, [waiting, here]);
  const files = useMemo(() => new Map(sent.flatMap((s) => (s.file ? [[s.id, s.file] as const] : []))), [sent]);
  const usernames = mentionCtx.usernames;
  const bubbles = useMemo(
    () =>
      groupThread(
        postBubbles(visiblePosts, postQuery.trim() ? [] : left, {
          me: meId,
          channel: followId,
          team,
          usernames,
          rows: here.size > 0 ? new Map([...rows, ...here]) : rows,
          files,
        }),
      ),
    [visiblePosts, postQuery, left, meId, followId, team, usernames, rows, here, files],
  );
  const byId = useMemo(() => new Map(posts.map((p) => [p.id, p])), [posts]);
  const reactOk = channel?.settings?.reactionsEnabled !== false;
  const commentsOk = channel?.settings?.commentsEnabled !== false;

  const publish = (post: { text: string; type: 'text' | 'image' | 'video' | 'live' | 'voice'; file?: PostOnItsWay['file'] }, apps: string[]) => {
    publishInChannel(followId, { ...post, apps });
    toLatest();
  };

  const sendDraft = () => {
    const text = postDraft.trim();
    if (editingPost) {
      if (text || editingPost.mediaUri) void saveEdited(editingPost, text);
      return;
    }
    if (!text) return;
    publish({ text, type: 'text' }, also.chosen);
    setPostDraft('');
  };

  const openPicked = async (asset: ImagePicker.ImagePickerAsset) => {
    try {
      const ready = await preparePicked(asset);
      setAttaching(false);
      setPickedCaption('');
      setPicked({
        uri: ready.uri,
        type: ready.type === 'video' ? 'video' : 'image',
        moving: !!ready.gif,
        mime: ready.mimeType ?? undefined,
        width: ready.width,
        height: ready.height,
        durationMs: ready.duration ? Math.round(ready.duration) : undefined,
      });
    } catch (err) {
      if (err instanceof GifTooBig) appAlert(t('gifs.too_big_title'), t('gifs.too_big_body'));
      else appAlert(t('chats.action_failed_title'), t('stickers.create_failed_unreadable'));
    }
  };
  const fromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 1 });
    if (!result.canceled && result.assets[0]) await openPicked(result.assets[0]);
  };
  const fromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return fromLibrary();
    try {
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images', 'videos'], quality: 0.8, videoMaxDuration: 60 });
      if (!result.canceled && result.assets[0]) await openPicked(result.assets[0]);
    } catch {
      // No camera on this device.
      await fromLibrary();
    }
  };
  const mediaReady = (result: EditorResult) => {
    const was = picked;
    const apps = also.chosen;
    setPicked(null);
    if (!was) return;
    publish(
      {
        text: result.caption,
        type: result.type,
        file: {
          uri: result.uri,
          mime: result.edited || result.type === 'video' ? result.mime : was.mime ?? result.mime,
          ...(result.edited ? {} : { width: was.width, height: was.height }),
          durationMs: was.durationMs,
          wear: result.type === 'video' ? result.wear : undefined,
        },
      },
      apps,
    );
  };

  const attach = (what: 'gallery' | 'game' | 'live' | 'voice') => {
    if (what === 'gallery') return void fromLibrary();
    setAttaching(false);
    const text = postDraft.trim();
    if (what === 'game') {
      if (!meId) return;
      void publishChannelPost(followId, {
        text: text || t('channel_post.default_game'),
        type: 'game',
        gameKind: 'two_truths',
        gamePayload: { kind: 'game', game: GAME_ID, action: 'start', seed: newSeed(), maxRounds: MAX_ROUNDS, playerId: meId, playerIds: [meId] },
      }).then(() => setPostDraft(''), mutationFailed);
      return;
    }
    // The post is the announcement; the next screen is the broadcast.
    publish({ text: text || t(what === 'live' ? 'channel_post.default_live' : 'channel_post.default_voice'), type: what }, []);
    setPostDraft('');
    router.push(`/live/setup?channel=${followId}&title=${encodeURIComponent(text)}`);
  };

  // Stable, so a bubble is only drawn again when something on it changes.
  const onReact = useStableCallback(reactToPost);
  const onOpenMenu = useStableCallback((target: MenuTarget) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setMenu(target);
  });
  const onOpenMedia = useStableCallback((msg: ThreadMessage) => {
    const post = byId.get(msg.id);
    if (post) openMediaViewer(post);
  });
  const onComments = useStableCallback(openCommentSheet);
  const onForward = useStableCallback((postId: string) => setForwardPost(byId.get(postId) ?? null));
  const onSwipe = useStableCallback((msg: ThreadMessage) => openCommentSheet(msg.id));
  const onRetry = useStableCallback((postId: string) => retryPost(followId, postId));
  const onLink = useStableCallback((url: string) => void openInApp(url));
  const onMention = useStableCallback((username: string) => mentionCtx.onPress(username));
  const onSender = useStableCallback((userId: string) => {
    const person = mentionPeople.find((m) => m.id === userId);
    if (person) setSheetPerson(person);
  });
  const onGame = useStableCallback(() => setGameOpen(true));

  const partsOf = useCallback(
    (msg: ThreadMessage) => {
      const post = byId.get(msg.id);
      if (!post) return undefined;
      return {
        card:
          post.type === 'game' ? (
            <GameCard post={post} mine={msg.fromMe} onOpen={onGame} />
          ) : post.type === 'live' || post.type === 'voice' ? (
            <LiveCard post={post} channelId={followId} mine={msg.fromMe} />
          ) : undefined,
        foot: (
          <PostFoot
            count={post.commentCount ?? countComments(post.comments ?? [])}
            mine={msg.fromMe}
            onComments={commentsOk ? () => onComments(post.id) : undefined}
            onForward={() => onForward(post.id)}
          />
        ),
      };
    },
    [byId, followId, commentsOk, onGame, onComments, onForward],
  );
  const query = postQuery.trim();
  const draw = useCallback(
    (msg: ThreadMessage) => {
      const post = byId.get(msg.id);
      return (
        <ThreadBubble
          msg={msg}
          parts={partsOf(msg)}
          named={team.size > 1}
          wide
          query={query}
          reactions={post ? pillsOf(post) : undefined}
          onReact={onReact}
          onReply={post && commentsOk ? onSwipe : undefined}
          onOpenMenu={onOpenMenu}
          onOpenMedia={onOpenMedia}
          onRetry={onRetry}
          onLinkPress={onLink}
          onMentionPress={onMention}
          onSenderPress={team.size > 1 ? onSender : undefined}
          flash={flash === msg.id}
        />
      );
    },
    [byId, partsOf, team, query, commentsOk, flash, onReact, onSwipe, onOpenMenu, onOpenMedia, onRetry, onLink, onMention, onSender],
  );

  const menuPost = menu ? byId.get(menu.msg.id) : undefined;
  const menuItems: MenuItem[] = menu
    ? [
        { show: !!menuPost && commentsOk, label: t('channel.comment'), icon: 'chatbubble-ellipses-outline', onPress: () => openCommentSheet(menu.msg.id), after: true },
        { show: !!menuPost, label: t('chat.forward'), icon: 'arrow-redo-outline', onPress: () => onForward(menu.msg.id), after: true },
        {
          show: !!menu.msg.text.trim(),
          label: t('chat.copy'),
          icon: 'copy-outline',
          onPress: () => {
            void Clipboard.setStringAsync(menu.msg.text);
          },
        },
        { show: menu.msg.status === 'failed', label: t('chat.retry_send'), icon: 'refresh-outline', onPress: () => retryPost(followId, menu.msg.id) },
        {
          show: !!menuPost && publishOk && canMutatePost(menuPost),
          label: t('channel.edit_post'),
          icon: 'create-outline',
          onPress: () => menuPost && editPost(menuPost),
          after: true,
        },
        {
          show: !!menuPost && canMutatePost(menuPost),
          label: t('channel.delete_post'),
          icon: 'trash-outline',
          onPress: () => menuPost && confirmDeletePost(menuPost),
          after: true,
          destructive: true,
        },
        { show: menu.msg.status === 'failed', label: t('channel.delete_post'), icon: 'trash-outline', onPress: () => dropPost(followId, [menu.msg.id]), destructive: true },
      ]
    : [];

  if (!channel) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
        <ScreenBackdrop />
        <Text style={[styles.fallback, { color: colors.text }]}>{t('channel.not_found')}</Text>
      </SafeAreaView>
    );
  }

  return (
    <MentionContext.Provider value={mentionCtx}>
    <>
      <ThreadView
        listRef={listRef}
        messages={bubbles}
        draw={draw}
        onLatest={toLatest}
        wide
        viewabilityConfig={viewabilityConfig}
        onViewableItemsChanged={onViewableItemsChanged}
        // Rows have no fixed height, so a far jump lands short first: get close
        // by the average row, then aim again once they are built.
        onScrollToIndexFailed={(info) => {
          listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: true });
          setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, viewPosition: 0.4, animated: true }), 250);
        }}
        header={
          searchOpen ? (
            <View style={[threadStyles.header, { borderBottomColor: colors.divider }]}>
              <Pressable
                onPress={() => {
                  setPostQuery('');
                  setSearchOpen(false);
                }}
                hitSlop={12}
                style={({ pressed }) => [threadStyles.backBtn, pressed && threadStyles.iconBtnPressed]}
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
              >
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
              <View style={[styles.postSearch, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name="search" size={16} color={colors.textMuted} />
                <TextInput
                  value={postQuery}
                  onChangeText={setPostQuery}
                  autoFocus
                  placeholder={t('channel.search_posts')}
                  placeholderTextColor={colors.textMuted}
                  style={[styles.postSearchInput, { color: colors.text }]}
                />
              </View>
            </View>
          ) : (
            <ThreadHeader
              avatar={
                <ChannelLogo
                  url={channel.avatarUri}
                  name={channel.name}
                  handle={channel.handle}
                  size={40}
                />
              }
              name={channel.name}
              badge={
                <>
                  <VerificationBadge kind={badgeKind(channel)} size={15} interactive={false} />
                  {isFollowing && !notifEnabled ? <Ionicons name="volume-mute" size={14} color={bar.soft} /> : null}
                </>
              }
              status={t('channel.members', { count: formatCount(channel.members) })}
              onPeer={() => router.push(`/channel-info/${channel.id}`)}
              peerLabel={`${channel.name}. ${t('channel.info_title')}`}
            >
              {manageOk ? (
                <HeaderAction icon="settings-outline" label={t('channel_settings.title')} onPress={() => router.push(`/channel/settings/${channel.id}`)} />
              ) : null}
              <HeaderAction icon="ellipsis-vertical" label={t('common.more')} onPress={() => setShowMoreMenu(true)} />
            </ThreadHeader>
          )
        }
        first={query ? null : <ChannelIntro channel={channel} />}
        empty={
          query && bubbles.length === 0 ? (
            // There is no search on the server: what is not loaded is not
            // looked at, and it is said instead of implying the post is gone.
            <EmptyState icon="search-outline" title={t('chat.search_empty_title')} description={t('channel.search_scope')} />
          ) : null
        }
        bar={
          publishOk ? (
            <ThreadComposer
              inputRef={fieldRef}
              value={postDraft}
              onChange={setPostDraft}
              onCursor={setPostCursor}
              onSend={sendDraft}
              ready={!!postDraft.trim() || !!editingPost?.mediaUri}
              placeholder={t('channel.write')}
              onAttach={editingPost ? undefined : () => setAttaching((on) => !on)}
              attaching={attaching}
              onCamera={editingPost ? undefined : () => void fromCamera()}
              editing={editingPost ? leaveEditing : undefined}
              above={
                postMention && postMatches.length ? (
                  <MentionPopover
                    people={postMatches}
                    onPick={(p) => {
                      setPostDraft(insertMention(postDraft, postMention, p.username));
                      setPostCursor(null);
                    }}
                  />
                ) : attaching ? (
                  <AttachTiles
                    tiles={[
                      { key: 'gallery', icon: 'images', label: t('channel_post.gallery'), color: '#EC4899' },
                      { key: 'live', icon: 'radio', label: t('channel_post.kind_live'), color: colors.danger },
                      { key: 'voice', icon: 'mic', label: t('channel_post.kind_voice'), color: '#8B5CF6' },
                      { key: 'game', icon: 'game-controller', label: t('channel_post.kind_game'), color: '#22C55E' },
                    ]}
                    onPick={attach}
                  />
                ) : also.apps.length > 0 && postDraft.trim() && !editingPost ? (
                  <View style={styles.also}>
                    <Frost color={chat.inputBg || colors.surface} dark={isDark} />
                    <AlsoToChips to={also} />
                  </View>
                ) : null
              }
            />
          ) : (
            <View style={styles.followBar}>
              <Pressable
                onPress={isFollowing ? () => setNotifEnabled(!notifEnabled) : handleFollowPress}
                style={({ pressed }) => [styles.followWide, !isFollowing && { backgroundColor: colors.primary }, pressed && { opacity: 0.8 }]}
                accessibilityRole="button"
              >
                {isFollowing ? <Frost color={chat.inputBg || colors.surface} dark={isDark} /> : null}
                <Ionicons
                  name={!isFollowing ? 'add' : notifEnabled ? 'notifications-off-outline' : 'notifications-outline'}
                  size={20}
                  color={isFollowing ? colors.text : colors.onPrimary}
                />
                <Text style={[Typography.bodyStrong, { color: isFollowing ? colors.text : colors.onPrimary }]}>
                  {!isFollowing ? t('discover.follow') : t(notifEnabled ? 'channel.notif_turn_off' : 'channel.notif_turn_on')}
                </Text>
              </Pressable>
            </View>
          )
        }
      />

      {menu ? (
        <ThreadMenu
          target={menu}
          parts={partsOf(menu.msg)}
          items={menuItems}
          reactions={menuPost ? pillsOf(menuPost) : undefined}
          onReact={menuPost && reactOk ? (emoji) => reactToPost(menuPost.id, emoji) : undefined}
          onClose={() => setMenu(null)}
          named={team.size > 1}
          wide
        />
      ) : null}

      {picked ? (
        <MediaEditor
          asset={picked}
          mode="send"
          limits={false}
          onCaption={setPickedCaption}
          extra={also.apps.length > 0 ? <AlsoToChips to={also} /> : null}
          onCancel={() => setPicked(null)}
          onDone={mediaReady}
        />
      ) : null}

      {/* ── Comment sheet ───────────────────────────────────────────────── */}
      <SheetModal
        visible={!!commentPost}
        onRequestClose={closeCommentSheet}
        statusBarTranslucent
      >
        <View style={styles.commentOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeCommentSheet} />
          <KeyboardAvoidingView
            behavior="padding"
            keyboardVerticalOffset={0}
            style={styles.commentKav}
          >
            <View
              style={[
                styles.commentSheet,
                {
                  borderColor: colors.border,
                  // Cap height so the sheet sits on the bottom edge; keyboard pushes it up.
                  maxHeight: screenHeight * (commentFocused ? 0.92 : 0.78),
                },
              ]}
            >
              <SheetGlass color={colors.surfaceElevated} />
              <View style={styles.dragHandle}>
                <View style={[styles.dragHandleBar, { backgroundColor: colors.border }]} />
              </View>

              {/* Header — compact */}
              <View style={[styles.commentSheetHeader, { borderBottomColor: colors.divider }]}>
                <View style={styles.commentSheetHeaderLeft}>
                  <Text style={[styles.commentSheetTitle, { color: colors.text }]}>
                    {t('channel.comments')}
                  </Text>
                  <Text style={[styles.commentSheetCount, { color: colors.textSecondary }]}>
                    {countComments(comments)}
                  </Text>
                </View>
                <Pressable
                  onPress={closeCommentSheet}
                  hitSlop={12}
                  style={[styles.commentCloseBtn, { backgroundColor: colors.surfaceMuted }]}
                >
                  <Ionicons name="close" size={18} color={colors.text} />
                </Pressable>
              </View>

              {/* Post context — hide while typing to free vertical space */}
              {commentPost && !commentFocused ? (
                <View
                  style={[
                    styles.postContext,
                    {
                      backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : colors.surfaceMuted,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Ionicons name="document-text-outline" size={13} color={colors.textMuted} />
                  <Text
                    style={[styles.postContextText, { color: colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {commentPost.text}
                  </Text>
                </View>
              ) : null}

              <SheetScroll
                ref={commentScrollRef}
                style={styles.commentScroll}
                contentContainerStyle={
                  comments.length === 0
                    ? styles.commentScrollEmpty
                    : styles.commentScrollContent
                }
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode={DRAG_AWAY}
              >
                {comments.length ? (
                  comments.map((comment) => (
                    <CommentRow
                      key={comment.id}
                      comment={comment}
                      expanded={expandedComments.has(comment.id)}
                      onReply={openReplyTo}
                      onPrivateReply={openPrivateReplyTo}
                      onReact={toggleCommentReaction}
                      onToggleReplies={toggleReplies}
                      meId={meId}
                      onEdit={openEditComment}
                    />
                  ))
                ) : (
                  <View style={styles.commentEmpty}>
                    <View
                      style={[
                        styles.commentEmptyOrb,
                        { backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : colors.surfaceMuted },
                      ]}
                    >
                      <Ionicons name="chatbubble-ellipses-outline" size={28} color={colors.primary} />
                    </View>
                    <Text style={[styles.commentEmptyTitle, { color: colors.text }]}>
                      {t('channel.no_comments')}
                    </Text>
                    <Text style={[styles.commentEmptyHint, { color: colors.textSecondary }]}>
                      {t('channel.comment_approval_hint')}
                    </Text>
                  </View>
                )}
              </SheetScroll>

              {/* Bottom dock — hugs the screen bottom; only safe-area when keyboard is closed */}
              <View
                style={[
                  styles.composerDock,
                  {
                    // Inside the sheet's glass under Liquid; its own surface otherwise.
                    backgroundColor: isLiquidLayout(layout) ? 'transparent' : colors.surface,
                    borderTopColor: colors.divider,
                    paddingBottom: commentFocused
                      ? Spacing.sm
                      : Math.max(insets.bottom, Spacing.sm),
                  },
                ]}
              >
                {/* Emojis only when not typing — avoids pushing the input up */}
                {!commentFocused ? (
                  <SheetScroll
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.emojiBarScroll}
                    keyboardShouldPersistTaps="handled"
                  >
                    {COMMENT_EMOJIS.map((emoji) => (
                      <Pressable
                        key={emoji}
                        onPress={() => {
                          setCommentDraft((d) => d + emoji);
                          commentInputRef.current?.focus();
                        }}
                        style={[
                          styles.emojiBarBtn,
                          {
                            backgroundColor: isDark
                              ? 'rgba(255,255,255,0.07)'
                              : colors.surfaceMuted,
                            borderColor: colors.border,
                          },
                        ]}
                      >
                        <Text style={styles.emojiBarText}>{emoji}</Text>
                      </Pressable>
                    ))}
                  </SheetScroll>
                ) : null}

                {commentReplyTo || privateReplyTo || commentEditing ? (
                  <View
                    style={[
                      styles.replyingBar,
                      {
                        backgroundColor: isDark ? 'rgba(79, 70, 229,0.12)' : `${colors.primary}12`,
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <Ionicons
                      name={commentEditing ? 'create-outline' : privateReplyTo ? 'lock-closed' : 'return-down-forward'}
                      size={14}
                      color={colors.primary}
                    />
                    <Text style={[styles.replyingText, { color: colors.text }]} numberOfLines={1}>
                      {commentEditing
                        ? t('channel.editing_comment')
                        : privateReplyTo
                          ? `${t('channel.reply_private')} · ${privateReplyTo.author}`
                          : t('channel.replying_to', { name: commentReplyTo?.author ?? '' })}
                    </Text>
                    <Pressable
                      onPress={() => {
                        if (commentEditing) setCommentDraft('');
                        setCommentEditing(null);
                        setCommentReplyTo(null);
                        setPrivateReplyTo(null);
                      }}
                      hitSlop={8}
                    >
                      <Ionicons name="close-circle" size={18} color={colors.textMuted} />
                    </Pressable>
                  </View>
                ) : null}

                {/* Identity chips only when dock is expanded */}
                {!commentFocused ? (
                  <View style={styles.identityRow}>
                    <Pressable
                      onPress={() => setCommentAnonymous(false)}
                      style={[
                        styles.identityChip,
                        {
                          borderColor: !commentAnonymous ? colors.primary : colors.border,
                          backgroundColor: !commentAnonymous
                            ? `${colors.primary}14`
                            : 'transparent',
                        },
                      ]}
                    >
                      <View style={[styles.identityDot, { backgroundColor: colors.primary }]}>
                        <Text style={styles.identityDotText}>
                          {myName.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.identityLabel,
                          { color: !commentAnonymous ? colors.primary : colors.textSecondary },
                        ]}
                      >
                        {myName.split(' ')[0]}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => setCommentAnonymous(true)}
                      style={[
                        styles.identityChip,
                        {
                          borderColor: commentAnonymous ? colors.primary : colors.border,
                          backgroundColor: commentAnonymous
                            ? `${colors.primary}14`
                            : 'transparent',
                        },
                      ]}
                    >
                      <View style={[styles.identityDot, { backgroundColor: colors.surfaceMuted }]}>
                        <Ionicons name="eye-off" size={12} color={colors.textMuted} />
                      </View>
                      <Text
                        style={[
                          styles.identityLabel,
                          { color: commentAnonymous ? colors.primary : colors.textSecondary },
                        ]}
                      >
                        {t('channel.anonymous')}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {commentMention && commentMatches.length ? (
                  <MentionPopover
                    people={commentMatches}
                    onPick={(p) => {
                      setCommentDraft(insertMention(commentDraft, commentMention, p.username));
                      setCommentCursor(null);
                    }}
                  />
                ) : null}

                <View style={styles.composer} {...KEEP_KEYBOARD}>
                  <Pressable
                    onPress={() => {
                      // Quick toggle identity while typing
                      if (commentFocused) setCommentAnonymous((v) => !v);
                    }}
                    style={[
                      styles.composerAvatar,
                      {
                        backgroundColor: commentAnonymous
                          ? colors.surfaceMuted
                          : `${colors.primary}22`,
                      },
                    ]}
                  >
                    {commentAnonymous ? (
                      <Ionicons name="eye-off" size={15} color={colors.textMuted} />
                    ) : (
                      <Text style={[styles.composerAvatarText, { color: colors.primary }]}>
                        {myName.charAt(0).toUpperCase()}
                      </Text>
                    )}
                  </Pressable>
                  <View
                    style={[
                      styles.composerInputWrap,
                      {
                        backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : colors.surfaceMuted,
                        borderColor: commentFocused ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <TextInput
                      ref={commentInputRef}
                      value={commentDraft}
                      onChangeText={setCommentDraft}
                      onSelectionChange={(e) => setCommentCursor(e.nativeEvent.selection.end)}
                      onFocus={() => setCommentFocused(true)}
                      onBlur={() => setCommentFocused(false)}
                      placeholder={t('channel.comment_placeholder')}
                      placeholderTextColor={colors.textMuted}
                      style={[styles.composerInput, { color: colors.text }]}
                      multiline
                      maxLength={500}
                      textAlignVertical="center"
                    />
                  </View>
                  <Pressable
                    onPress={submitComment}
                    disabled={!commentDraft.trim()}
                    style={({ pressed }) => [
                      styles.composerSend,
                      {
                        backgroundColor: commentDraft.trim()
                          ? colors.primary
                          : colors.surfaceMuted,
                      },
                      pressed && commentDraft.trim() && { opacity: 0.88 },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={t('channel.comment_post')}
                  >
                    <Ionicons
                      name="send"
                      size={16}
                      color={commentDraft.trim() ? colors.onPrimary : colors.textMuted}
                    />
                  </Pressable>
                </View>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </SheetModal>

      {/* Notification prompt */}
      <Modal
        transparent
        animationType="fade"
        visible={showNotifPrompt}
        onRequestClose={() => setShowNotifPrompt(false)}
      >
        <View style={styles.dimOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowNotifPrompt(false)} />
          <View style={[styles.promptCard, { borderColor: colors.border }]}>
            <SheetGlass color={colors.surface} />
            <View style={[styles.promptIcon, { backgroundColor: colors.surfaceMuted }]}>
              <Ionicons name="notifications-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.promptTitle, { color: colors.text }]}>
              {t('channel.notif_title')}
            </Text>
            <Text style={[styles.promptBody, { color: colors.textSecondary }]}>
              {t('channel.notif_body')}
            </Text>
            <View style={styles.promptActions}>
              <Pressable
                onPress={() => { setNotifEnabled(false); setShowNotifPrompt(false); }}
                style={({ pressed }) => [styles.promptBtn, { borderColor: colors.border }, pressed && { opacity: 0.8 }]}
              >
                <Text style={[styles.promptBtnText, { color: colors.text }]}>{t('channel.notif_off')}</Text>
              </Pressable>
              <Pressable
                onPress={() => { setNotifEnabled(true); setShowNotifPrompt(false); }}
                style={({ pressed }) => [
                  styles.promptBtn,
                  { backgroundColor: colors.primary, borderColor: colors.primary },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text style={[styles.promptBtnText, { color: colors.onPrimary }]}>{t('channel.notif_on')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ActionSheet
        visible={showMoreMenu}
        title={channel.name}
        onClose={() => setShowMoreMenu(false)}
        onPick={(key) => {
          setShowMoreMenu(false);
          if (key === 'search') setSearchOpen(true);
          if (key === 'info') router.push(`/channel-info/${channel.id}`);
          if (key === 'settings') router.push(`/channel/settings/${channel.id}`);
          if (key === 'notify') setNotifEnabled(!notifEnabled);
          if (key === 'unfollow') handleUnfollow();
          // Our own link: it opens this channel in the app, never a browser (#349).
          if (key === 'link') {
            void Clipboard.setStringAsync(officialLinkUrl({ type: 'channel', id: channel.id })).then(() =>
              showToast(t('channel.link_copied'), 'success'),
            );
          }
        }}
        actions={[
          { key: 'info', icon: 'information-circle-outline', label: t('channel.info_title') },
          { key: 'search', icon: 'search-outline', label: t('channel.search_posts') },
          { key: 'link', icon: 'link-outline', label: t('channel.copy_link') },
          ...(isFollowing
            ? [
                {
                  key: 'notify' as const,
                  icon: notifEnabled ? ('notifications-off-outline' as const) : ('notifications-outline' as const),
                  label: t(notifEnabled ? 'channel.notif_turn_off' : 'channel.notif_turn_on'),
                },
              ]
            : []),
          ...(manageOk ? [{ key: 'settings' as const, icon: 'settings-outline' as const, label: t('channel_settings.title') }] : []),
          ...(isFollowing ? [{ key: 'unfollow' as const, icon: 'exit-outline' as const, label: t('channel.unfollow'), danger: true }] : []),
        ]}
      />

      {gameOpen ? (
        <GameRoom
          visible
          onClose={() => setGameOpen(false)}
          players={gamePlayers}
          payloads={gamePayloads}
          meId={meId ?? null}
          canPlay={publishOk}
          onSend={(payload) => {
            if (channel) {
              void publishChannelPost(channel.id, {
                text: '',
                type: 'game',
                gameKind: 'two_truths',
                gamePayload: payload,
              }).catch(mutationFailed);
            }
          }}
          chat={[]}
          onSendText={(text) => {
            publishInChannel(channel.id, { text, type: 'text', apps: [] });
          }}
          onShareScore={
            publishOk
              ? (text) => {
                  publishInChannel(channel.id, { text, type: 'text', apps: [] });
                }
              : undefined
          }
        />
      ) : null}

      <ForwardPicker
        count={forwardPost ? 1 : 0}
        onClose={() => setForwardPost(null)}
        onPick={(destId) => void forwardToChats([destId])}
        onPickMany={(ids) => void forwardToChats(ids)}
        onPickStory={forwardPostToStory}
      />

      {viewerAt != null ? (
        <MediaViewer
          items={viewerItems}
          startIndex={viewerAt}
          onClose={() => setViewerAt(null)}
          // A post is answered in its comments.
          onReply={
            commentsOk
              ? (postId) => {
                  setViewerAt(null);
                  openCommentSheet(postId);
                }
              : undefined
          }
          onForward={(postId) => {
            const post = orderedPosts.find((p) => p.id === postId);
            setViewerAt(null);
            if (post) setForwardPost(post);
          }}
        />
      ) : null}

      <MemberSheet
        person={sheetPerson}
        isMe={!!sheetPerson && sheetPerson.id === meId}
        actions={sheetActions}
        onMessage={sheetPerson ? () => messagePerson(sheetPerson) : undefined}
        onAction={runMemberAction}
        onClose={() => setSheetPerson(null)}
      />
    </>
    </MentionContext.Provider>
  );
}

// ── Comment row — TikTok style, with threaded replies ───────────────────────────
function CommentRow({
  comment,
  expanded,
  isReply,
  parentId,
  onReply,
  onPrivateReply,
  onReact,
  onToggleReplies,
  meId,
  onEdit,
}: {
  comment: ChannelComment;
  expanded?: boolean;
  isReply?: boolean;
  parentId?: string;
  onReply: (target: { id: string; author: string }) => void;
  onPrivateReply: (target: { userId: string; author: string }) => void;
  onReact: (id: string, emoji: string) => void;
  onToggleReplies?: (id: string) => void;
  meId?: string;
  onEdit?: (comment: ChannelComment) => void;
}) {
  const { colors } = useTheme();
  const mentions = useContext(MentionContext);
  const isAnon = comment.anonymous;
  // Only the author, and only a named comment the server has saved (#555).
  const canEdit = !!onEdit && !isAnon && !comment.pending && !!meId && comment.authorId === meId;
  const author = isAnon ? t('channel.anonymous') : comment.authorName || t('channel.anonymous');
  const initial = isAnon ? '?' : author.charAt(0).toUpperCase();
  const likes = comment.likes ?? 0;
  const replies = comment.replies ?? [];
  const [reactionOpen, setReactionOpen] = useState(false);

  const pop = useSharedValue(1);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  const handleLike = () => {
    pop.value = withSequence(
      withTiming(1.4, { duration: 110 }),
      withSpring(1, { damping: 6, stiffness: 220 }),
    );
    setReactionOpen(true);
  };

  const handleReply = () => {
    onReply({ id: isReply ? parentId ?? comment.id : comment.id, author });
  };

  return (
    <View
      style={[
        styles.commentRow,
        isReply && styles.commentRowReply,
        comment.pending && styles.commentPendingRow,
      ]}
    >
      <View
        style={[
          styles.commentAvatar,
          isReply && styles.commentAvatarSmall,
          {
            backgroundColor: isAnon ? colors.surfaceMuted : `${colors.primary}22`,
            borderColor: isAnon ? colors.border : `${colors.primary}33`,
          },
        ]}
      >
        {isAnon ? (
          <Ionicons name="eye-off" size={isReply ? 12 : 15} color={colors.textMuted} />
        ) : (
          <Text
            style={[
              isReply ? styles.commentAvatarTextSmall : styles.commentAvatarText,
              { color: colors.primary },
            ]}
          >
            {initial}
          </Text>
        )}
      </View>

      <View style={styles.commentBody}>
        <View
          style={[
            styles.commentBubble,
            {
              backgroundColor: isAnon
                ? colors.surfaceMuted
                : `${colors.primary}0C`,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.commentAuthorRow}>
            <Text style={[styles.commentAuthorText, { color: colors.text }]}>{author}</Text>
            {isAnon ? (
              <View style={[styles.anonTag, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={[styles.anonTagText, { color: colors.textMuted }]}>
                  {t('channel.anonymous')}
                </Text>
              </View>
            ) : null}
            {comment.pending ? (
              <View style={[styles.pendingTag, { backgroundColor: `${colors.warning}22` }]}>
                <Text style={[styles.pendingTagText, { color: colors.warning }]}>
                  {t('channel.pending_approval')}
                </Text>
              </View>
            ) : null}
          </View>
          <MentionText
            text={comment.text}
            usernames={mentions.usernames}
            onMentionPress={mentions.onPress}
            mentionColor={colors.primary}
            style={[styles.commentContent, { color: colors.text }]}
            numberOfLines={8}
          />
        </View>

        <View style={styles.commentMeta}>
          <Text style={[styles.commentTime, { color: colors.textSecondary }]}>
            {comment.editedAt ? `${comment.timestamp} · ${t('channel.edited')}` : comment.timestamp}
          </Text>
          <Pressable onPress={handleReply} hitSlop={8} style={styles.metaAction}>
            <Text style={[styles.commentReply, { color: colors.textSecondary }]}>
              {t('channel.reply')}
            </Text>
          </Pressable>
          {!isAnon && comment.authorId ? (
            <Pressable
              onPress={() => onPrivateReply({ userId: comment.authorId!, author })}
              hitSlop={8}
              style={styles.metaAction}
              accessibilityRole="button"
              accessibilityLabel={t('channel.reply_private')}
            >
              <Text style={[styles.commentReply, { color: colors.primary }]}>
                {t('channel.reply_private')}
              </Text>
            </Pressable>
          ) : null}
          {canEdit ? (
            <Pressable
              onPress={() => onEdit!(comment)}
              hitSlop={8}
              style={styles.metaAction}
              accessibilityRole="button"
              accessibilityLabel={t('channel.edit_comment')}
            >
              <Text style={[styles.commentReply, { color: colors.textSecondary }]}>
                {t('channel.edit_comment')}
              </Text>
            </Pressable>
          ) : null}
          <Pressable onPress={handleLike} hitSlop={8} style={styles.metaAction}>
            <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', gap: 3 }, heartStyle]}>
              <Ionicons
                name={comment.myReactions?.includes('❤️') ? 'heart' : 'heart-outline'}
                size={13}
                color={comment.liked ? '#FF3040' : colors.textMuted}
              />
              {likes > 0 ? (
                <Text
                  style={[
                    styles.commentLikeCount,
                    { color: comment.myReactions?.includes('❤️') ? '#FF3040' : colors.textMuted },
                  ]}
                >
                  {likes}
                </Text>
              ) : null}
            </Animated.View>
          </Pressable>
        </View>

        <ReactionTray
          visible={reactionOpen}
          activeEmoji={comment.myReactions?.[0]}
          onSelect={(emoji) => onReact(comment.id, emoji)}
          onClose={() => setReactionOpen(false)}
          commentLabel={t('channel.reply')}
        />

        {!isReply && replies.length > 0 ? (
          <>
            <Pressable
              onPress={() => onToggleReplies?.(comment.id)}
              style={styles.viewReplies}
              hitSlop={6}
            >
              <View style={[styles.replyLine, { backgroundColor: colors.border }]} />
              <Text style={[styles.viewRepliesText, { color: colors.primary }]}>
                {expanded
                  ? t('channel.hide_replies')
                  : replies.length === 1
                    ? t('channel.view_one_reply')
                    : t('channel.view_replies', { count: replies.length })}
              </Text>
            </Pressable>
            {expanded
              ? replies.map((r) => (
                  <CommentRow
                    key={r.id}
                    comment={r}
                    isReply
                    parentId={comment.id}
                    onReply={onReply}
                    onPrivateReply={onPrivateReply}
                    onReact={onReact}
                    meId={meId}
                    onEdit={onEdit}
                  />
                ))
              : null}
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  also: { marginHorizontal: Spacing.sm, marginBottom: Spacing.xs, padding: Spacing.sm, borderRadius: Radii.xl, overflow: 'hidden' },
  followBar: { padding: Spacing.sm },
  followWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    minHeight: 48,
    borderRadius: Radii.pill,
    overflow: 'hidden',
  },
  fallback: { ...Typography.body, padding: Spacing.xl },

  // ── Header ──────────────────────────────────────────────────────────────────

  // ── List header ─────────────────────────────────────────────────────────────

  // ── Post card ────────────────────────────────────────────────────────────────
  postSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.md,
    height: 42,
    borderRadius: Radii.pill,
  },
  postSearchInput: { flex: 1, ...Typography.body, fontSize: 15, padding: 0 },


  // ── Comment sheet ────────────────────────────────────────────────────────────
  commentOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  commentKav: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
  },
  commentSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    overflow: 'hidden',
    // No fixed height — sheet hugs the bottom; maxHeight is set inline.
  },
  dragHandle: {
    alignItems: 'center',
    paddingTop: Spacing.sm,
    paddingBottom: 2,
  },
  dragHandleBar: {
    width: 36,
    height: 4,
    borderRadius: Radii.pill,
  },
  commentSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  commentSheetHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.sm,
  },
  commentSheetTitle: { ...Typography.bodyStrong, fontSize: 16 },
  commentSheetCount: { ...Typography.caption },
  commentCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postContext: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  postContextText: { ...Typography.caption, flex: 1, lineHeight: 17 },
  commentScroll: {
    // Give the list a real flex region between header and dock
    maxHeight: 360,
    minHeight: 140,
  },
  commentScrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
  commentScrollEmpty: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xl,
    justifyContent: 'center',
    minHeight: 160,
  },
  commentEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.lg,
    gap: Spacing.sm,
  },
  commentEmptyOrb: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentEmptyTitle: { ...Typography.bodyStrong, fontSize: 15 },
  commentEmptyHint: {
    ...Typography.caption,
    textAlign: 'center',
    lineHeight: 18,
    paddingHorizontal: Spacing.lg,
  },

  // Comment rows
  commentRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    alignItems: 'flex-start',
  },
  commentRowReply: {
    gap: Spacing.sm,
    paddingVertical: Spacing.xs + 2,
    marginLeft: Spacing.sm,
  },
  commentPendingRow: { opacity: 0.7 },
  commentAvatar: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    borderWidth: 1,
  },
  commentAvatarSmall: { width: 30, height: 30 },
  commentAvatarText: { ...Typography.body, fontWeight: '700' },
  commentAvatarTextSmall: { ...Typography.label },
  commentBody: { flex: 1, gap: 6 },
  commentBubble: {
    borderRadius: 16,
    borderTopLeftRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 4,
  },
  commentAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  commentAuthorText: { ...Typography.caption, fontWeight: '700', lineHeight: 17 },
  anonTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radii.pill,
  },
  anonTagText: { ...Typography.micro, fontWeight: '700', fontSize: 9 },
  pendingTag: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: Radii.pill,
  },
  pendingTagText: { ...Typography.micro, fontWeight: '700', fontSize: 9 },
  commentContent: { ...Typography.body, fontSize: 14, lineHeight: 20 },
  commentMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingLeft: 4,
  },
  commentTime: { ...Typography.micro },
  commentReply: { ...Typography.micro, fontWeight: '700' },
  metaAction: { flexDirection: 'row', alignItems: 'center' },
  commentLikeCount: { ...Typography.micro, fontWeight: '600' },
  viewReplies: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: 2,
    marginBottom: 2,
    paddingLeft: 4,
  },
  replyLine: { width: 22, height: 1.5, borderRadius: 1 },
  viewRepliesText: { ...Typography.micro, fontWeight: '700' },

  // Composer dock — pinned to sheet bottom (not floating mid-screen)
  composerDock: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm,
    gap: Spacing.xs + 2,
  },
  emojiBarScroll: {
    paddingHorizontal: Spacing.lg,
    gap: 6,
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 2,
  },
  emojiBarBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  emojiBarText: { fontSize: 18 },
  replyingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: Spacing.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  replyingText: { ...Typography.caption, flex: 1, fontWeight: '600' },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  identityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
  identityDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityDotText: { fontSize: 9, fontWeight: '800', color: '#FFF' },
  identityLabel: { ...Typography.micro, fontWeight: '700', fontSize: 11 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  composerAvatar: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginBottom: 2,
  },
  composerAvatarText: { fontSize: 13, fontWeight: '700' as const },
  composerInputWrap: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 8 : 4,
    minHeight: 40,
    maxHeight: 96,
    justifyContent: 'center',
  },
  composerInput: { ...Typography.body, fontSize: 15, maxHeight: 80, padding: 0 },
  composerSend: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 1,
  },

  // ── Notification prompt ──────────────────────────────────────────────────────
  dimOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  promptCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.sm,
    width: '100%',
    overflow: 'hidden',
  },
  promptIcon: {
    width: 52,
    height: 52,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  promptTitle: { ...Typography.h3, textAlign: 'center' },
  promptBody: { ...Typography.caption, textAlign: 'center', lineHeight: 19 },
  promptActions: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm, width: '100%' },
  promptBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm + 2,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
  promptBtnText: { ...Typography.label },

  // ── More menu ────────────────────────────────────────────────────────────────

  // ── Channel info sheet ───────────────────────────────────────────────────────
});
