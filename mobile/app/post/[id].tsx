import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { publishedTo } from '@/components/camera/audience-picker';
import { SlideThumb, useLocalMedia } from '@/components/post/slide-thumb';
import { CommentsSheet } from '@/components/story/comments-sheet';
import { ReactorsSheet } from '@/components/story/viewers-sheet';
import { CachedImage } from '@/components/ui/cached-image';
import { ReactionTray } from '@/components/ui/reaction-tray';
import { Text } from '@/components/ui/text';
import { CameraColors, Sizes, Spacing, Typography } from '@/constants/theme';
import { markPostActivityRead } from '@/data/activity-store';
import { appAlert } from '@/data/dialog-store';
import { changePostPolicy, loadPost, reactToPost, removeMyPost, usePost, type Post, type PostSlide } from '@/data/post-store';
import { busiestReactions, shownReaction } from '@/data/story-reactions';
import { showToast } from '@/data/toast-store';
import { usePostComments } from '@/hooks/use-post-comments';
import { t } from '@/i18n';

const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)/stories'));

/**
 * One post or reel, full screen: the carousel, what people left on it, then who
 * and what.
 *
 * It is the same from a profile and from the Stories tab.
 *
 * Opens from the grid with what the grid already holds, so the pictures are on
 * screen at once, and asks the server for the rest. `comments=1` and
 * `reactions=1` open what a notification was about.
 */
export default function PostScreen() {
  const params = useLocalSearchParams<{ id: string; comments?: string; reactions?: string }>();
  const { id } = params;
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const post = usePost(id);
  const [problem, setProblem] = useState<'gone' | 'failed' | null>(null);
  const [page, setPage] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [open, setOpen] = useState<'comments' | 'reactors' | null>(
    params.comments === '1' ? 'comments' : params.reactions === '1' ? 'reactors' : null,
  );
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

  // A reel fills the height it can; a post keeps the 4:5 it was framed in.
  const reel = post?.kind === 'reel';
  const slideH = reel ? Math.min(Math.round((W * 16) / 9), Math.round(H * 0.72)) : Math.round((W * 5) / 4);

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.header}>
          <Pressable
            onPress={() => leave()}
            hitSlop={10}
            style={styles.headerBtn}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
          >
            <Ionicons name="chevron-back" size={26} color={CameraColors.onStage} />
          </Pressable>
          <View style={styles.author}>
            {post?.authorAvatar ? (
              <CachedImage url={post.authorAvatar} style={styles.avatar} contentFit="cover" />
            ) : null}
            <Text style={styles.authorName} numberOfLines={1}>
              {post?.authorName || post?.authorUsername || ''}
            </Text>
          </View>
          {post && own ? (
            <Pressable
              onPress={() => openMenu(post)}
              disabled={deleting}
              hitSlop={10}
              style={styles.headerBtn}
              accessibilityRole="button"
              accessibilityLabel={t('posts.options')}
            >
              {deleting ? (
                <ActivityIndicator color={CameraColors.onStage} />
              ) : (
                <Ionicons name="ellipsis-horizontal" size={24} color={CameraColors.onStage} />
              )}
            </Pressable>
          ) : (
            <View style={styles.headerBtn} />
          )}
        </View>

        {!post ? (
          <View style={styles.center}>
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
        ) : (
          <ScrollView contentContainerStyle={styles.body}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              style={{ width: W, height: slideH }}
              onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / W))}
            >
              {post.slides.map((slide, index) => (
                <View key={slide.id} style={{ width: W, height: slideH }}>
                  <Slide slide={slide} active={index === page} contain={reel} />
                </View>
              ))}
            </ScrollView>

            {post.slides.length > 1 ? (
              <View style={styles.dots}>
                {post.slides.map((slide, index) => (
                  <View key={slide.id} style={[styles.dot, index === page && styles.dotOn]} />
                ))}
              </View>
            ) : null}

            <Actions
              post={post}
              onComments={readable ? () => setOpen('comments') : undefined}
              onReactors={own ? () => setOpen('reactors') : undefined}
            />

            <View style={styles.meta}>
              {post.caption ? <Text style={styles.caption}>{post.caption}</Text> : null}
              <Audience post={post} />
            </View>
          </ScrollView>
        )}
      </SafeAreaView>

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

