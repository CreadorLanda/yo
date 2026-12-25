import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  type ViewToken,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type GestureResponderEvent,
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

import { AlsoToChips, useAlsoTo } from '@/components/connections/also-to';
import { formatCount } from '@/components/ui/follow-button';
import { DRAG_AWAY, KEEP_KEYBOARD, Modal } from '@/components/ui/keyboard-away';
import { ReactionTray } from '@/components/ui/reaction-tray';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text, TextInput, type TextInputHandle } from '@/components/ui/text';
import { Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { CachedImage } from '@/components/ui/cached-image';
import { appAlert, appPrompt } from '@/data/dialog-store';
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
  type PostViewsDTO,
} from '@/data/api/channels';
import { countComments } from '@/data/channel-comments';
import { MemberSheet } from '@/components/mentions/member-sheet';
import { MentionPopover } from '@/components/mentions/mention-popover';
import { MentionText } from '@/components/mentions/mention-text';
import { memberActions, type MemberAction } from '@/data/member-actions';
import { activeMention, insertMention, matchMentionables, type Mentionable } from '@/data/mentions';

import { ForwardPicker } from '@/components/chat/forward-picker';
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
import { MediaViewer, photoKey, type ViewerItem } from '@/components/chat/media-viewer';
import { ChannelCover, ChannelLogo } from '@/components/ui/channel-art';
import {
  encodeMediaContent,
  mediaFileURL,
  mediaPathFromURL,
  uploadMedia,
} from '@/data/api/media';
import {
  addChannelPost,
  addCommentToPost,
  applyCommentEdit,
  applyCommentEvent,
  applyPostViews,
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
  toggleFollow,
  useChannel,
  useChannelNotifications,
  setChannelNotify,
  useIsFollowing,
  type AddPostInput,
} from '@/data/channel-store';
import { type ChannelComment, type ChannelPost } from '@/data/mock';
import { GAME_ID, MAX_ROUNDS, isLegacyGamePayload, newSeed, parseGamePayload, type GameMessagePayload } from '@/data/game';
import { GameRoom, type GamePlayer } from '@/components/game/game-room';
import { MAX_REACTIONS_PER_ITEM } from '@/data/reactions';
import { getCurrentUser } from '@/data/auth-store';
import { useProfile } from '@/data/profile-store';
import { refreshRunningLives, useRunningLives } from '@/data/live-store';
import { useTheme } from '@/hooks/use-theme';
import { useSpot } from '@/hooks/use-zoom-from';
import { t } from '@/i18n';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { officialLinkUrl } from '@/data/link-policy';
import { shareOut } from '@/data/share-out';
import { showToast } from '@/data/toast-store';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { ScrollView as SheetScroll, SheetModal } from '@/components/ui/sheet';
import { VerificationBadge, badgeKind } from '@/components/ui/verification-badge';
import { isLiquidLayout } from '@/data/theme-model';

/** Who can be mentioned in this channel, and what a tap on a mention does (#374). */
const MentionContext = createContext<{ usernames: string[]; onPress?: (username: string) => void }>({ usernames: [] });

