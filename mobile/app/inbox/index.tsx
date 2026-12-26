import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ChatRow } from '@/components/chat/chat-row';
import { AppMark } from '@/components/connections/app-logo';
import { ManageInboxSheet } from '@/components/inbox/manage-sheet';
import { EmptyState } from '@/components/ui/empty-state';
import { FilterChip } from '@/components/ui/filter-chips';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { InboxThreadDTO } from '@/data/api/inbox';
import { appRoute } from '@/data/connected-apps';
import { appAlert } from '@/data/dialog-store';
import { inboxRow } from '@/data/inbox-rows';
import { refreshInbox, showInChats, useInbox } from '@/data/inbox-store';
import { inboxAppName } from '@/data/inbox-window';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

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
  const [managed, setManaged] = useState<InboxThreadDTO | null>(null);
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
  const threads = (inbox?.threads ?? []).filter((x) => !x.archived && (!one || x.app === one));
  const hidden = apps.filter((a) => !a.in_chats && (!one || a.app === one));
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
              {hidden.map((a) => (
                <Pressable
                  key={`${a.app}-hidden`}
                  onPress={() => void showInChats(a.app, true).catch(() => appAlert(t('chats.action_failed_title'), t('chats.action_failed_body')))}
                  style={({ pressed }) => [styles.note, { backgroundColor: colors.surfaceMuted }, pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Ionicons name="eye-off-outline" size={20} color={colors.textSecondary} />
                  <View style={styles.grow}>
                    <Text style={[Typography.caption, { color: colors.textSecondary }]}>{t('inbox.is_hidden', { name: inboxAppName(a.app) })}</Text>
                    <Text style={[Typography.label, { color: colors.primary }]}>{t('inbox.show', { name: inboxAppName(a.app) })}</Text>
                  </View>
                </Pressable>
              ))}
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
        renderItem={({ item }) => <ChatRow chat={inboxRow(item, new Date(now))} now={now} onManage={() => setManaged(item)} />}
      />
      <ManageInboxSheet thread={managed} onClose={() => setManaged(null)} />
    </SafeAreaView>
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
  pressed: { opacity: 0.7 },
  loading: { marginTop: Spacing.xxl },
  connect: { flex: 1, padding: Spacing.lg },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.lg * 2 + Sizes.listAvatar },
});
