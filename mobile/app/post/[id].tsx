import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { useIsFocused } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { publishedTo } from '@/components/camera/audience-picker';
import { SlideThumb, useLocalMedia } from '@/components/post/slide-thumb';
import { StoryVideo } from '@/components/story/story-video';
import { StoryVignette } from '@/components/story/story-vignette';
import { Avatar } from '@/components/ui/avatar';
import { CommentsSheet } from '@/components/story/comments-sheet';
import { ReactorsSheet } from '@/components/story/viewers-sheet';
import { CachedImage } from '@/components/ui/cached-image';
import { ReactionTray } from '@/components/ui/reaction-tray';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { markPostActivityRead } from '@/data/activity-store';
import { relativeTime } from '@/data/api/stories';
import { appAlert, useDialog } from '@/data/dialog-store';
import { changePostPolicy, loadPost, reactToPost, removeMyPost, usePost, usePosts, type Post, type PostSlide } from '@/data/post-store';
import { busiestReactions, shownReaction } from '@/data/story-reactions';
import { showToast } from '@/data/toast-store';
import { usePostComments } from '@/hooks/use-post-comments';
import { t } from '@/i18n';

/** How long a photo stays, as in a story. A video stays for as long as it is. */
const PHOTO_MS = 6000;

/**
 * Posts and reels, seen as stories are: one picture at a time from edge to edge,
 * a bar for each, a tap on either side to go on or back.
 *
 * `list` is where it was opened from (`FEED`, `me` or someone's id): at the end
 * of one comes the next of that list. Opened from a link or a notification it is
 * on its own, and stays. `comments=1` and `reactions=1` open what a
 * notification was about.
 */
export default function PostScreen() {
  const params = useLocalSearchParams<{ id: string; list?: string; comments?: string; reactions?: string }>();
  const [id, setId] = useState(params.id);
  const [fromEnd, setFromEnd] = useState(false);
  const [muted, setMuted] = useState(false);
  const inList = usePosts(params.list ?? '').posts.filter((p) => !p.uploadStatus);
  const at = inList.findIndex((p) => p.id === id);
  const go = (to: Post | undefined, end: boolean) => {
    if (!to) return false;
    setFromEnd(end);
    setId(to.id);
    return true;
  };
  return (
    <PostView
      key={id}
      id={id}
      fromEnd={fromEnd}
      show={id === params.id ? (params.comments === '1' ? 'comments' : params.reactions === '1' ? 'reactors' : null) : null}
      muted={muted}
      onMute={() => setMuted((m) => !m)}
      onNext={() => {
        if (at >= 0 && !go(inList[at + 1], false)) leave();
      }}
      onPrevious={() => at > 0 && go(inList[at - 1], true)}
    />
  );
}

const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/stories'));

