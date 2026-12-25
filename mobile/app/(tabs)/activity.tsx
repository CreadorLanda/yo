import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { AppLogo } from '@/components/connections/app-logo';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChip, FilterRow } from '@/components/ui/filter-chips';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { activityTitle, type ActivityEntry, type StoryRecap } from '@/data/activity-entries';
import { ACTIVITY_FILTERS } from '@/data/activity-filter';
import { activityIcon, activityLabelKey, activityLink, activityRoute } from '@/data/activity-route';
import {
  loadMoreActivity,
  markAllActivityRead,
  markEntryRead,
  refreshActivity,
  setActivityFilter,
  useActivity,
} from '@/data/activity-store';
import { gameNameKey } from '@/data/play-model';
import { useCurrentUser } from '@/data/auth-store';
import { openElsewhere } from '@/data/browser';
import { acknowledgeKnownMissedCalls } from '@/data/call-missed-store';
import { shareReason } from '@/data/also-to';
import { listTime } from '@/data/time-labels';
import { withAlpha } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/**
 * The activity tab (#547): what happened around you that is not a chat
 * message — replies, mentions, your channels, lives, games, missed calls and
 * your account. Whatever buzzed the phone can be found again here. Newest first; an unread entry carries a dot until it is opened.
 *
 * What many people did about one thing is one row: "Ana and 30 others reacted
 * to your story", with their faces and the emoji they used. The row on top
 * narrows it to what is unread, to mentions, to stories and so on.
 */
export default function ActivityScreen() {
  const { colors, canvas } = useTheme();
  const { entries, filter, unread, loading } = useActivity();
  const narrowed = filter !== 'all';
  const user = useCurrentUser();

  useFocusEffect(
    useCallback(() => {
      void refreshActivity();
    }, []),
  );

  // The missed calls are among them, and have a badge of their own above.
  const readAll = () => {
    markAllActivityRead();
    if (user?.id) void acknowledgeKnownMissedCalls(user.id);
  };

  const open = (entry: ActivityEntry) => {
    markEntryRead(entry);
    const link = activityLink(entry.target);
    if (link) {
      void openElsewhere(link);
      return;
    }
    const route = activityRoute(entry.target);
    if (route) router.push(route as never);
  };

  return (
    <View style={styles.scene}>
      <View style={[styles.container, { backgroundColor: canvas }]}>
        {entries.length > 0 || narrowed ? (
          <FilterRow>
            {ACTIVITY_FILTERS.map((f) => (
              <FilterChip
                key={f}
                label={t(`activity.filter_${f}`)}
                active={f === filter}
                onPress={() => void setActivityFilter(f)}
              />
            ))}
          </FilterRow>
        ) : null}
        <FlatList
          // Another filter is another list, from its top.
          key={filter}
          data={entries}
          keyExtractor={(e) => e.key}
          onEndReached={() => void loadMoreActivity()}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl refreshing={loading && entries.length > 0} onRefresh={() => void refreshActivity()} />
          }
          ListHeaderComponent={
            unread > 0 && (!narrowed || filter === 'unread') ? (
              <View style={styles.header}>
                <Text style={[Typography.label, { color: colors.textMuted }]}>
                  {t('activity.unread', { count: unread })}
                </Text>
                <Pressable onPress={readAll} hitSlop={8} accessibilityRole="button">
                  <Text style={[Typography.label, { color: colors.primary }]}>{t('activity.mark_all_read')}</Text>
                </Pressable>
              </View>
            ) : null
          }
          ListEmptyComponent={
            loading ? (
              narrowed ? <ActivityIndicator color={colors.primary} /> : null
            ) : (
              <EmptyState
                icon={filter === 'unread' ? 'checkmark-done-outline' : 'notifications-outline'}
                title={t(filter === 'unread' ? 'activity.empty_unread' : 'activity.empty')}
                description={
                  filter === 'unread'
                    ? t('activity.empty_unread_hint')
                    : narrowed
                      ? t('activity.empty_filter_hint', { filter: t(`activity.filter_${filter}`) })
                      : t('activity.empty_hint')
                }
              />
            )
          }
          contentContainerStyle={entries.length === 0 ? styles.emptyContent : undefined}
          renderItem={({ item }) => <Row entry={item} onPress={() => open(item)} />}
        />
      </View>
    </View>
  );
}