const QUICK_REACTIONS = ['❤️', '😂', '😮', '😢', '😡', '👍'];
const COMMENT_EMOJIS = ['❤️', '🙌', '🔥', '👏', '😢', '😍', '😮', '😂'];
const ACTION_BAR_WIDTH = 360;
const ACTION_BAR_HEIGHT = 44;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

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
  const { colors, isDark, layout, card } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = Dimensions.get('window');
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
  const [posts, setPosts] = useState<ChannelPost[]>([]);
  const [composerOpen, setComposerOpen] = useState(false);
  const [postDraft, setPostDraft] = useState('');
  const [postKind, setPostKind] = useState<
    'text' | 'image' | 'video' | 'game' | 'live' | 'voice'
  >('text');
  // Instagram and Facebook (#337): a private channel's never go by themselves.
  const also = useAlsoTo(
    'channels',
    { kind: 'post', photos: postKind === 'image' ? 1 : 0, videos: postKind === 'video' ? 1 : 0, caption: postDraft },
    channel?.settings?.visibility === 'private',
    composerOpen && publishOk,
  );
  const goesOut = postKind === 'text' || postKind === 'image' || postKind === 'video';
  const [actionPostId, setActionPostId] = useState<string | null>(null);
  const [actionAnchor, setActionAnchor] = useState<{ x: number; y: number } | null>(null);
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
  const [showInfo, setShowInfo] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);

  const actionBarWidth = Math.min(ACTION_BAR_WIDTH, screenWidth - Spacing.lg * 2);
  const actionBarPosition = useMemo(() => {
    if (!actionAnchor) return null;
    const left = clamp(
      actionAnchor.x - actionBarWidth / 2,
      Spacing.md,
      screenWidth - actionBarWidth - Spacing.md,
    );
    const top = clamp(
      actionAnchor.y - ACTION_BAR_HEIGHT - Spacing.md,
      insets.top + Spacing.sm,
      screenHeight - ACTION_BAR_HEIGHT - insets.bottom - Spacing.sm,
    );
    return { left, top };
  }, [actionAnchor, actionBarWidth, insets.bottom, insets.top, screenHeight, screenWidth]);
  const actionBarStyle = {
    left: actionBarPosition?.left ?? Spacing.lg,
    top: actionBarPosition?.top ?? insets.top + Spacing.xl,
    width: actionBarWidth,
  };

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

  useEffect(() => {
    setPosts(channel?.posts ?? []);
  }, [channel, channel?.posts]);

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

  const actionPost = useMemo(
    () => posts.find((post) => post.id === actionPostId),
    [posts, actionPostId],
  );
  const commentPost = useMemo(
    () => posts.find((post) => post.id === commentPostId),
    [posts, commentPostId],
  );
  const comments = commentPost?.comments ?? [];
  const mediaCount = useMemo(() => posts.filter((p) => !!p.mediaUri).length, [posts]);

  // The store and the API both work newest-first; only the view is
  // chronological, so nothing else has to care about the direction.
  const orderedPosts = useMemo(
    () => chronologicalPosts.filter((post) => post.type !== 'game' || post.gamePayload?.action === 'start'),
    [chronologicalPosts],
  );
  const listRef = useRef<FlatList<ChannelPost>>(null);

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
          setPosts((prev) => prev.filter((p) => p.id !== post.id));
          deleteChannelPost(post.id).catch(() => {
            mutationFailed();
            // Put it back by refetching rather than re-inserting locally: the
            // feed may have moved on, and guessing the position would put the
            // post somewhere it never was.
            if (channel) void refreshChannel(channel.id);
          });
        },
      },
    ]);

  /**
   * Edit or delete, in one prompt.
   *
   * The field starts with the existing text rather than empty: fixing one
   * word should not mean retyping a paragraph.
   */
  const openPostMenu = (post: ChannelPost) => {
    if (!canMutatePost(post)) return;
    appPrompt(t('channel.edit_post'), {
      initialValue: post.text ?? '',
      multiline: true,
      cancelLabel: t('common.cancel'),
      submitLabel: t('common.save'),
      extraButton: {
        text: t('channel.delete_post'),
        style: 'destructive',
        onPress: () => confirmDeletePost(post),
      },
      onSubmit: async (text) => {
        const next = text.trim();
        if (!next || next === post.text) return true;
        const before = post.text;
        updatePost(post.id, (p) => ({ ...p, text: next }));
        try {
          await editChannelPost(post.id, next);
        } catch {
          updatePost(post.id, (p) => ({ ...p, text: before }));
          mutationFailed();
        }
        return true;
      },
    });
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
        ? post.text || ''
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
  // Jump to the newest post once, on first paint. Doing it on every content
  // change would yank the view out from under someone reading history.
  const didLandRef = useRef(false);
  useEffect(() => {
    didLandRef.current = false;
  }, [id, focusPostId]);
  const commentCount = useMemo(
    () => posts.reduce((sum, p) => sum + (p.commentCount ?? countComments(p.comments ?? [])), 0),
    [posts],
  );
  // A post counts as seen once most of it has been on screen for a moment —
  // not when it merely flicks past (#553). Stable refs: FlatList rejects a
  // viewability callback that changes between renders.
  const viewChannelRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    viewChannelRef.current = channel?.id;
  }, [channel?.id]);
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60, minimumViewTime: 600 }).current;
  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken<ChannelPost>[] }) => {
      const seen = viewableItems.filter((v) => v.isViewable && v.item).map((v) => v.item.id);
      if (seen.length && viewChannelRef.current) recordPostViews(viewChannelRef.current, seen);
    },
  ).current;
  const ruleDefaults = [
    t('channel.rules_item_1'),
    t('channel.rules_item_2'),
    t('channel.rules_item_3'),
  ];
  const rules = channel?.rules && channel.rules.length > 0 ? channel.rules : ruleDefaults;

  const updatePost = (postId: string, updater: (post: ChannelPost) => ChannelPost) => {
    setPosts((prev) => prev.map((post) => (post.id === postId ? updater(post) : post)));
  };

  const handleReaction = (emoji: string) => {
    if (!actionPostId || !channel) return;
    const current = actionPost?.myReactions ?? (actionPost?.myReaction ? [actionPost.myReaction] : []);
    const next = current.includes(emoji)
      ? current.filter((item) => item !== emoji)
      : current.length >= MAX_REACTIONS_PER_ITEM
        ? current
        : [...current, emoji];
    if (next.length === current.length && next.every((item, index) => item === current[index])) return;
    setPostReactions(channel.id, actionPostId, next);
    // Mirror into local posts for snappy UI before store re-emit.
    updatePost(actionPostId, (post) => {
      const reactions = [...(post.reactions ?? [])];
      const apply = (em: string, delta: number) => {
        const i = reactions.findIndex((r) => r.emoji === em);
        if (i < 0) {
          if (delta > 0) reactions.push({ emoji: em, count: delta });
          return;
        }
        const n = reactions[i].count + delta;
        if (n <= 0) reactions.splice(i, 1);
        else reactions[i] = { ...reactions[i], count: n };
      };
      for (const oldEmoji of current) if (!next.includes(oldEmoji)) apply(oldEmoji, -1);
      for (const newEmoji of next) if (!current.includes(newEmoji)) apply(newEmoji, 1);
      return {
        ...post,
        reactions,
        myReaction: next[0] ?? null,
        myReactions: next,
      };
    });
    closeActionBar();
  };

  function closeActionBar() {
    setActionPostId(null);
    setActionAnchor(null);
  }

  function openActionBar(postId: string, event: GestureResponderEvent) {
    setActionPostId(postId);
    setActionAnchor({ x: event.nativeEvent.pageX, y: event.nativeEvent.pageY });
  }

  const openCommentSheet = (postId: string) => {
    if (channel?.settings && channel.settings.commentsEnabled === false) {
      return;
    }
    closeActionBar();
    setCommentPostId(postId);
    setCommentDraft('');
    setCommentAnonymous(false);
    if (channel) {
      loadPostComments(channel.id, postId)
        .then((list) => {
          updatePost(postId, (p) => ({ ...p, comments: list }));
        })
        .catch(() => {});
    }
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
    setShowMoreMenu(false);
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
    updatePost(commentPostId, (post) => ({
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
  const commentMatches = commentMention ? matchMentionables(mentionCandidates, commentMention.query) : [];  const postMention = activeMention(postDraft, postCursor ?? postDraft.length);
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
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* Header */}
      <View
        style={[
          styles.header,
          {
            // Under Liquid the flow runs behind the header, as on every other screen.
            backgroundColor: isLiquidLayout(layout) ? 'transparent' : colors.surface,
            borderBottomColor: colors.divider,
          },
        ]}
      >
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={({ pressed }) => [styles.backBtn, pressed && { backgroundColor: colors.surfaceMuted }]}
          accessibilityLabel={t('auth.back')}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <Pressable
          onPress={() => router.push(`/channel-info/${channel.id}`)}
          style={({ pressed }) => [styles.headerInfo, pressed && { opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={t('channel.info_title')}
        >
          <View style={[styles.headerAvatarRing, { borderColor: colors.primary }]}>
            <ChannelLogo
              url={channel.avatarUri}
              name={channel.name}
              handle={channel.handle}
              size={56}
              style={[styles.headerAvatar, { backgroundColor: colors.surfaceMuted }]}
            />
          </View>
          <View style={styles.headerText}>
            <View style={styles.headerNameRow}>
              <Text style={[styles.headerName, { color: colors.text }]} numberOfLines={1}>
                {channel.name}
              </Text>
              <VerificationBadge kind={badgeKind(channel)} size={15} interactive={false} />
            </View>
            <Text style={[styles.headerHandle, { color: colors.textSecondary }]} numberOfLines={1}>
              {channel.handle} · {t('channel.members', { count: formatCount(channel.members) })}
            </Text>
          </View>
        </Pressable>
        <View style={styles.headerActions}>
          {manageOk ? (
            <Pressable
              onPress={() => router.push(`/channel/settings/${channel.id}`)}
              style={({ pressed }) => [
                styles.followBtn,
                { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                pressed && { opacity: 0.85 },
              ]}
              accessibilityLabel={t('channel_settings.title')}
            >
              <Ionicons name="settings-outline" size={14} color={colors.text} />
              <Text style={[styles.followBtnText, { color: colors.text }]}>
                {t('channel_settings.manage_short')}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={handleFollowPress}
              style={({ pressed }) => [
                styles.followBtn,
                isFollowing
                  ? { backgroundColor: colors.surfaceMuted, borderColor: colors.border }
                  : { backgroundColor: colors.primary, borderColor: colors.primary },
                pressed && { opacity: 0.85 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={isFollowing ? t('discover.following') : t('discover.follow')}
            >
              {isFollowing && notifEnabled ? (
                <Ionicons name="notifications" size={12} color={colors.text} />
              ) : null}
              <Text style={[styles.followBtnText, { color: isFollowing ? colors.text : colors.onPrimary }]}>
                {isFollowing ? t('discover.following') : t('discover.follow')}
              </Text>
            </Pressable>
          )}
          <Pressable
            onPress={() => setShowMoreMenu(true)}
            hitSlop={8}
            style={({ pressed }) => [styles.moreBtn, pressed && { backgroundColor: colors.surfaceMuted }]}
            accessibilityRole="button"
            accessibilityLabel={t('common.more')}
          >
            <Ionicons name="ellipsis-vertical" size={18} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {/* Feed */}
      <FlatList
        keyboardDismissMode={DRAG_AWAY}
        keyboardShouldPersistTaps="handled"
        ref={listRef}
        // Oldest first, newest at the bottom — a channel reads like a
        // conversation, not a feed. The list is not `inverted` because that
        // would put the channel header at the bottom of the screen; the data
        // is reversed instead and the view starts at the end.
        data={visiblePosts}
        keyExtractor={(item) => item.id}
        onContentSizeChange={() => {
          // Landing is about arrival, not about a filtered view.
          if (didLandRef.current || postQuery.trim() || orderedPosts.length === 0) return;
          didLandRef.current = true;

          // Coming from a forwarded post: land on it, not at the bottom.
          // Jumping to the newest here would answer a question nobody asked
          // and lose the one thing the person tapped to see.
          if (focusPostId) {
            const at = orderedPosts.findIndex((p) => p.id === focusPostId);
            if (at >= 0) {
              listRef.current?.scrollToIndex({ index: at, animated: false, viewPosition: 0.4 });
              return;
            }
            // Not in the loaded page — fall through to the newest rather
            // than leaving the view at the top with no explanation.
          }
          listRef.current?.scrollToEnd({ animated: false });
        }}
        // scrollToIndex on a list of variable-height rows needs a fallback,
        // or a miss throws instead of scrolling.
        onScrollToIndexFailed={() => {
          listRef.current?.scrollToEnd({ animated: false });
        }}
        viewabilityConfig={viewabilityConfig}
        onViewableItemsChanged={onViewableItemsChanged}
        renderItem={({ item }) => (
          <Post
            post={item}
            channelId={channel.id}
            onLongPress={(event) => openActionBar(item.id, event)}
            onOpenComments={() => openCommentSheet(item.id)}
            onOpenMedia={openMediaViewer}
            onOpenGame={() => setGameOpen(true)}
            onManage={canMutatePost(item) ? () => openPostMenu(item) : undefined}
          />
        )}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            {searchOpen ? (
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
                <Pressable
                  onPress={() => {
                    setPostQuery('');
                    setSearchOpen(false);
                  }}
                  hitSlop={8}
                >
                  <Ionicons name="close" size={18} color={colors.textMuted} />
                </Pressable>
              </View>
            ) : null}
            {searchOpen && postQuery.trim() ? (
              <Text style={[styles.postSearchHint, { color: colors.textMuted }]}>
                {t('channel.search_scope')}
              </Text>
            ) : null}
            {/* Cinematic channel hero */}
            <Pressable
              onPress={() => router.push(`/channel-info/${channel.id}`)}
              style={styles.hero}
            >
              <ChannelCover
                url={channel.coverUri}
                handle={channel.handle}
                style={StyleSheet.absoluteFill}
              />
              <View style={styles.heroScrim} />
              <View style={styles.heroBottom}>
                <ChannelLogo
              url={channel.avatarUri}
              name={channel.name}
              handle={channel.handle}
              size={56}
              style={styles.heroAvatar}
            />
                <View style={styles.heroMeta}>
                  <View style={styles.nameRow}>
                    <Text style={styles.heroName} numberOfLines={1}>
                      {channel.name}
                    </Text>
                    <VerificationBadge kind={badgeKind(channel)} name={channel.name} size={18} animated />
                  </View>
                  <Text style={styles.heroSub} numberOfLines={1}>
                    {channel.handle} · {t('channel.members', { count: formatCount(channel.members) })}
                  </Text>
                  <Text style={styles.heroDesc} numberOfLines={2}>
                    {channel.description}
                  </Text>
                </View>
              </View>
            </Pressable>

            {/* Stats strip */}
            <View style={[styles.statsStrip, { backgroundColor: card, borderColor: colors.border }]}>
              <View style={styles.statCell}>
                <Text style={[styles.statValue, { color: colors.text }]}>{posts.length}</Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                  {t('channel.stats_posts')}
                </Text>
              </View>
              <View style={[styles.statSep, { backgroundColor: colors.divider }]} />
              <View style={styles.statCell}>
                <Text style={[styles.statValue, { color: colors.text }]}>{mediaCount}</Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                  {t('channel.stats_media')}
                </Text>
              </View>
              <View style={[styles.statSep, { backgroundColor: colors.divider }]} />
              <View style={styles.statCell}>
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {formatCount(channel.members)}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
                  {t('channel.stats_followers')}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.adminNote,
                { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
              ]}
            >
              <Ionicons name="megaphone-outline" size={14} color={colors.primary} />
              <Text style={[styles.adminNoteText, { color: colors.textSecondary }]}>
                {channel.settings?.whoCanPost === 'everyone'
                  ? t('channel_create.post_everyone_hint')
                  : channel.settings?.whoCanPost === 'publishers'
                    ? t('channel_create.post_publishers_hint')
                    : t('channel.admins_only')}
              </Text>
            </View>

            <Text style={[styles.postsHeader, { color: colors.textSecondary }]}>
              {t('channel.posts')}
            </Text>
          </View>
        }
        contentContainerStyle={{
          paddingHorizontal: Spacing.lg,
          paddingBottom: insets.bottom + Spacing.xxxl,
        }}
        showsVerticalScrollIndicator={false}
      />

      {publishOk ? (
        <Pressable
          onPress={() => setComposerOpen(true)}
          style={({ pressed }) => [
            styles.postFab,
            {
              backgroundColor: colors.primary,
              bottom: insets.bottom + Spacing.lg,
            },
            pressed && { transform: [{ scale: 0.96 }] },
          ]}
          accessibilityLabel={t('channel_create.new_post')}
        >
          <Ionicons name="create-outline" size={22} color={colors.onPrimary} />
        </Pressable>
      ) : null}

      {/* New post composer */}
      <SheetModal
        visible={composerOpen}
        onRequestClose={() => setComposerOpen(false)}
      >
        <View style={styles.postComposerOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setComposerOpen(false)} />
          <KeyboardAvoidingView behavior="padding" style={styles.postComposerKav}>
            <View
              style={[
                styles.postComposerSheet,
                {
                  borderColor: colors.border,
                  paddingBottom: Math.max(insets.bottom, Spacing.md),
                },
              ]}
            >
              <SheetGlass color={colors.surfaceElevated} />
              <View style={styles.postComposerHeader}>
                <Text style={[styles.postComposerTitle, { color: colors.text }]}>
                  {t('channel_create.new_post')}
                </Text>
                <Pressable onPress={() => setComposerOpen(false)} hitSlop={10}>
                  <Ionicons name="close" size={22} color={colors.text} />
                </Pressable>
              </View>

              {/* Post type picker */}
              <SheetScroll
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.postKindRow}
              >
                {(
                  [
                    ['text', 'text', t('channel_post.kind_text')],
                    ['image', 'image', t('channel_post.kind_image')],
                    ['video', 'videocam', t('channel_post.kind_video')],
                    ['game', 'game-controller', t('channel_post.kind_game')],
                    ['live', 'radio', t('channel_post.kind_live')],
                    ['voice', 'mic', t('channel_post.kind_voice')],
                  ] as const
                ).map(([kind, icon, label]) => {
                  const active = postKind === kind;
                  return (
                    <Pressable
                      key={kind}
                      onPress={() => setPostKind(kind)}
                      style={[
                        styles.postKindChip,
                        {
                          borderColor: active ? colors.primary : colors.border,
                          backgroundColor: active ? `${colors.primary}14` : colors.surfaceMuted,
                        },
                      ]}
                    >
                      <Ionicons
                        name={icon}
                        size={16}
                        color={active ? colors.primary : colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.postKindText,
                          { color: active ? colors.primary : colors.textSecondary },
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </SheetScroll>


              {(postKind === 'live' || postKind === 'voice') && channel ? (
                <Pressable
                  onPress={() => {
                    setComposerOpen(false);
                    router.push(`/live/setup?channel=${channel.id}`);
                  }}
                  style={[styles.hangoutLaunch, { backgroundColor: `${colors.primary}14`, borderColor: colors.primary }]}
                >
                  <Ionicons
                    name={postKind === 'live' ? 'radio' : 'mic'}
                    size={18}
                    color={colors.primary}
                  />
                  <Text style={[styles.hangoutLaunchText, { color: colors.primary }]}>
                    {postKind === 'live'
                      ? t('channel_post.open_live')
                      : t('channel_post.open_voice')}
                  </Text>
                  <Ionicons name="arrow-forward" size={16} color={colors.primary} />
                </Pressable>
              ) : null}

              {postMention && postMatches.length ? (
                <MentionPopover
                  people={postMatches}
                  onPick={(p) => {
                    setPostDraft(insertMention(postDraft, postMention, p.username));
                    setPostCursor(null);
                  }}
                />
              ) : null}
              <TextInput
                value={postDraft}
                onChangeText={setPostDraft}
                onSelectionChange={(e) => setPostCursor(e.nativeEvent.selection.end)}
                placeholder={
                  postKind === 'game'
                    ? t('channel_post.game_caption')
                    : postKind === 'live'
                      ? t('channel_post.live_caption')
                      : postKind === 'voice'
                        ? t('channel_post.voice_caption')
                        : t('channel_create.post_placeholder')
                }
                placeholderTextColor={colors.textMuted}
                multiline
                autoFocus
                style={[
                  styles.postComposerInput,
                  { color: colors.text, backgroundColor: colors.surfaceMuted },
                ]}
              />
              {goesOut ? <AlsoToChips to={also} /> : null}
              <Pressable
                onPress={async () => {
                  if (!channel) return;
                  const needsText = postKind === 'text' || postKind === 'game';
                  if (needsText && !postDraft.trim()) return;

                  const defaults: Record<string, string> = {
                    image: t('channel_post.default_image'),
                    video: t('channel_post.default_video'),
                    live: t('channel_post.default_live'),
                    voice: t('channel_post.default_voice'),
                    game: t('channel_post.default_game'),
                  };

                  let mediaUri: string | undefined;
                  let mediaId: string | undefined;
                  if (postKind === 'image' || postKind === 'video') {
                    const picked = await ImagePicker.launchImageLibraryAsync({
                      mediaTypes: postKind === 'video' ? ['videos'] : ['images'],
                      quality: 0.85,
                    });
                    if (picked.canceled || !picked.assets?.[0]) return;
                    const asset = picked.assets[0];
                    try {
                      const uploaded = await uploadMedia({
                        uri: asset.uri,
                        mimeType:
                          asset.mimeType ??
                          (postKind === 'video' ? 'video/mp4' : 'image/jpeg'),
                        width: asset.width,
                        height: asset.height,
                      });
                      // Keep API-relative path for createPost; UI resolves via mediaFileURL.
                      mediaUri = uploaded.url;
                      mediaId = uploaded.id;
                    } catch {
                      // Fall back to local preview so the post still lands in UI.
                      mediaUri = asset.uri;
                    }
                  }

                  const input: AddPostInput = {
                    text: postDraft.trim() || defaults[postKind] || t('channel_create.post_placeholder'),
                    type: postKind,
                    mediaUri,
                    gameKind: postKind === 'game' ? ('two_truths' as const) : undefined,
                    gamePayload:
                      postKind === 'game' && meId
                        ? {
                            kind: 'game',
                            game: GAME_ID,
                            action: 'start',
                            seed: newSeed(),
                            maxRounds: MAX_ROUNDS,
                            playerId: meId,
                            playerIds: [meId],
                          }
                        : undefined,
                  };
                  let post: ChannelPost | undefined;
                  if (postKind === 'game') {
                    try {
                      await publishChannelPost(channel.id, input);
                    } catch {
                      mutationFailed();
                      return;
                    }
                  } else {
                    // What the channel wrote, never the words put for it. A
                    // file that did not get here has nothing to go on from.
                    const caption = postDraft.trim();
                    const apps = goesOut && (postKind === 'text' || mediaId) ? also.chosen : [];
                    post = addChannelPost(channel.id, input, () => {
                      void shareOut({ apps }, { kind: 'post', caption, mediaIds: mediaId ? [mediaId] : [] });
                    });
                  }
                  if (post || postKind === 'game') {
                    if (post) setPosts((prev) => [post, ...prev]);
                    setPostDraft('');
                    setPostKind('text');
                    setComposerOpen(false);
                    if (postKind === 'live' || postKind === 'voice') {
                      // The post is the announcement; this is the broadcast.
                      // `isLive` and `liveViewers` used to be written here and
                      // nowhere else — the server never saw them and the
                      // server's own reply wiped them a round trip later.
                      router.push(
                        `/live/setup?channel=${channel.id}&title=${encodeURIComponent(postDraft.trim())}`,
                      );
                    }
                  }
                }}
                disabled={
                  ((postKind === 'text' || postKind === 'game') && !postDraft.trim()) ||
                  (postKind === 'game' && !meId)
                }
                style={[
                  styles.postComposerSend,
                  {
                    backgroundColor:
                      (postKind !== 'text' && postKind !== 'game') || postDraft.trim()
                        ? postKind === 'live'
                          ? '#EF4444'
                          : colors.primary
                        : colors.surfaceMuted,
                  },
                ]}
              >
                <Text
                  style={{
                    ...Typography.bodyStrong,
                    color:
                      (postKind !== 'text' && postKind !== 'game') || postDraft.trim()
                        ? colors.onPrimary
                        : colors.textMuted,
                  }}
                >
                  {postKind === 'live'
                    ? t('channel_post.go_live')
                    : postKind === 'voice'
                      ? t('channel_post.start_voice')
                      : t('channel_create.publish_post')}
                </Text>
              </Pressable>
            </View>
          </KeyboardAvoidingView>
        </View>
      </SheetModal>

      {/* Premium reaction tray */}
      <ReactionTray
        visible={!!actionPost}
        activeEmoji={actionPost?.myReaction}
        emojis={QUICK_REACTIONS}
        anchor={actionBarPosition ? { ...actionBarStyle, width: actionBarWidth } : null}
        onSelect={handleReaction}
        onComment={() => actionPostId && openCommentSheet(actionPostId)}
        onForward={() => {
          const post = actionPost;
          closeActionBar();
          if (post) setForwardPost(post);
        }}
        onClose={closeActionBar}
        commentLabel={t('channel.comment')}
        forwardLabel={t('chat.forward')}
      />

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

      {/* More menu */}
      <Modal
        transparent
        animationType="fade"
        visible={showMoreMenu}
        onRequestClose={() => setShowMoreMenu(false)}
      >
        <View style={styles.bottomOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowMoreMenu(false)} />
          <View style={[styles.moreMenu, { borderColor: colors.border }]}>
            <SheetGlass color={colors.surface} />
            {channel ? (
              <Pressable
                onPress={() => {
                  setShowMoreMenu(false);
                  // Our own link: it opens this channel in the app, never a browser (#349).
                  void Clipboard.setStringAsync(officialLinkUrl({ type: 'channel', id: channel.id })).then(() =>
                    showToast(t('channel.link_copied'), 'success'),
                  );
                }}
                style={[styles.moreItem, { borderBottomColor: colors.divider }]}
                accessibilityRole="button"
              >
                <Text style={[styles.moreItemText, { color: colors.text }]}>{t('channel.copy_link')}</Text>
              </Pressable>
            ) : null}
            {isFollowing ? (
              <Pressable
                onPress={() => {
                  setNotifEnabled(!notifEnabled);
                  setShowMoreMenu(false);
                }}
                style={[styles.moreItem, { borderBottomColor: colors.divider }]}
                accessibilityRole="switch"
                accessibilityState={{ checked: notifEnabled }}
              >
                <Text style={[styles.moreItemText, { color: colors.text }]}>
                  {notifEnabled ? t('channel.notif_turn_off') : t('channel.notif_turn_on')}
                </Text>
              </Pressable>
            ) : null}
            {isFollowing ? (
              <Pressable
                onPress={handleUnfollow}
                style={[styles.moreItem, { borderBottomColor: colors.divider }]}
              >
                <Text style={[styles.moreItemText, { color: colors.danger }]}>
                  {t('channel.unfollow')}
                </Text>
              </Pressable>
            ) : null}
            <Pressable onPress={() => setShowMoreMenu(false)} style={styles.moreItem}>
              <Text style={[styles.moreItemText, { color: colors.text }]}>
                {t('profile.cancel')}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Channel info sheet */}
      <SheetModal
        visible={showInfo}
        onRequestClose={() => setShowInfo(false)}
      >
        <View style={[styles.infoOverlay, { paddingBottom: insets.bottom + Spacing.sm }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowInfo(false)} />
          <View style={[styles.infoSheet, { borderColor: colors.border }]}>
            <SheetGlass color={colors.surfaceElevated} />
            <View style={styles.infoHeader}>
              <Text style={[styles.infoTitle, { color: colors.text }]}>{t('channel.info_title')}</Text>
              <Pressable onPress={() => setShowInfo(false)} hitSlop={10}>
                <Ionicons name="close" size={20} color={colors.textMuted} />
              </Pressable>
            </View>
            <View style={styles.infoProfile}>
              <ChannelLogo
              url={channel.avatarUri}
              name={channel.name}
              handle={channel.handle}
              size={56}
              style={[styles.infoAvatar, { backgroundColor: colors.surfaceMuted }]}
            />
              <View style={styles.infoMeta}>
                <View style={styles.infoNameRow}>
                  <Text style={[styles.infoName, { color: colors.text }]} numberOfLines={1}>
                    {channel.name}
                  </Text>
                  <VerificationBadge kind={badgeKind(channel)} name={channel.name} size={17} />
                </View>
                <Text style={[styles.infoHandle, { color: colors.textSecondary }]}>{channel.handle}</Text>
              </View>
            </View>
            <View style={styles.infoStats}>
              <InfoStat label={t('channel.stats_media')} value={formatCount(mediaCount)} />
              <InfoStat label={t('channel.stats_followers')} value={formatCount(channel.members)} />
              <InfoStat label={t('channel.stats_comments')} value={formatCount(commentCount)} />
            </View>
            <View style={styles.infoSection}>
              <Text style={[styles.infoSectionTitle, { color: colors.textSecondary }]}>
                {t('channel.bio')}
              </Text>
              <Text style={[styles.infoSectionText, { color: colors.text }]}>
                {channel.description}
              </Text>
            </View>
            <View style={styles.infoSection}>
              <Text style={[styles.infoSectionTitle, { color: colors.textSecondary }]}>
                {t('channel.rules')}
              </Text>
              <View style={styles.rulesList}>
                {rules.map((rule) => (
                  <View key={rule} style={styles.ruleRow}>
                    <View style={[styles.ruleDot, { backgroundColor: colors.primary }]} />
                    <Text style={[styles.ruleText, { color: colors.text }]}>{rule}</Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </View>
      </SheetModal>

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
            if (channel) addChannelPost(channel.id, { text, type: 'text' });
          }}
          onShareScore={
            publishOk
              ? (text) => {
                  if (channel) addChannelPost(channel.id, { text, type: 'text' });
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
          // Reply and forward live in the chat composer, which a channel
          // does not have. Closing is the honest action for both here until
          // sharing lands.
          onReply={() => setViewerAt(null)}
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
    </SafeAreaView>
    </MentionContext.Provider>
  );
}

// ── Post card ───────────────────────────────────────────────────────────────────
function Post({
  post,
  channelId,
  onLongPress,
  onOpenComments,
  onOpenMedia,
  onOpenGame,
  onManage,
}: {
  post: ChannelPost;
  channelId: string;
  onLongPress: (event: GestureResponderEvent) => void;
  onOpenComments: () => void;
  onOpenMedia?: (post: ChannelPost) => void;
  onOpenGame?: () => void;
  /** Absent when the viewer may not edit or delete this post. */
  onManage?: () => void;
}) {
  const { colors, card, layout } = useTheme();
  const mentions = useContext(MentionContext);
  const reactions = post.reactions ?? [];
  const commentCount = post.commentCount ?? countComments(post.comments ?? []);
  const kind = post.type ?? (post.mediaUri ? 'image' : 'text');
  const mediaUri = post.mediaUri ? mediaFileURL(post.mediaUri) : undefined;
  // What is actually on air for this channel, if anything. Subscribed rather
  // than read once: the count moves while the card is on screen.
  const lives = useRunningLives();
  const spot = useSpot(photoKey(post.id), 0);
  const liveNow = kind === 'live' || kind === 'voice'
    ? lives.find((l) => l.channel_id === channelId)
    : undefined;

  return (
    <Pressable
      onLongPress={onLongPress}
      delayLongPress={220}
      style={({ pressed }) => [
        styles.postCard,
        {
          backgroundColor: card,
          borderColor: colors.border,
          shadowColor: '#0B1020',
        },
        // Android draws elevation through a see-through card as a dark band.
        isLiquidLayout(layout) && { elevation: 0, shadowOpacity: 0 },
        pressed && { opacity: 0.94, transform: [{ scale: 0.995 }] },
      ]}
    >
      {/* Only for those who may act on it. A button that opens a menu of
          things the server refuses is worse than no button. */}
      {onManage ? (
        <Pressable onPress={onManage} hitSlop={8} style={styles.postManage}>
          <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}

      {mediaUri && (kind === 'image' || kind === 'video') ? (
        <Pressable
          ref={spot}
          style={styles.postMediaWrap}
          onPress={() => onOpenMedia?.(post)}
          accessibilityRole="imagebutton"
          accessibilityLabel={t('chat_media.open_item')}
        >
          {/* Through the cache: /api/media/:id/file is authenticated and
              expo-image cannot attach the header, so every post image came
              back 401 and rendered as an empty box. */}
          <CachedImage
            url={mediaUri}
            style={[styles.postMedia, { backgroundColor: colors.surfaceMuted }]}
            contentFit="cover"
          />
          {/* A video showed its cover and a badge and nothing happened on
              tap — the badge promised a player there was none of. It opens
              the same viewer the chat uses, which already handles streaming
              and the authenticated fetch. */}
          {kind === 'video' ? (
            <View style={styles.mediaBadge}>
              <Ionicons name="play" size={14} color="#FFF" />
            </View>
          ) : null}
        </Pressable>
      ) : null}

      {kind === 'game' ? (
        <Pressable
          onPress={post.gamePayload && !isLegacyGamePayload(post.gamePayload) ? onOpenGame : undefined}
          disabled={!post.gamePayload || isLegacyGamePayload(post.gamePayload)}
          style={[styles.specialCard, { backgroundColor: `${colors.primary}12`, borderColor: colors.primary }]}
        >
          <View style={[styles.specialIcon, { backgroundColor: colors.primary }]}>
            <Ionicons name="game-controller" size={20} color={colors.onPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.specialTitle, { color: colors.text }]}>
              {t('channel_post.kind_game')} · {t('game.title')}
            </Text>
            <Text style={[styles.specialHint, { color: colors.textSecondary }]}>
              {isLegacyGamePayload(post.gamePayload)
                ? t('game.legacy')
                : post.gamePayload
                  ? t('channel_post.tap_join')
                  : t('game.channels_unsupported')}
            </Text>
          </View>
          {post.gamePayload && !isLegacyGamePayload(post.gamePayload) ? (
            <Ionicons name="play-circle" size={28} color={colors.primary} />
          ) : null}
        </Pressable>
      ) : null}

      {kind === 'live' || kind === 'voice' ? (
        <Pressable
          onPress={() => {
            // A post is a record; the broadcast is the thing. Tapping opens
            // the one that is actually on air, and says so when there is
            // none — the card used to open a room that had never existed.
            if (!liveNow) {
              appAlert(t('channel_post.kind_live'), t('live.ended_already'));
              return;
            }
            router.push(`/live/${liveNow.id}`);
          }}
          style={[
            styles.specialCard,
            {
              backgroundColor: kind === 'live' ? 'rgba(239,68,68,0.1)' : `${colors.primary}12`,
              borderColor: kind === 'live' ? '#EF4444' : colors.primary,
              opacity: liveNow ? 1 : 0.6,
            },
          ]}
        >
          <View
            style={[
              styles.specialIcon,
              { backgroundColor: kind === 'live' ? '#EF4444' : colors.primary },
            ]}
          >
            <Ionicons name={kind === 'live' ? 'radio' : 'mic'} size={20} color="#FFF" />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {liveNow ? (
                <View style={styles.liveMini}>
                  <View style={styles.liveMiniDot} />
                  <Text style={styles.liveMiniText}>{t('live.badge')}</Text>
                </View>
              ) : null}
              <Text style={[styles.specialTitle, { color: colors.text }]}>
                {kind === 'live' ? t('channel_post.kind_live') : t('channel_post.kind_voice')}
              </Text>
            </View>
            <Text style={[styles.specialHint, { color: colors.textSecondary }]}>
              {/* A real count, from rows the server holds. `liveViewers` was a
                  number the composer wrote onto its own optimistic post; it
                  reached no server and survived exactly one round trip. */}
              {liveNow
                ? t('live.watching', { count: liveNow.viewers })
                : t('live.ended_already')}
            </Text>
          </View>
          <Ionicons
            name="enter-outline"
            size={22}
            color={kind === 'live' ? '#EF4444' : colors.primary}
          />
        </Pressable>
      ) : null}

      <View style={styles.postBody}>
        <MentionText
          text={post.text}
          usernames={mentions.usernames}
          onMentionPress={mentions.onPress}
          mentionColor={colors.primary}
          style={[styles.postText, { color: colors.text }]}
        />

        {reactions.length > 0 ? (
          <View style={styles.reactionRow}>
            {reactions.map((reaction) => {
              const active = (post.myReactions ?? (post.myReaction ? [post.myReaction] : [])).includes(reaction.emoji);
              return (
                <View
                  key={reaction.emoji}
                  style={[
                    styles.reactionPill,
                    {
                      backgroundColor: active ? `${colors.primary}18` : colors.surfaceMuted,
                      borderColor: active ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.reactionText,
                      { color: active ? colors.primary : colors.text },
                    ]}
                  >
                    {reaction.emoji} {formatCount(reaction.count)}
                  </Text>
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={[styles.postFoot, { borderTopColor: colors.divider }]}>
          <View style={styles.postFootItem}>
            <Ionicons name="eye-outline" size={14} color={colors.textMuted} />
            <Text style={[styles.postViews, { color: colors.textMuted }]}>
              {formatCount(post.views)}
            </Text>
          </View>
          <Pressable onPress={onOpenComments} style={styles.postFootItem} hitSlop={6}>
            <Ionicons name="chatbubble-ellipses-outline" size={14} color={colors.textMuted} />
            <Text style={[styles.postViews, { color: colors.textMuted }]}>
              {formatCount(commentCount)}
            </Text>
          </Pressable>
          <View style={styles.postFootSpacer} />
          <Text style={[styles.postTime, { color: colors.textMuted }]}>{post.timestamp}</Text>
        </View>
      </View>
    </Pressable>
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

// ── Info stat ───────────────────────────────────────────────────────────────────
function InfoStat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.infoStat, { borderColor: colors.border, backgroundColor: colors.surfaceMuted }]}>
      <Text style={[styles.infoStatValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.infoStatLabel, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  fallback: { ...Typography.body, padding: Spacing.xl },

  // ── Header ──────────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
    marginLeft: Spacing.xs,
  },
  headerAvatar: { width: 32, height: 32, borderRadius: Radii.pill },
  headerText: { flex: 1 },
  headerNameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  headerName: { ...Typography.bodyStrong, flexShrink: 1 },
  headerHandle: { ...Typography.micro },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  followBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    height: 32,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
  followBtnText: { ...Typography.micro, fontWeight: '700' },
  moreBtn: {
    width: 32,
    height: 32,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── List header ─────────────────────────────────────────────────────────────
  listHeader: { paddingTop: Spacing.md, gap: Spacing.md },
  hero: {
    height: 200,
    borderRadius: Radii.xl + 2,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  heroScrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(11,16,32,0.48)',
  },
  heroBottom: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  heroAvatar: {
    width: 56,
    height: 56,
    borderRadius: Radii.lg,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.55)',
  },
  heroMeta: { flex: 1, gap: 2 },
  heroName: { ...Typography.h3, color: '#FFF', flexShrink: 1 },
  heroSub: { ...Typography.micro, color: 'rgba(255,255,255,0.78)' },
  heroDesc: { ...Typography.caption, color: 'rgba(255,255,255,0.9)', marginTop: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  name: { ...Typography.h2, fontSize: 20, flexShrink: 1 },
  handle: { ...Typography.caption },
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.xl,
    borderWidth: 1,
    paddingVertical: Spacing.md,
  },
  statCell: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { ...Typography.bodyStrong, fontSize: 16 },
  statLabel: { ...Typography.micro },
  statSep: { width: 1, height: 28 },
  adminNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1,
  },
  adminNoteText: { ...Typography.caption, flex: 1 },
  postsHeader: {
    ...Typography.micro,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: Spacing.xs,
  },
  headerAvatarRing: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    padding: 1.5,
    overflow: 'hidden',
  },

  // ── Post card ────────────────────────────────────────────────────────────────
  postCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: Spacing.md,
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  postManage: { position: 'absolute', top: 10, right: 10, zIndex: 2, padding: 4 },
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
  postSearchHint: { ...Typography.caption, marginHorizontal: Spacing.lg, marginBottom: Spacing.sm },
  postMediaWrap: { width: '100%', height: 200 },
  postMedia: { width: '100%', height: '100%' },
  mediaBadge: {
    position: 'absolute',
    left: 12,
    bottom: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialCard: {
    margin: Spacing.md,
    marginBottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
  },
  specialIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  specialTitle: { ...Typography.bodyStrong, fontSize: 14 },
  specialHint: { ...Typography.caption, marginTop: 2 },
  liveMini: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    backgroundColor: '#EF4444',
  },
  liveMiniDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#FFF' },
  liveMiniText: { ...Typography.micro, color: '#FFF', fontWeight: '800', fontSize: 9 },
  postBody: { padding: Spacing.md, gap: Spacing.sm },
  postText: { ...Typography.body, lineHeight: 22 },
  postKindRow: { gap: Spacing.sm, paddingBottom: 2 },
  postKindChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
  postKindText: { ...Typography.micro, fontWeight: '700' },
  hangoutLaunch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
  },
  hangoutLaunchText: { ...Typography.bodyStrong, fontSize: 14, flex: 1 },
  reactionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  reactionPill: {
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 5,
  },
  reactionText: { ...Typography.micro, fontWeight: '700' },
  postFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: 2,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  postFootItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  postFootSpacer: { flex: 1 },
  postViews: { ...Typography.micro },
  postTime: { ...Typography.micro },

  postFab: {
    position: 'absolute',
    right: Spacing.lg,
    width: 56,
    height: 56,
    borderRadius: Radii.lg + 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.md,
  },
  postComposerOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  postComposerKav: { width: '100%', justifyContent: 'flex-end' },
  postComposerSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
    overflow: 'hidden',
  },
  postComposerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  postComposerTitle: { ...Typography.h3, fontSize: 17 },
  postComposerInput: {
    ...Typography.body,
    // In a browser a field has no place of its own, and the glass covers it.
    position: 'relative',
    minHeight: 120,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    textAlignVertical: 'top',
  },
  postComposerSend: {
    minHeight: 48,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },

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
  commentHeaderIcon: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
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
  commentPending: { ...Typography.micro },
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
  identityHint: { ...Typography.micro, flex: 1, fontSize: 10 },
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
  composerPost: { ...Typography.label },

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
  bottomOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  moreMenu: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  moreItem: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  moreItemText: { ...Typography.bodyStrong, textAlign: 'center' },

  // ── Channel info sheet ───────────────────────────────────────────────────────
  infoOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.md,
  },
  infoSheet: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.lg,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  infoHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  infoTitle: { ...Typography.h3 },
  infoProfile: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  infoAvatar: { width: 64, height: 64, borderRadius: Radii.xl },
  infoMeta: { flex: 1, gap: 4 },
  infoNameRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  infoName: { ...Typography.h2, fontSize: 20, flexShrink: 1 },
  infoHandle: { ...Typography.caption },
  infoStats: { flexDirection: 'row', gap: Spacing.sm },
  infoStat: {
    flex: 1,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    gap: 3,
  },
  infoStatValue: { ...Typography.bodyStrong },
  infoStatLabel: { ...Typography.micro, textTransform: 'uppercase', letterSpacing: 0.5 },
  infoSection: { gap: Spacing.sm },
  infoSectionTitle: {
    ...Typography.micro,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  infoSectionText: { ...Typography.body, lineHeight: 21 },
  rulesList: { gap: Spacing.sm },
  ruleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
  ruleDot: { width: 6, height: 6, borderRadius: Radii.pill, marginTop: 7 },
  ruleText: { ...Typography.body, lineHeight: 20, flex: 1 },
});