function PostView({
  id,
  fromEnd,
  show,
  muted,
  onMute,
  onNext,
  onPrevious,
}: {
  id: string;
  /** Come to from the one after it: at its last picture. */
  fromEnd: boolean;
  show: 'comments' | 'reactors' | null;
  muted: boolean;
  onMute: () => void;
  onNext: () => void;
  onPrevious: () => void;
}) {
  const insets = useSafeAreaInsets();
  const post = usePost(id);
  const [problem, setProblem] = useState<'gone' | 'failed' | null>(null);
  const [page, setPage] = useState(() => (fromEnd ? Math.max(0, (post?.slides.length ?? 1) - 1) : 0));
  const [pressed, setPressed] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  /** The slide whose video is there to be seen. */
  const [ready, setReady] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [open, setOpen] = useState(show);
  const [replyTo, setReplyTo] = useState<{ id: number; author: string } | null>(null);
  const own = post?.isOwn === true;
  // Whoever closed the comments still reads what is there, to remove it.
  const readable = !!post && (post.allowComments || (own && post.commentCount > 0));
  const commentsOpen = open === 'comments' && readable;
  const comments = usePostComments(id, commentsOpen);

  const load = useCallback(async () => {
    setProblem(null);
    const how = await loadPost(id);
    if (how !== 'ok') setProblem(how);
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  // Seen here is seen in the activity tab.
  const reactorsOpen = open === 'reactors' && own;
  useEffect(() => {
    if (own && commentsOpen) markPostActivityRead('post_comment', id);
  }, [own, commentsOpen, id]);
  useEffect(() => {
    if (reactorsOpen) markPostActivityRead('post_reaction', id);
  }, [reactorsOpen, id]);

  const remove = async () => {
    setDeleting(true);
    try {
      await removeMyPost(id);
      leave();
    } catch {
      // Still here, still posted: say so rather than pretend it went.
      setDeleting(false);
      showToast(t('posts.delete_failed'), 'error', 3200);
    }
  };

  const openMenu = (p: Post) => {
    const to = (label: string, patch: Parameters<typeof changePostPolicy>[1]) => ({
      text: t(label),
      onPress: () => void changePostPolicy(p.id, patch),
    });
    appAlert(
      t(p.kind === 'reel' ? 'posts.your_reel' : 'posts.your_post'),
      publishedTo(p.visibility, p.onlyCount, p.hideCount).label,
      [
        to(p.allowComments ? 'stories.comments_blocked_action' : 'stories.comments_allow_action', { allowComments: !p.allowComments }),
        ...(p.allowComments
          ? [to(p.commentsPrivate ? 'stories.comments_make_public' : 'stories.comments_make_private', { commentsPrivate: !p.commentsPrivate })]
          : []),
        to(p.allowReactions ? 'posts.block_reactions' : 'posts.allow_reactions', { allowReactions: !p.allowReactions }),
        {
          text: t('common.delete'),
          style: 'destructive' as const,
          onPress: () =>
            appAlert(t('posts.delete_title'), t('posts.delete_body'), [
              { text: t('common.cancel'), style: 'cancel' },
              { text: t('common.delete'), style: 'destructive', onPress: () => void remove() },
            ]),
        },
        { text: t('common.cancel'), style: 'cancel' as const },
      ],
    );
  };

  const slides = post?.slides ?? [];
  const slide = slides[Math.min(page, slides.length - 1)];
  const isVideo = slide?.kind === 'video';
  const next = () => (page < slides.length - 1 ? setPage(page + 1) : onNext());
  const previous = () => (page > 0 ? setPage(page - 1) : onPrevious());

  // Time stops while something is over it, and until a video can be seen.
  const focused = useIsFocused();
  const dialog = useDialog();
  const held = pressed || trayOpen || commentsOpen || reactorsOpen || deleting || !!dialog || !focused;
  const progress = useProgress(slide?.id, isVideo ? (slide.durationMs ?? PHOTO_MS) : PHOTO_MS, held || (isVideo && ready !== slide.id), next);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {slide ? <Slide key={slide.id} slide={slide} reel={post?.kind === 'reel'} paused={held} muted={muted} onReady={() => setReady(slide.id)} /> : null}
      <StoryVignette />

      {post ? (
        <View style={styles.sides}>
          {([['stories.previous', previous, 1], ['stories.next', next, 2]] as const).map(([label, act, flex]) => (
            <Pressable
              key={label}
              style={{ flex }}
              onPress={act}
              onLongPress={() => setPressed(true)}
              onPressOut={() => setPressed(false)}
              delayLongPress={160}
              accessibilityRole="button"
              accessibilityLabel={t(label)}
            />
          ))}
        </View>
      ) : null}

      <View style={[styles.top, { paddingTop: insets.top + Spacing.sm }]} pointerEvents="box-none">
        <View style={styles.bars} pointerEvents="none">
          {slides.map((one, i) => (
            <View key={one.id} style={styles.track}>
              {i < page ? <View style={styles.fill} /> : i === page ? <Running progress={progress} /> : null}
            </View>
          ))}
        </View>
        <View style={styles.header} pointerEvents="box-none">
          {post ? (
            <View style={styles.author} pointerEvents="none">
              <Avatar uri={post.authorAvatar} id={post.authorId} username={post.authorUsername} size={34} style={styles.avatar} />
              <View style={styles.names}>
                <Text style={styles.authorName} numberOfLines={1}>{post.authorName || post.authorUsername}</Text>
                <Audience post={post} />
              </View>
            </View>
          ) : (
            <View style={styles.author} />
          )}
          {isVideo ? (
            <HeaderButton icon={muted ? 'volume-mute' : 'volume-high'} label={t(muted ? 'posts.unmute' : 'posts.mute')} onPress={onMute} />
          ) : null}
          {post && own ? (
            <HeaderButton icon="ellipsis-horizontal" label={t('posts.options')} onPress={() => openMenu(post)} busy={deleting} />
          ) : null}
          <HeaderButton icon="close" label={t('common.close')} onPress={leave} />
        </View>
      </View>

      {post ? (
        <View style={[styles.low, { paddingBottom: insets.bottom + Spacing.sm }]} pointerEvents="box-none">
          {post.caption ? <Text style={styles.caption} numberOfLines={6}>{post.caption}</Text> : null}
          <Actions
            post={post}
            trayOpen={trayOpen}
            onTray={setTrayOpen}
            onComments={readable ? () => setOpen('comments') : undefined}
            onReactors={own ? () => setOpen('reactors') : undefined}
          />
        </View>
      ) : (
        <View style={styles.center} pointerEvents="box-none">
          {problem ? (
            <>
              <Text style={styles.missing}>{t(problem === 'gone' ? 'posts.not_available' : 'posts.open_failed')}</Text>
              {problem === 'failed' ? (
                <Pressable onPress={() => void load()} style={styles.retry} accessibilityRole="button">
                  <Text style={styles.retryText}>{t('posts.retry')}</Text>
                </Pressable>
              ) : null}
            </>
          ) : (
            <ActivityIndicator color={CameraColors.onStageMuted} />
          )}
        </View>
      )}

      {post ? (
        <CommentsSheet
          visible={commentsOpen}
          about={{
            id: post.id,
            isOwn: post.isOwn,
            allowComments: post.allowComments,
            allowAnonymousReplies: post.allowAnonReplies,
            commentsPrivate: post.commentsPrivate,
          }}
          words="posts"
          comments={comments.comments}
          state={comments.state}
          onRetry={() => void comments.load()}
          bottomInset={insets.bottom}
          onClose={() => {
            setOpen(null);
            setReplyTo(null);
          }}
          replyTo={replyTo}
          onReplyTo={(commentId, author) => setReplyTo({ id: Number(commentId), author })}
          onCancelReplyTo={() => setReplyTo(null)}
          canModerate={own}
          onDeleteComment={(commentId) => void comments.remove(Number(commentId))}
          onReact={(commentId, emoji) => void comments.react(Number(commentId), emoji)}
          onReply={(text, anonymous) => {
            void comments.add(text, anonymous, replyTo?.id);
            setReplyTo(null);
          }}
        />
      ) : null}
      <ReactorsSheet visible={reactorsOpen} postId={id} onClose={() => setOpen(null)} />
    </View>
  );
}

/** The bar of the picture on screen. It goes on from where it stopped, and starts again for another picture. */
function useProgress(id: string | undefined, ms: number, held: boolean, onEnd: () => void): SharedValue<number> {
  const progress = useSharedValue(0);
  const timed = useRef<string | undefined>(undefined);
  const now = useRef({ id, onEnd });
  now.current = { id, onEnd };
  // One that ends as somebody is already on the next must not skip that one too.
  const end = useCallback((ended: string) => {
    if (ended === now.current.id) now.current.onEnd();
  }, []);
  useEffect(() => {
    const fresh = timed.current !== id;
    timed.current = id;
    if (fresh) progress.value = 0;
    if (!id || held) {
      cancelAnimation(progress);
      return;
    }
    const left = fresh ? 1 : Math.min(1, Math.max(0.05, 1 - progress.value));
    progress.value = withTiming(1, { duration: Math.max(2000, ms) * left, easing: Easing.linear }, (done) => {
      if (done) runOnJS(end)(id);
    });
    return () => cancelAnimation(progress);
  }, [id, ms, held, progress, end]);
  return progress;
}

function Running({ progress }: { progress: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({ transform: [{ scaleX: Math.min(1, Math.max(0, progress.value)) }] }));
  return <Animated.View style={[styles.fill, styles.running, style]} />;
}

function HeaderButton({ icon, label, onPress, busy }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; busy?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={busy} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel={label}>
      {busy ? <ActivityIndicator color={CameraColors.onStage} /> : <Ionicons name={icon} size={24} color={CameraColors.onStage} />}
    </Pressable>
  );
}

