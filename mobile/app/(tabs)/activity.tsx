import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { ActivityEntry } from '@/data/activity-entries';
import { activityIcon, activityLabelKey, activityRoute } from '@/data/activity-route';
import {
  loadMoreActivity,
  markAllActivityRead,
  markEntryRead,
  refreshActivity,
  useActivity,
} from '@/data/activity-store';
import { gameNameKey } from '@/data/play-model';
import { webGameName } from '@/data/web-games/names';
import { useCurrentUser } from '@/data/auth-store';
import { acknowledgeKnownMissedCalls } from '@/data/call-missed-store';
import { listTime } from '@/data/time-labels';
import { withAlpha } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/**
 * The activity tab (#547): what happened around you that is not a chat
 * message — replies, mentions, your channels, lives, games, missed calls and
 * your account. Whatever buzzed the phone can be found again here. Newest first; an unread entry carries a dot until it is opened.
 */
export default function ActivityScreen() {
  const { colors, canvas } = useTheme();
  const { entries, unread, loading } = useActivity();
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
    const route = activityRoute(entry.target);
    if (route) router.push(route as never);
  };

  return (
    <View style={styles.scene}>
      <View style={[styles.container, { backgroundColor: canvas }]}>
        <FlatList
          data={entries}
          keyExtractor={(e) => e.key}
          onEndReached={() => void loadMoreActivity()}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl refreshing={loading && entries.length > 0} onRefresh={() => void refreshActivity()} />
          }
          ListHeaderComponent={
            unread > 0 ? (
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
            loading ? null : (
              <EmptyState
                icon="notifications-outline"
                title={t('activity.empty')}
                description={t('activity.empty_hint')}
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
  const line = t(activityLabelKey(kind, { detail, where: entry.where, named: !!entry.where }), {
    where: entry.where,
    game: detail ? (webGameName(detail.replace(/^web:/, '')) ?? t(gameNameKey(detail))) : '',
  });
  const icon = activityIcon(kind);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        !entry.read && { backgroundColor: withAlpha(colors.primary, 0.08) },
        pressed && { opacity: 0.7 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${entry.name ? `${entry.name}, ` : ''}${line}${entry.read ? '' : `, ${t('activity.unread_one')}`}`}
    >
      {entry.name ? (
        <View>
          <Avatar uri={entry.avatarUri} id={entry.avatarSeed} username={entry.name} size={Sizes.listAvatar} />
          <View style={[styles.badge, { backgroundColor: colors.primary, borderColor: colors.surface }]}>
            <Ionicons name={icon} size={11} color={colors.onPrimary} />
          </View>
        </View>
      ) : (
        <View style={[styles.sign, { backgroundColor: withAlpha(colors.primary, 0.14) }]}>
          <Ionicons name={icon} size={24} color={colors.primary} />
        </View>
      )}
      <View style={styles.body}>
        <Text style={[Typography.callout, { color: colors.text }]} numberOfLines={2}>
          {entry.name ? <Text style={[Typography.bodyStrong, { color: colors.text }]}>{entry.name} </Text> : null}
          {line}
        </Text>
        {entry.preview ? (
          <Text style={[Typography.caption, { color: colors.textMuted }]} numberOfLines={2}>
            {entry.preview}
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
