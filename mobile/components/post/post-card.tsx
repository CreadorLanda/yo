import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { memo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { LoopingVideo } from '@/components/camera/looping-video';
import { SlideThumb, useLocalMedia } from '@/components/post/slide-thumb';
import { StoryVignette } from '@/components/story/story-vignette';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { relativeTime } from '@/data/api/stories';
import { reactToPost, retryPostPublish, type Post, type PostSlide } from '@/data/post-store';
import { shownReaction } from '@/data/story-reactions';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * A post or a reel in the Stories tab, each as what it is. A post is a card on
 * the page: who, the photos to go through, what was said. A reel is a video and
 * nothing else, upright, with the words on it.
 */
export const PostCard = memo(function PostCard({ post, width, playing }: { post: Post; width: number; /** The reel in view. */ playing: boolean }) {
  return post.kind === 'reel' ? <Reel post={post} width={width} playing={playing} /> : <Photos post={post} width={width} />;
});

/** What a tap on it does: one that did not go is sent again, and one on its way has no page yet. */
function openPost(post: Post, comments = false) {
  if (post.uploadStatus === 'failed') retryPostPublish(post.id);
  else if (!post.uploadStatus) router.push(comments ? `/post/${post.id}?comments=1` : `/post/${post.id}`);
}

const labelOf = (post: Post) =>
  post.uploadStatus === 'failed'
    ? t('posts.retry_upload')
    : [t(post.kind === 'reel' ? 'posts.open_reel' : 'posts.open_post'), nameOf(post), post.caption].filter(Boolean).join(', ');
const nameOf = (post: Post) => post.authorName || post.authorUsername;

function Photos({ post, width }: { post: Post; width: number }) {
  const { colors } = useTheme();
  const [page, setPage] = useState(0);
  const height = Math.round((width * 5) / 4);
  const many = post.slides.length > 1;
  return (
    <View style={styles.card}>
      <Who post={post} ink={colors.text} soft={colors.textSecondary} />
      <View style={{ width, height, backgroundColor: colors.surfaceMuted }}>
        <ScrollView
          horizontal
          pagingEnabled
          scrollEnabled={many}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={64}
          onScroll={(e) => setPage(Math.max(0, Math.min(post.slides.length - 1, Math.round(e.nativeEvent.contentOffset.x / width))))}
        >
          {post.slides.map((slide) => (
            <Pressable key={slide.id} onPress={() => openPost(post)} style={{ width, height }} accessibilityRole="button" accessibilityLabel={labelOf(post)}>
              <SlideThumb uri={slide.uri} kind={slide.kind} style={styles.fill} />
              {slide.kind === 'video' ? (
                <View style={styles.play}>
                  <Ionicons name="play" size={26} color={CameraColors.onStage} />
                </View>
              ) : null}
            </Pressable>
          ))}
        </ScrollView>
        {many ? (
          <View style={styles.count} pointerEvents="none">
            <Text style={styles.countText}>{`${page + 1}/${post.slides.length}`}</Text>
          </View>
        ) : null}
        <OnItsWay post={post} />
      </View>
      <Left post={post} ink={colors.text} />
      {post.caption ? (
        <Text style={[styles.caption, { color: colors.text }]} numberOfLines={3}>
          <Text style={[Typography.bodyStrong, { color: colors.text }]}>{nameOf(post)}</Text>
          {`  ${post.caption}`}
        </Text>
      ) : null}
    </View>
  );
}

function Reel({ post, width, playing }: { post: Post; width: number; playing: boolean }) {
  const { height: screen } = useWindowDimensions();
  const [muted, setMuted] = useState(true);
  const slide = post.slides[0];
  // Upright, and with some of the page around it: what is next can be seen to be there.
  const height = Math.round(Math.min((width * 16) / 9, screen * 0.74));
  return (
    <View style={[styles.reel, { width, height }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => openPost(post)} accessibilityRole="button" accessibilityLabel={labelOf(post)}>
        {slide ? <Clip slide={slide} playing={playing} muted={muted} /> : null}
        <StoryVignette />
      </Pressable>
      <View style={styles.top} pointerEvents="box-none">
        <View style={styles.names} pointerEvents="none">
          <Who post={post} ink={CameraColors.onStage} soft={CameraColors.onStage} />
        </View>
        {/* Up here: the button of the camera lies over the corner below. */}
        <Pressable
          onPress={() => setMuted((m) => !m)}
          style={styles.sound}
          accessibilityRole="button"
          accessibilityLabel={t(muted ? 'posts.unmute' : 'posts.mute')}
        >
          <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={20} color={CameraColors.onStage} />
        </Pressable>
      </View>
      <View style={styles.low} pointerEvents="box-none">
        <View style={styles.words} pointerEvents="none">
          {post.caption ? <Text style={[Typography.body, { color: CameraColors.onStage }]} numberOfLines={2}>{post.caption}</Text> : null}
        </View>
        <Left post={post} ink={CameraColors.onStage} />
      </View>
      <OnItsWay post={post} />
    </View>
  );
}

/** Its first frame, and the video over it while it is the one in view: there is one player at a time. */
function Clip({ slide, playing, muted }: { slide: PostSlide; playing: boolean; muted: boolean }) {
  const local = useLocalMedia(slide.uri, 'video/mp4');
  return (
    <>
      <SlideThumb uri={slide.uri} kind="video" style={styles.fill} />
      {playing && local ? <LoopingVideo uri={local} playing muted={muted} /> : null}
      {playing && !local ? (
        <View style={styles.wait}>
          <ActivityIndicator color={CameraColors.onStage} />
        </View>
      ) : null}
    </>
  );
}

function Who({ post, ink, soft }: { post: Post; ink: string; soft: string }) {
  return (
    <View style={styles.who} pointerEvents="none">
      <Avatar uri={post.authorAvatar} id={post.authorId} username={post.authorUsername} size={36} style={styles.face} />
      <View style={styles.names}>
        <Text style={[Typography.name, { color: ink }]} numberOfLines={1}>{nameOf(post)}</Text>
        <Text style={[Typography.micro, { color: soft }]} numberOfLines={1}>{relativeTime(post.createdAt)}</Text>
      </View>
    </View>
  );
}

/** Reacting, and the way to the comments. */
function Left({ post, ink }: { post: Post; ink: string }) {
  const { colors } = useTheme();
  const mine = shownReaction(post.myReactions);
  const total = post.reactions.reduce((n, r) => n + r.count, 0);
  const readable = post.allowComments || (post.isOwn && post.commentCount > 0);
  if (post.uploadStatus || (!post.allowReactions && !readable)) return <View style={styles.none} />;
  return (
    <View style={styles.left}>
      {post.allowReactions ? (
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            void reactToPost(post.id, mine ?? '❤️');
          }}
          style={styles.act}
          accessibilityRole="button"
          accessibilityState={{ selected: !!mine }}
          accessibilityLabel={mine ? t('stories.reacted_with', { emoji: mine }) : t('stories.like')}
        >
          {mine && mine !== '❤️' ? <Text style={styles.emoji}>{mine}</Text> : <Ionicons name={mine ? 'heart' : 'heart-outline'} size={25} color={mine ? colors.danger : ink} />}
          {total > 0 ? <Text style={[styles.number, { color: ink }]}>{total}</Text> : null}
        </Pressable>
      ) : null}
      {readable ? (
        <Pressable onPress={() => openPost(post, true)} style={styles.act} accessibilityRole="button" accessibilityLabel={`${t('stories.view_comments')}, ${post.commentCount}`}>
          <Ionicons name="chatbubble-outline" size={23} color={ink} />
          {post.commentCount > 0 ? <Text style={[styles.number, { color: ink }]}>{post.commentCount}</Text> : null}
        </Pressable>
      ) : null}
    </View>
  );
}