/** Reacting, what others left, and the comments. */
function Actions({
  post,
  trayOpen,
  onTray: setTrayOpen,
  onComments,
  onReactors,
}: {
  post: Post;
  trayOpen: boolean;
  onTray: (open: boolean) => void;
  onComments?: () => void;
  onReactors?: () => void;
}) {
  const mine = shownReaction(post.myReactions);
  const total = post.reactions.reduce((n, r) => n + r.count, 0);

  const react = (emoji: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    void reactToPost(post.id, emoji);
  };

  if (!post.allowReactions && !onComments) return null;
  return (
    <View style={styles.actions}>
      {post.allowReactions ? (
        // Tap likes; hold for any other emoji. Once you reacted, it is the
        // emoji you left, and a tap takes it back.
        <Pressable
          onPress={() => react(mine ?? '❤️')}
          onLongPress={() => setTrayOpen(true)}
          delayLongPress={280}
          style={styles.action}
          accessibilityRole="button"
          accessibilityState={{ selected: !!mine }}
          accessibilityLabel={mine ? t('stories.reacted_with', { emoji: mine }) : t('stories.like')}
          accessibilityHint={t('stories.like_hold_hint')}
        >
          {mine && mine !== '❤️' ? (
            <Text style={styles.actionEmoji}>{mine}</Text>
          ) : (
            <Ionicons
              name={mine ? 'heart' : 'heart-outline'}
              size={27}
              color={mine ? CameraColors.live : CameraColors.onStage}
            />
          )}
        </Pressable>
      ) : null}
      {onComments ? (
        <Pressable
          onPress={onComments}
          style={styles.action}
          accessibilityRole="button"
          accessibilityLabel={`${t('stories.view_comments')}, ${post.commentCount}`}
        >
          <Ionicons name="chatbubble-outline" size={25} color={CameraColors.onStage} />
          {post.commentCount > 0 ? <Text style={styles.count}>{post.commentCount}</Text> : null}
        </Pressable>
      ) : null}
      {total > 0 ? (
        <Pressable
          onPress={onReactors}
          disabled={!onReactors}
          style={[styles.action, styles.left]}
          accessibilityRole={onReactors ? 'button' : 'text'}
          accessibilityLabel={`${t('stories.reactions')}: ${post.reactions.map((r) => `${r.emoji} ${r.count}`).join(', ')}`}
        >
          <Text style={styles.leftEmoji}>{busiestReactions(post.reactions, 3).join('')}</Text>
          <Text style={styles.count}>{total}</Text>
          {onReactors ? <Ionicons name="chevron-forward" size={16} color={CameraColors.onStageMuted} /> : null}
        </Pressable>
      ) : null}
      <ReactionTray
        visible={trayOpen}
        activeEmoji={mine}
        onClose={() => setTrayOpen(false)}
        onSelect={(emoji) => {
          setTrayOpen(false);
          react(emoji);
        }}
      />
    </View>
  );
}

