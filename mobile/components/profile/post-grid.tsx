import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { publishedTo } from '@/components/camera/audience-picker';
import { SlideThumb } from '@/components/post/slide-thumb';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { askAboutFailed } from '@/data/failed-publish';
import { discardPendingPost, loadMorePosts, refreshPosts, retryPostPublish, usePosts, type Post } from '@/data/post-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const COLUMNS = 3;
const GAP = 2;

/**
 * Someone's posts and reels, three across.
 *
 * `author` is `me` on my own profile, or another person's id, who then sees
 * only what they were let see. Someone else's empty grid is not drawn at all:
 * "no posts" and "none you may see" must look the same.
 *
 * Plain views rather than a list: it sits inside the profile's own scroll
 * view, and older ones come a page at a time, when asked for.
 */
export function PostGrid({ author }: { author: string }) {
  const { colors } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  // The grid's own width: it sits inside padded content (see MomentGrid).
  const [width, setWidth] = useState<number | null>(null);
  const { posts, loading, loaded, error, more } = usePosts(author);
  const mine = author === 'me';

  useEffect(() => {
    void refreshPosts(author);
  }, [author]);

  if (!mine && posts.length === 0) return null;

  const tile = Math.floor(((width ?? windowWidth) - GAP * (COLUMNS - 1)) / COLUMNS);

  return (
    <View
      style={styles.root}
      onLayout={(e) => {
        const next = Math.floor(e.nativeEvent.layout.width);
        if (next > 0 && next !== width) setWidth(next);
      }}
    >
      <View style={styles.heading}>
        <Text style={[styles.title, { color: colors.text }]}>{t('posts.grid_title')}</Text>
        {mine ? (
          <Pressable
            onPress={() => router.push('/camera?mode=post')}
            hitSlop={8}
            style={({ pressed }) => [styles.add, { borderColor: colors.border }, pressed && { backgroundColor: colors.surfaceMuted }]}
            accessibilityRole="button"
            accessibilityLabel={t('posts.new_post')}
          >
            <Ionicons name="add" size={18} color={colors.text} />
            <Text style={[styles.addText, { color: colors.text }]}>{t('posts.new')}</Text>
          </Pressable>
        ) : null}
      </View>

      {posts.length === 0 ? (
        <View style={styles.empty}>
          {!loaded && loading ? (
            <ActivityIndicator color={colors.textMuted} />
          ) : error ? (
            <>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{t('posts.load_failed')}</Text>
              <Pressable onPress={() => void refreshPosts(author)} hitSlop={8} accessibilityRole="button">
                <Text style={[styles.retry, { color: colors.primary }]}>{t('posts.retry')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Ionicons name="camera-outline" size={28} color={colors.textMuted} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>{t('posts.empty')}</Text>
            </>
          )}
        </View>
      ) : (
        <View style={styles.grid}>
          {posts.map((post) => (
            <Tile key={post.id} post={post} size={tile} showAudience={mine} />
          ))}
        </View>
      )}
      {more && posts.length > 0 ? (
        <Pressable
          onPress={() => void loadMorePosts(author)}
          disabled={loading}
          style={styles.more}
          accessibilityRole="button"
          accessibilityState={{ busy: loading }}
        >
          {loading ? (
            <ActivityIndicator color={colors.textMuted} />
          ) : (
            <Text style={[styles.retry, { color: colors.primary }]}>{t('posts.more')}</Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

function Tile({ post, size, showAudience }: { post: Post; size: number; showAudience: boolean }) {
  const { colors } = useTheme();
  const cover = post.slides[0];
  const failed = post.uploadStatus === 'failed';
  const audience = publishedTo(post.visibility, post.onlyCount, post.hideCount);

  const open = () => {
    // A tile that never reached the server has nothing to open; tapping a
    // failed one tries again.
    if (failed) askAboutFailed({ retry: () => retryPostPublish(post.id), discard: () => discardPendingPost(post.id) });
    else if (!post.uploadStatus) router.push({ pathname: '/post/[id]', params: { id: post.id } });
  };

  return (
    <Pressable
      onPress={open}
      style={[styles.tile, { width: size, height: Math.round((size * 5) / 4), backgroundColor: colors.surfaceMuted }]}
      accessibilityRole="button"
      accessibilityLabel={
        failed
          ? t('posts.retry_upload')
          : `${t(post.kind === 'reel' ? 'posts.open_reel' : 'posts.open_post')}${showAudience ? `, ${audience.label}` : ''}`
      }
    >
      {cover ? <SlideThumb uri={cover.uri} kind={cover.kind} style={styles.tileImage} /> : null}

      {post.kind === 'reel' || post.slides.length > 1 ? (
        <View style={[styles.badge, styles.badgeRight]}>
          <Ionicons
            name={post.kind === 'reel' ? 'film-outline' : 'copy-outline'}
            size={14}
            color={CameraColors.onStage}
          />
        </View>
      ) : null}

      {showAudience ? (
        <View style={[styles.badge, styles.badgeLeft]}>
          <Ionicons name={audience.icon} size={13} color={CameraColors.onStage} />
        </View>
      ) : null}

      {post.uploadStatus ? (
        <View style={styles.pending}>
          {failed ? (
            <>
              <Ionicons name="refresh" size={20} color={CameraColors.onStage} />
              <Text style={styles.pendingText}>{t('posts.retry_upload')}</Text>
            </>
          ) : (
            <ActivityIndicator color={CameraColors.onStage} />
          )}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: Spacing.xl },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    marginBottom: Spacing.md,
  },
  title: { ...Typography.h3 },
  add: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 34,
    paddingLeft: Spacing.sm,
    paddingRight: Spacing.md,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  addText: { ...Typography.label },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xxl, paddingHorizontal: Spacing.xl },
  emptyText: { ...Typography.callout, textAlign: 'center' },
  retry: { ...Typography.label },
  more: { minHeight: Sizes.iconButton, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  tile: { overflow: 'hidden' },
  tileImage: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    top: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: CameraColors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRight: { right: 6 },
  badgeLeft: { left: 6 },
  pending: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: CameraColors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  pendingText: { ...Typography.micro, color: CameraColors.onStage },
});
