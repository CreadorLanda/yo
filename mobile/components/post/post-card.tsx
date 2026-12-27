import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { memo, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { publishedTo } from '@/components/camera/audience-picker';
import { LoopingVideo } from '@/components/camera/looping-video';
import { SlideThumb } from '@/components/post/slide-thumb';
import { StoryVideo } from '@/components/story/story-video';
import { Avatar } from '@/components/ui/avatar';
import { CommentsSheet } from '@/components/story/comments-sheet';
import { ReactorsSheet } from '@/components/story/viewers-sheet';
import { ReactionTray } from '@/components/ui/reaction-tray';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { markPostActivityRead } from '@/data/activity-store';
import { relativeTime } from '@/data/api/stories';
import { appAlert, useDialog } from '@/data/dialog-store';
import { mediaIdFromURL } from '@/data/media-cache';
import { changePostPolicy, reactToPost, removeMyPost, type Post } from '@/data/post-store';
import { busiestReactions, shownReaction } from '@/data/story-reactions';
import { showToast } from '@/data/toast-store';
import { usePostComments } from '@/hooks/use-post-comments';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Shared by Stories, profile posts and links. Only the reader changes the page. */
export const PostCard = memo(function PostCard({
  post,
  active,
  show = null,
  onDeleted,
}: {
  post: Post;
  active: boolean;
  show?: 'comments' | 'reactors' | null;
  onDeleted?: () => void;
}) {
  const { id, slides, isOwn: own } = post;
  const reel = post.kind === 'reel';
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState(0);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [open, setOpen] = useState(show);
  const [replyTo, setReplyTo] = useState<{ id: number; author: string } | null>(null);
  // Whoever closed the comments still reads what is there, to remove it.
  const readable = post.allowComments || (own && post.commentCount > 0);
  const commentsOpen = open === 'comments' && readable;
  const comments = usePostComments(id, commentsOpen);

  // Seen here is seen in the activity tab.
  const reactorsOpen = !reel && open === 'reactors' && own;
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
      onDeleted?.();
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
        ...(!reel && p.allowComments
          ? [to(p.commentsPrivate ? 'stories.comments_make_public' : 'stories.comments_make_private', { commentsPrivate: !p.commentsPrivate })]
          : []),
        ...(!reel ? [to(p.allowReactions ? 'posts.block_reactions' : 'posts.allow_reactions', { allowReactions: !p.allowReactions })] : []),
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

  const dialog = useDialog();
  const playing = active && !paused && !commentsOpen && !reactorsOpen && !trayOpen && !dialog && !deleting;
  const mediaHeight = Math.round(Math.min(width * (reel ? 16 / 9 : 5 / 4), height * 0.72));
  const many = slides.length > 1;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Avatar uri={post.authorAvatar} id={post.authorId} username={post.authorUsername} size={36} style={styles.avatar} />
        <View style={styles.names}>
          <Text style={[Typography.name, { color: colors.text }]} numberOfLines={1}>{post.authorName || post.authorUsername}</Text>
          <Audience post={post} />
        </View>
        {own ? (
          <Pressable onPress={() => openMenu(post)} disabled={deleting} style={styles.action} accessibilityRole="button" accessibilityLabel={t('posts.options')}>
            {deleting ? <ActivityIndicator color={colors.text} /> : <Ionicons name="ellipsis-horizontal" size={24} color={colors.text} />}
          </Pressable>
        ) : null}
      </View>
      <View style={{ width, height: mediaHeight, backgroundColor: colors.surfaceMuted }}>
        <ScrollView
          key={width}
          horizontal
          pagingEnabled
          directionalLockEnabled
          nestedScrollEnabled
          bounces={false}
          scrollEnabled={many}
          contentOffset={{ x: page * width, y: 0 }}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => {
            setPage(Math.max(0, Math.min(slides.length - 1, Math.round(e.nativeEvent.contentOffset.x / width))));
            setPaused(false);
          }}
        >
          {slides.map((slide, i) => (
            <View key={slide.id} style={{ width, height: mediaHeight }}>
              {slide.kind === 'video' && i === page && active ? (
                <>
                  {mediaIdFromURL(slide.uri) ? (
                    <StoryVideo url={slide.uri} active paused={!playing} muted={muted} contentFit="contain" />
                  ) : (
                    <LoopingVideo uri={slide.uri} playing={playing} muted={muted} />
                  )}
                  <Pressable
                    style={styles.overlay}
                    onPress={() => setPaused((v) => !v)}
                    accessibilityRole="button"
                    accessibilityLabel={t(paused ? 'posts.play_video' : 'posts.pause_video')}
                  >
                    {paused ? <Ionicons name="play-circle" size={Sizes.hitTarget} color={CameraColors.onStage} /> : null}
                  </Pressable>
                  <Pressable
                    style={styles.sound}
                    onPress={() => setMuted((v) => !v)}
                    accessibilityRole="button"
                    accessibilityLabel={t(muted ? 'posts.unmute' : 'posts.mute')}
                  >
                    <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={20} color={CameraColors.onStage} />
                  </Pressable>
                </>
              ) : (
                <SlideThumb uri={slide.uri} kind={slide.kind} style={styles.whole} contentFit="contain" />
              )}
            </View>
          ))}
        </ScrollView>
        {many ? (
          <View style={styles.index} pointerEvents="none">
            <Text style={styles.indexText}>{page + 1}/{slides.length}</Text>
          </View>
        ) : null}
      </View>
      <Actions
        post={post}
        trayOpen={trayOpen}
        onTray={setTrayOpen}
        onComments={readable ? () => setOpen('comments') : undefined}
        onReactors={own ? () => setOpen('reactors') : undefined}
      />
      {post.caption ? <Text style={[styles.caption, { color: colors.text }]}>{post.caption}</Text> : null}

      {commentsOpen ? (
        <CommentsSheet
          visible={commentsOpen}
          about={{
            id: post.id,
            isOwn: post.isOwn,
            allowComments: post.allowComments,
            allowAnonymousReplies: !reel && post.allowAnonReplies,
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
      {reactorsOpen ? <ReactorsSheet visible postId={id} onClose={() => setOpen(null)} /> : null}
    </View>
  );
});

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
  const { colors } = useTheme();
  const canReact = post.kind !== 'reel' && post.allowReactions;
  const mine = shownReaction(post.myReactions);
  const total = post.reactions.reduce((n, r) => n + r.count, 0);

  const react = (emoji: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    void reactToPost(post.id, emoji);
  };

  if (!canReact && !onComments) return null;
  return (
    <View style={styles.actions}>
      {canReact ? (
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
              color={mine ? colors.danger : colors.text}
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
          <Ionicons name="chatbubble-outline" size={25} color={colors.text} />
          {post.commentCount > 0 ? <Text style={[styles.count, { color: colors.text }]}>{post.commentCount}</Text> : null}
        </Pressable>
      ) : null}
      {canReact && total > 0 ? (
        <Pressable
          onPress={onReactors}
          disabled={!onReactors}
          style={[styles.action, styles.left]}
          accessibilityRole={onReactors ? 'button' : 'text'}
          accessibilityLabel={`${t('stories.reactions')}: ${post.reactions.map((r) => `${r.emoji} ${r.count}`).join(', ')}`}
        >
          <Text style={styles.leftEmoji}>{busiestReactions(post.reactions, 3).join('')}</Text>
          <Text style={[styles.count, { color: colors.text }]}>{total}</Text>
          {onReactors ? <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} /> : null}
        </Pressable>
      ) : null}
      {canReact && trayOpen ? (
        <ReactionTray
          visible
          activeEmoji={mine}
          onClose={() => setTrayOpen(false)}
          onSelect={(emoji) => {
            setTrayOpen(false);
            react(emoji);
          }}
        />
      ) : null}
    </View>
  );
}

function Audience({ post }: { post: Post }) {
  const { colors } = useTheme();
  const { icon, label } = publishedTo(post.visibility, post.onlyCount, post.hideCount);
  return (
    <View style={styles.audience}>
      <Ionicons name={icon} size={12} color={colors.textSecondary} />
      <Text style={[styles.audienceText, { color: colors.textSecondary }]} numberOfLines={1}>
        {label}
        {'  ·  '}
        {relativeTime(post.createdAt)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: Spacing.xl },
  whole: { width: '100%', height: '100%' },
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  index: { position: 'absolute', top: Spacing.md, right: Spacing.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radii.pill, backgroundColor: CameraColors.scrim },
  indexText: { ...Typography.label, color: CameraColors.onStage, fontVariant: ['tabular-nums'] },
  sound: { position: 'absolute', bottom: Spacing.md, right: Spacing.md, alignItems: 'center', justifyContent: 'center', width: Sizes.hitTarget, height: Sizes.hitTarget, borderRadius: Radii.pill, backgroundColor: CameraColors.scrim },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  avatar: { borderRadius: Radii.pill },
  names: { flex: 1 },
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
  count: { ...Typography.label, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  caption: { ...Typography.body, paddingHorizontal: Spacing.lg, paddingTop: Spacing.xs },
  audience: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  audienceText: { ...Typography.micro, flexShrink: 1 },
});
