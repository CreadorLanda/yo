import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { StoryFaces } from '@/components/story/story-faces';
import { StoryTile } from '@/components/story/story-tile';
import { TabTitle, useTabRoom } from '@/components/ui/tab-title';
import { Text } from '@/components/ui/text';
import { Radii, Shadows, Sizes, Spacing, Typography } from '@/constants/theme';
import { useCurrentUser } from '@/data/auth-store';
import { refreshCollabs, usePendingCollabInvites } from '@/data/collab-store';
import { refreshRunningLives, useRunningLives } from '@/data/live-store';
import { inRows } from '@/data/story-pages';
import { bootstrapStories, refreshStories, useStories, useStoriesLoading } from '@/data/story-store';
import { tabScrolled } from '@/data/tab-scroll';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** The line of the page that shows between two pictures. */
const LINE = 2;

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
  const rows = useMemo(() => inRows([...others.filter((s) => !s.isViewed), ...others.filter((s) => s.isViewed)]), [others]);

  const room = useTabRoom();
  const { width } = useWindowDimensions();
  const half = (width - LINE) / 2;
  return (
    <View style={styles.scene}>
      <View style={[styles.safe, { backgroundColor: canvas }]}>
        <FlatList
          data={rows}
          keyExtractor={(row) => row[0].id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          onScroll={(e) => tabScrolled('stories', e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={32}
          refreshing={loading}
          onRefresh={() => {
            refreshStories().catch(() => {});
            refreshRunningLives().catch(() => {});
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
          renderItem={({ item: row }) => (
            <View style={styles.row}>
              {row.length === 1 ? (
                <StoryTile key={row[0].id} story={row[0]} width={width} height={width * 1.1} lead />
              ) : (
                row.map((story) => <StoryTile key={story.id} story={story} width={half} height={half * 1.5} />)
              )}
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('stories.none_title')}</Text>
              <Text style={[styles.emptyBody, { color: colors.textSecondary }]}>{t('stories.none_body')}</Text>
            </View>
          }
        />

        <Pressable
          onPress={() => {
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
  row: { flexDirection: 'row', gap: LINE, marginBottom: LINE },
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