function Row({ entry, onPress }: { entry: ActivityEntry; onPress: () => void }) {
  const { colors } = useTheme();
  const { kind, detail } = entry.target;
  const { people, emojis } = entry;
  const times = entry.times ?? entry.parts?.length ?? 1;
  const title = activityTitle(entry, t);
  const line = t(activityLabelKey(kind, { detail, where: entry.where, named: !!entry.where, people, times }), {
    where: entry.where,
    count: times,
    emoji: emojis.map((e) => e.emoji).join(''),
    game: kind.startsWith('game_') && detail ? t(gameNameKey(detail)) : '',
  });
  const icon = activityIcon(kind);
  // Many reactions: which emoji, and how many of each. One is in the line.
  const preview = entry.recap
    ? recapLine(entry.recap)
    : kind === 'story_reaction'
      ? people > 1
        ? emojis.slice(0, 5).map((e) => `${e.emoji} ${e.count}`).join('   ')
        : ''
      : entry.app?.reason
        ? t(`connections.reason_${shareReason(entry.app.reason)}`)
        : entry.preview;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !entry.read && { backgroundColor: withAlpha(colors.primary, 0.08) },
        pressed && { opacity: 0.7 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${title ? `${title}, ` : ''}${line}${preview ? `, ${preview}` : ''}${entry.read ? '' : `, ${t('activity.unread_one')}`}`}
    >
      {entry.app ? (
        <AppLogo app={entry.app.app} />
      ) : entry.name ? (
        <View>
          <Faces entry={entry} />
          {kind === 'story_reaction' && emojis[0] ? (
            // The emoji itself: a heart here would say something they did not.
            <Text style={styles.badgeEmoji}>{emojis[0].emoji}</Text>
          ) : (
            <View style={[styles.badge, { backgroundColor: colors.primary, borderColor: colors.surface }]}>
              <Ionicons name={icon} size={11} color={colors.onPrimary} />
            </View>
          )}
        </View>
      ) : (
        <View style={[styles.sign, { backgroundColor: withAlpha(colors.primary, 0.14) }]}>
          <Ionicons name={icon} size={24} color={colors.primary} />
        </View>
      )}
      <View style={styles.body}>
        <Text style={[Typography.callout, { color: colors.text }]} numberOfLines={2}>
          {title ? <Text style={[Typography.bodyStrong, { color: colors.text }]}>{title} </Text> : null}
          {line}
        </Text>
        {preview ? (
          <Text style={[Typography.caption, { color: colors.textMuted }]} numberOfLines={entry.recap ? 4 : 2}>
            {preview}
          </Text>
        ) : null}
        <Text style={[Typography.micro, { color: colors.textMuted }]}>
          {listTime(entry.createdAt, new Date(), getLocale(), t('chat.yesterday'))}
        </Text>
      </View>
      {entry.read ? null : <View style={[styles.dot, { backgroundColor: colors.primary }]} />}
    </Pressable>
  );
}

/** Whoever did it; with several people, the last two of them, one over the other. */
function Faces({ entry }: { entry: ActivityEntry }) {
  const { colors } = useTheme();
  const behind = entry.people > 1 ? entry.faces.find((f) => f.id !== entry.avatarSeed) : undefined;
  if (!behind) {
    return <Avatar uri={entry.avatarUri} id={entry.avatarSeed} username={entry.name} size={Sizes.listAvatar} />;
  }
  return (
    <View style={styles.faces}>
      <Avatar uri={behind.avatarUri} id={behind.id} username={behind.name} size={FACE} />
      <View style={[styles.front, { borderColor: colors.surface, backgroundColor: colors.surface }]}>
        <Avatar uri={entry.avatarUri} id={entry.avatarSeed} username={entry.name} size={FACE} />
      </View>
    </View>
  );
}

function recapLine(r: StoryRecap): string {
  return [
    t('activity.recap_views', { count: r.views }),
    r.reactions > 0 ? t('activity.recap_reactions', { count: r.reactions, emojis: r.emojis.join('') }).trim() : '',
    r.comments > 0 ? t('activity.recap_comments', { count: r.comments }) : '',
    r.fan ? t('activity.recap_fan', { name: r.fan }) : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** Two faces in the room of one. */
const FACE = 36;

const styles = StyleSheet.create({
  scene: { flex: 1 },
  container: { flex: 1 },
  emptyContent: { flexGrow: 1, justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  badge: {
    position: 'absolute',
    right: -Spacing.xxs,
    bottom: -Spacing.xxs,
    width: 20,
    height: 20,
    borderRadius: Radii.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeEmoji: { ...Typography.bodyStrong, position: 'absolute', right: -Spacing.xs, bottom: -Spacing.xs },
  faces: { width: Sizes.listAvatar, height: Sizes.listAvatar },
  front: { position: 'absolute', right: 0, bottom: 0, borderWidth: 2, borderRadius: Radii.pill },
  sign: {
    width: Sizes.listAvatar,
    height: Sizes.listAvatar,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: Spacing.xxs },
  dot: { width: Spacing.sm + Spacing.xxs, height: Spacing.sm + Spacing.xxs, borderRadius: Radii.pill },
});