function Audience({ post }: { post: Post }) {
  const { icon, label } = publishedTo(post.visibility, post.onlyCount, post.hideCount);
  return (
    <View style={styles.audience}>
      <Ionicons name={icon} size={12} color={CameraColors.onStage} />
      <Text style={styles.audienceText} numberOfLines={1}>
        {label}
        {'  ·  '}
        {relativeTime(post.createdAt)}
      </Text>
    </View>
  );
}

/** A reel fills the screen. A photo is seen whole, over itself out of focus. */
function Slide({ slide, reel, paused, muted, onReady }: { slide: PostSlide; reel: boolean; paused: boolean; muted: boolean; onReady: () => void }) {
  const behind = useLocalMedia(slide.kind === 'image' ? slide.uri : '', 'image/jpeg');
  if (slide.kind === 'image') {
    return (
      <View style={StyleSheet.absoluteFill}>
        {behind ? <Image source={{ uri: behind }} style={[StyleSheet.absoluteFill, styles.behind]} contentFit="cover" blurRadius={40} /> : null}
        <CachedImage url={slide.uri} style={StyleSheet.absoluteFill} contentFit="contain" />
      </View>
    );
  }
  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Its first frame is under it, so that it is never blank while the file comes. */}
      <SlideThumb uri={slide.uri} kind="video" style={styles.whole} contentFit={reel ? 'cover' : 'contain'} />
      <StoryVideo url={slide.uri} active paused={paused} muted={muted} contentFit={reel ? 'cover' : 'contain'} onReady={onReady} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CameraColors.stage },
  whole: { width: '100%', height: '100%' },
  behind: { opacity: 0.55 },
  sides: { ...StyleSheet.absoluteFillObject, flexDirection: 'row' },
  top: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: Spacing.md },
  bars: { flexDirection: 'row', gap: 4, paddingTop: Spacing.sm },
  track: { flex: 1, height: 2.5, borderRadius: Radii.pill, overflow: 'hidden', backgroundColor: CameraColors.onStageFaint },
  fill: { width: '100%', height: '100%', borderRadius: Radii.pill, backgroundColor: CameraColors.onStage },
  running: { transformOrigin: 'left' },
  header: { flexDirection: 'row', alignItems: 'center', paddingTop: Spacing.sm },
  headerBtn: { width: Sizes.hitTarget, height: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center' },
  author: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  avatar: { borderRadius: Radii.pill },
  names: { flex: 1 },
  authorName: { ...Typography.bodyStrong, color: CameraColors.onStage },
  low: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: Spacing.sm },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.xl },
  missing: { ...Typography.callout, color: CameraColors.onStageMuted, textAlign: 'center' },
  retry: { minHeight: Sizes.iconButton, paddingHorizontal: Spacing.lg, justifyContent: 'center' },
  retryText: { ...Typography.bodyStrong, color: CameraColors.onStage },
  actions: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm, paddingTop: Spacing.sm },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minWidth: Sizes.iconButton,
    minHeight: Sizes.iconButton,
    paddingHorizontal: Spacing.sm,
  },
  actionEmoji: { fontSize: 25, lineHeight: 31 },
  left: { marginLeft: 'auto' },
  leftEmoji: { fontSize: 16, lineHeight: 21 },
  count: { ...Typography.label, fontSize: 15, fontWeight: '700', color: CameraColors.onStage, fontVariant: ['tabular-nums'] },
  caption: { ...Typography.body, color: CameraColors.onStage, paddingHorizontal: Spacing.sm },
  audience: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  audienceText: { ...Typography.micro, color: CameraColors.onStage, flexShrink: 1 },
});