/** Reacting, what others left, and the comments. */
function Actions({ post, onComments, onReactors }: { post: Post; onComments?: () => void; onReactors?: () => void }) {
  const [trayOpen, setTrayOpen] = useState(false);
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
      <Ionicons name={icon} size={14} color={CameraColors.onStageMuted} />
      <Text style={styles.audienceText}>
        {label}
        {'  ·  '}
        {new Date(post.createdAt).toLocaleDateString()}
      </Text>
    </View>
  );
}

function Slide({ slide, active, contain }: { slide: PostSlide; active: boolean; contain: boolean }) {
  if (slide.kind === 'image') {
    return <CachedImage url={slide.uri} style={styles.fill} contentFit="cover" />;
  }
  return <VideoSlide slide={slide} active={active} contain={contain} />;
}

/**
 * A video slide. Plays while it is the slide on screen, muted until tapped:
 * sound that starts without being asked for is the fastest way to make
 * someone close an app.
 */
function VideoSlide({ slide, active, contain }: { slide: PostSlide; active: boolean; contain: boolean }) {
  // Server bytes are authenticated, so the player cannot be handed a URL: the
  // file has to be on the device first.
  const local = useLocalMedia(slide.uri, 'video/mp4');
  const [muted, setMuted] = useState(true);
  const player = useVideoPlayer(local, (p) => {
    p.loop = true;
    p.muted = true;
  });

  useEffect(() => {
    if (!local) return;
    if (active) player.play();
    else {
      player.pause();
      player.currentTime = 0;
    }
  }, [local, active, player]);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  return (
    <Pressable
      style={styles.fill}
      onPress={() => setMuted((m) => !m)}
      accessibilityRole="button"
      accessibilityLabel={t(muted ? 'posts.unmute' : 'posts.mute')}
    >
      {/* The first frame sits underneath, so the slide is never blank while
          the file downloads. */}
      <SlideThumb uri={slide.uri} kind="video" style={styles.fill} contentFit={contain ? 'contain' : 'cover'} />
      {local ? (
        <VideoView
          player={player}
          style={StyleSheet.absoluteFill}
          contentFit={contain ? 'contain' : 'cover'}
          nativeControls={false}
          allowsFullscreen={false}
          allowsPictureInPicture={false}
        />
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator color={CameraColors.onStage} />
        </View>
      )}
      <View style={styles.sound}>
        <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={16} color={CameraColors.onStage} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: CameraColors.stage },
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
    height: 52,
    gap: Spacing.xs,
  },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  author: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: CameraColors.surface },
  authorName: { ...Typography.name, color: CameraColors.onStage, flexShrink: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: Spacing.xl },
  missing: { ...Typography.callout, color: CameraColors.onStageMuted, textAlign: 'center' },
  retry: { minHeight: Sizes.iconButton, paddingHorizontal: Spacing.lg, justifyContent: 'center' },
  retryText: { ...Typography.bodyStrong, color: CameraColors.onStage },
  body: { paddingBottom: Spacing.xxl },
  fill: { width: '100%', height: '100%', backgroundColor: CameraColors.stage },
  loading: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  sound: {
    position: 'absolute',
    right: Spacing.md,
    bottom: Spacing.md,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: CameraColors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: Spacing.md },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: CameraColors.onStageFaint },
  dotOn: { backgroundColor: CameraColors.onStage },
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
  meta: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, gap: Spacing.sm },
  caption: { ...Typography.body, color: CameraColors.onStage },
  audience: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  audienceText: { ...Typography.caption, color: CameraColors.onStageMuted },
});