/** Over one that has not reached the server. A tap goes through to what is under it. */
function OnItsWay({ post }: { post: Post }) {
  if (!post.uploadStatus) return null;
  return (
    <View style={styles.way} pointerEvents="none">
      {post.uploadStatus === 'failed' ? (
        <>
          <Ionicons name="refresh" size={26} color={CameraColors.onStage} />
          <Text style={[Typography.label, { color: CameraColors.onStage }]}>{t('posts.retry_upload')}</Text>
        </>
      ) : (
        <ActivityIndicator color={CameraColors.onStage} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: Spacing.xl },
  fill: { width: '100%', height: '100%' },
  who: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  face: { borderRadius: Radii.pill },
  names: { flex: 1 },
  play: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  count: { position: 'absolute', top: Spacing.md, right: Spacing.md, paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, borderRadius: Radii.pill, backgroundColor: CameraColors.scrim },
  countText: { ...Typography.micro, fontWeight: '700', color: CameraColors.onStage, fontVariant: ['tabular-nums'] },
  caption: { ...Typography.body, paddingHorizontal: Spacing.lg },
  reel: { overflow: 'hidden', backgroundColor: CameraColors.stage, marginBottom: Spacing.xl },
  top: { position: 'absolute', top: Spacing.xs, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', paddingRight: Spacing.sm },
  low: { position: 'absolute', left: 0, right: 0, bottom: Spacing.xs },
  words: { paddingHorizontal: Spacing.lg },
  sound: { width: Sizes.hitTarget, height: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center' },
  wait: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  left: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm },
  none: { height: Spacing.md },
  act: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minWidth: Sizes.hitTarget, minHeight: Sizes.hitTarget, paddingHorizontal: Spacing.sm },
  emoji: { fontSize: 22, lineHeight: 28 },
  number: { ...Typography.label, fontWeight: '700', fontVariant: ['tabular-nums'] },
  way: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, backgroundColor: CameraColors.scrim },
});
