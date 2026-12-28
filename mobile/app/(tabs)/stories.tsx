import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useIsFocused } from '@react-navigation/native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Pressable, StyleSheet, View, type ViewToken } from 'react-native';

import { PostCard } from '@/components/post/post-card';
import { StoryFaces } from '@/components/story/story-faces';
import { TabTitle, useTabRoom } from '@/components/ui/tab-title';
import { Text } from '@/components/ui/text';
import { Radii, Shadows, Sizes, Spacing, Typography } from '@/constants/theme';
import { useCurrentUser } from '@/data/auth-store';
import { refreshCollabs, usePendingCollabInvites } from '@/data/collab-store';
import { refreshRunningLives, useRunningLives } from '@/data/live-store';
import { FEED, loadMorePosts, refreshPosts, usePosts, type Post } from '@/data/post-store';
import { storyPosts } from '@/data/story-posts';
import { bootstrapStories, refreshStories, useStories, useStoriesLoading } from '@/data/story-store';
import { tabScrolled } from '@/data/tab-scroll';
import { useTheme } from '@/hooks/use-theme';
import { Tips, tipSpot } from '@/components/guide/tips';
import { guideUsed } from '@/data/guide-store';
import { t } from '@/i18n';

const SEEN = { viewAreaCoveragePercentThreshold: 45 };

export default function StoriesScreen() {
  const { colors, canvas } = useTheme();
  const stories = useStories();
  const loading = useStoriesLoading();
  const lives = useRunningLives();
  const meId = useCurrentUser()?.id;
  const pendingInvites = usePendingCollabInvites();

  // Keyed on the account: the tab mounts before sign-in, so the first load
  // has no session and has to run again once there is one.
  useEffect(() => {
    if (!meId) return;
    bootstrapStories().catch(() => {});
    refreshRunningLives().catch(() => {});
    // For the invite badge; the realtime event keeps it current after this.
    refreshCollabs().catch(() => {});
  }, [meId]);

  const mine = useMemo(() => stories.filter((s) => s.isOwn), [stories]);
  const others = useMemo(() => stories.filter((s) => !s.isOwn), [stories]);
  const { posts, more, loading: loadingPosts, error } = usePosts(FEED);
  const focused = useIsFocused();
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const [now, setNow] = useState(Date.now);
  const { recent, nextExpiry, reachedEnd } = useMemo(() => storyPosts(posts, now), [posts, now]);
  const [playing, setPlaying] = useState<string | null>(null);
  const onSeen = useCallback(({ viewableItems }: { viewableItems: ViewToken<Post>[] }) => {
    setPlaying(viewableItems.find(({ item }) => item.slides.some((s) => s.kind === 'video'))?.item.id ?? null);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!focused || !foreground || !meId) return;
    setNow(Date.now());
    void refreshPosts(FEED);
  }, [focused, foreground, meId]);

  useEffect(() => {
    if (!nextExpiry || !focused || !foreground) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, nextExpiry - Date.now()));
    return () => clearTimeout(timer);
  }, [nextExpiry, focused, foreground]);

  const room = useTabRoom();
  const active = focused && foreground ? playing : null;
  return (
    <View style={styles.scene}>
      <View style={[styles.safe, { backgroundColor: canvas }]}>
        <FlatList
          data={recent}
          keyExtractor={(post) => post.id}
          viewabilityConfig={SEEN}
          onViewableItemsChanged={onSeen}
          extraData={active}
          onEndReached={more && !reachedEnd ? () => void loadMorePosts(FEED) : undefined}
          onEndReachedThreshold={1}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          onScroll={(e) => tabScrolled('stories', e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={32}
          refreshing={loading || (loadingPosts && !recent.length)}
          onRefresh={() => {
            refreshStories().catch(() => {});
            refreshRunningLives().catch(() => {});
            void refreshPosts(FEED);
          }}
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              <TabTitle title={t('tabs.stories')}>
                <Pressable
                  onPress={() => router.push('/story-collabs')}
                  style={styles.collabs}
                  accessibilityRole="button"
                  accessibilityLabel={
                    pendingInvites > 0
                      ? `${t('stories.collab_title')}, ${t('stories.collab_pending_badge', { count: pendingInvites })}`
                      : t('stories.collab_title')
                  }
                >
                  <Ionicons name="people-outline" size={27} color={colors.text} />
                  {/* Invites waiting for an answer (#654). */}
                  {pendingInvites > 0 ? (
                    <View style={[styles.collabBadge, { backgroundColor: colors.danger, borderColor: colors.background }]}>
                      <Text style={[styles.collabBadgeText, { color: colors.onPrimary }]}>
                        {pendingInvites > 9 ? '9+' : pendingInvites}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              </TabTitle>
              <StoryFaces mine={mine} others={others} lives={lives} />
            </View>
          }
          renderItem={({ item }) => <PostCard post={item} active={item.id === active} />}
          ListFooterComponent={more && loadingPosts ? <ActivityIndicator color={colors.textMuted} style={styles.more} /> : null}
          ListEmptyComponent={
            loading || loadingPosts ? null : error ? (
              <Pressable style={styles.empty} accessibilityRole="button" onPress={() => void refreshPosts(FEED)}>
                <Text style={[styles.emptyBody, { color: colors.textSecondary }]}>{t('posts.load_failed')}</Text>
                <Text style={[Typography.bodyStrong, { color: colors.primary }]}>{t('posts.retry')}</Text>
              </Pressable>
            ) : (
              <View style={styles.empty}>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('posts.no_recent')}</Text>
                <Text style={[styles.emptyBody, { color: colors.textSecondary }]}>{t('posts.recent_hint')}</Text>
              </View>
            )
          }
        />

        <Pressable
          ref={tipSpot('story')}
          onPress={() => {
            guideUsed('story');
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push('/camera');
          }}
          style={({ pressed }) => [
            styles.fab,
            { bottom: room + Spacing.lg },
            {
              backgroundColor: colors.primary,
            },
            pressed && styles.fabPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={t('stories.add_title')}
        >
          <Ionicons name="camera" size={22} color={colors.onPrimary} />
        </Pressable>
      </View>
      <Tips screen="stories" />
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { flex: 1 },
  safe: { flex: 1 },
  list: { paddingBottom: 200 },
  headerBlock: { paddingBottom: Spacing.sm, gap: Spacing.xs },
  collabs: { width: Sizes.hitTarget, height: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center' },
  collabBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 18,
    height: 18,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collabBadgeText: { ...Typography.micro, fontSize: 10, lineHeight: 12, fontWeight: '700' },
  more: { paddingVertical: Spacing.xl },
  empty: { alignItems: 'center', paddingHorizontal: Spacing.xxl, paddingTop: Spacing.xxxl * 2, gap: Spacing.sm },
  emptyTitle: { ...Typography.h2, textAlign: 'center' },
  emptyBody: { ...Typography.body, textAlign: 'center' },
  fab: {
    position: 'absolute',
    right: Spacing.lg,
    bottom: Spacing.lg,
    width: 56,
    height: 56,
    borderRadius: Radii.lg + 2,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.md,
  },
  fabPressed: {
    transform: [{ scale: 0.95 }],
  },
});
