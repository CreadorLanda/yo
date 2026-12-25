import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppMark } from '@/components/connections/app-logo';
import { InboxPerson } from '@/components/inbox/person';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChip } from '@/components/ui/filter-chips';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { InboxThreadDTO } from '@/data/api/inbox';
import { appRoute } from '@/data/connected-apps';
import { refreshInbox, useInbox } from '@/data/inbox-store';
import { inboxAppName, replyWindow } from '@/data/inbox-window';
import { listTime } from '@/data/time-labels';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/**
 * Messages from Instagram and Facebook (#337). Each says which app it is from
 * and how long there is left to answer: after 24 hours only the app itself can.
 */
export default function InboxScreen() {
  const { colors } = useTheme();
  const { app: asked } = useLocalSearchParams<{ app?: string }>();
  const { inbox, failed } = useInbox();
  const [app, setApp] = useState(asked ?? '');
  const [looking, setLooking] = useState(false);
  const [now, setNow] = useState(Date.now());

  // The time left goes down while the list is open.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      void refreshInbox().then(() => refreshInbox(true));
    }, []),
  );

  const look = () => {
    setLooking(true);
    void refreshInbox(true).finally(() => setLooking(false));
  };

  const apps = inbox?.apps ?? [];
  const one = apps.some((a) => a.app === app) && apps.length > 1 ? app : '';
  const threads = (inbox?.threads ?? []).filter((x) => !one || x.app === one);
  const refused = apps.filter((a) => a.refused && (!one || a.app === one));

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top']}>
      <ScreenBackdrop />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[Typography.h3, styles.grow, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">
          {apps.length === 1 ? inboxAppName(apps[0].app) : t('inbox.title')}
        </Text>
        <Pressable
          onPress={() => router.push('/connections')}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={t('connections.title')}
        >
          <Ionicons name="settings-outline" size={22} color={colors.textSecondary} />
        </Pressable>
      </View>

      <FlatList
        data={threads}
        keyExtractor={(x) => x.id}
        extraData={now}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={looking} onRefresh={look} tintColor={colors.primary} />}
        ListHeaderComponent={
          apps.length > 0 ? (
            <View style={styles.top}>
              {apps.length > 1 ? (
                <View style={styles.chips}>
                  {['', ...apps.map((a) => a.app)].map((slug) => (
                    <FilterChip
                      key={slug || 'all'}
                      label={slug ? inboxAppName(slug) : t('inbox.all')}
                      active={slug === one}
                      onPress={() => setApp(slug)}
                      icon={slug ? <AppMark app={slug} size={14} /> : null}
                    />
                  ))}
                </View>
              ) : null}
              <View style={[styles.note, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name="time-outline" size={20} color={colors.textSecondary} />
                <Text style={[Typography.caption, styles.grow, { color: colors.textSecondary }]}>
                  {t('inbox.window_rule', { name: one || apps.length === 1 ? inboxAppName(one || apps[0].app) : t('inbox.title') })}
                </Text>
              </View>
              {refused.map((a) => (
                <Pressable
                  key={a.app}
                  onPress={() => router.push(appRoute(a.app) as never)}
                  style={[styles.note, { backgroundColor: colors.surfaceMuted }]}
                  accessibilityRole="button"
                >
                  <Ionicons name="alert-circle-outline" size={20} color={colors.danger} />
                  <Text style={[Typography.caption, styles.grow, { color: colors.text }]}>
                    {t('connections.inbox_refused', { name: inboxAppName(a.app) })}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null
        }
        ListEmptyComponent={
          inbox ? (
            apps.length === 0 ? (
              <View style={styles.connect}>
                <EmptyState icon="chatbubbles-outline" title={t('inbox.none_title')} description={t('inbox.none_body')} />
                <PrimaryButton label={t('inbox.connect')} onPress={() => router.push('/connections')} />
              </View>
            ) : (
              <EmptyState icon="chatbubbles-outline" title={t('inbox.empty_title')} description={t('inbox.empty_body')} />
            )
          ) : failed ? (
            <EmptyState
              icon="cloud-offline-outline"
              title={t('chats.action_failed_title')}
              description={t('chats.action_failed_body')}
            />
          ) : (
            <ActivityIndicator color={colors.primary} style={styles.loading} />
          )
        }
        ItemSeparatorComponent={() => <View style={[styles.divider, { backgroundColor: colors.divider }]} />}
        renderItem={({ item }) => <Row thread={item} now={now} />}
      />
    </SafeAreaView>
  );
}

function Row({ thread, now }: { thread: InboxThreadDTO; now: number }) {
  const { colors } = useTheme();
  const w = replyWindow(thread, now);
  const name = thread.name || t('inbox.someone');
  const waiting = thread.unread > 0;
  const line = !w.open ? t('inbox.closed_short') : thread.mine ? t('inbox.answered', { left: w.left }) : t('inbox.left', { left: w.left });
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/inbox/[id]', params: { id: thread.id } })}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
      accessibilityRole="button"
      accessibilityLabel={[name, inboxAppName(thread.app), line, waiting ? t('inbox.unread', { count: thread.unread }) : '']
        .filter(Boolean)
        .join(', ')}
    >
      <InboxPerson id={thread.id} name={name} app={thread.app} />
      <View style={[styles.grow, styles.words]}>
        <Text style={[waiting ? Typography.bodyStrong : Typography.body, { color: colors.text }]} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.line}>
          <Ionicons
            name={w.open ? 'time-outline' : 'lock-closed-outline'}
            size={13}
            color={w.open && w.soon && !thread.mine ? colors.danger : colors.textMuted}
          />
          <Text
            style={[Typography.caption, styles.grow, { color: w.open && w.soon && !thread.mine ? colors.danger : colors.textSecondary }]}
            numberOfLines={1}
          >
            {line}
          </Text>
        </View>
      </View>
      <View style={styles.side}>
        <Text style={[Typography.micro, { color: colors.textMuted }]}>
          {listTime(thread.last_at, new Date(now), getLocale(), t('chat.yesterday'))}
        </Text>
        {waiting ? (
          <View style={[styles.badge, { backgroundColor: colors.primary }]}>
            <Text style={[styles.badgeText, { color: colors.onPrimary }]}>{thread.unread}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  grow: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  list: { flexGrow: 1, paddingBottom: Spacing.xxl, width: '100%', maxWidth: 640, alignSelf: 'center' },
  top: { padding: Spacing.lg, gap: Spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  note: { flexDirection: 'row', gap: Spacing.sm, borderRadius: Radii.lg, padding: Spacing.md },
  loading: { marginTop: Spacing.xxl },
  connect: { flex: 1, padding: Spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  words: { gap: Spacing.xxs },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  side: { alignItems: 'flex-end', gap: Spacing.xs, minHeight: 40 },
  badge: { minWidth: 22, height: 22, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  badgeText: { ...Typography.micro, fontWeight: '700' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.lg * 2 + Sizes.listAvatar },
});
