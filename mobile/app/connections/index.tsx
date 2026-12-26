import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppLogo } from '@/components/connections/app-logo';
import { EmptyState } from '@/components/ui/empty-state';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import type { ToolkitDTO } from '@/data/api/integrations';
import { appRoute, appSections } from '@/data/connected-apps';
import { refreshConnections, useConnections } from '@/data/connections-store';
import { useSettledPage } from '@/hooks/use-settled-page';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Settings → Connected apps (#337): your accounts at other services, first the
 * ones you connected and then the rest, by what they are for. Opened by a bot as
 * `/connections?toolkit=github&bot=github_bot`, it goes on to that app's screen.
 */
export default function ConnectionsScreen() {
  useSettledPage();
  const { colors, card } = useTheme();
  const { toolkit, bot } = useLocalSearchParams<{ toolkit?: string; bot?: string }>();
  const { apps, failed } = useConnections();

  useFocusEffect(
    useCallback(() => {
      void refreshConnections();
    }, []),
  );

  if (toolkit) {
    return <Redirect href={`${appRoute(toolkit)}${bot ? `?bot=${encodeURIComponent(bot)}` : ''}` as never} />;
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[Typography.h3, { color: colors.text }]} accessibilityRole="header">
          {t('connections.title')}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => void refreshConnections()} />}
      >
        <Text style={[Typography.callout, { color: colors.textSecondary }]}>{t('connections.intro')}</Text>
        {apps ? (
          appSections(apps).map((s) => (
            <View key={s.group} style={styles.section}>
              <Text style={[Typography.label, { color: colors.textSecondary }]} accessibilityRole="header">
                {t(`connections.group_${s.group}`)}
              </Text>
              <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
                {s.apps.map((app, i) => (
                  <AppRow key={app.slug} app={app} last={i === s.apps.length - 1} />
                ))}
              </View>
            </View>
          ))
        ) : failed ? (
          <EmptyState
            icon="cloud-offline-outline"
            title={t('chats.action_failed_title')}
            description={t('chats.action_failed_body')}
          />
        ) : (
          <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
            {[0, 1, 2, 3].map((i) => (
              <View key={i} style={styles.row}>
                <View style={[styles.bone, { width: LOGO, height: LOGO, backgroundColor: colors.surfaceMuted }]} />
                <View style={styles.words}>
                  <View style={[styles.bone, styles.line, { width: '45%', backgroundColor: colors.surfaceMuted }]} />
                  <View style={[styles.bone, styles.line, { width: '70%', backgroundColor: colors.surfaceMuted }]} />
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function AppRow({ app, last }: { app: ToolkitDTO; last: boolean }) {
  const { colors } = useTheme();
  const conn = app.connection;
  const expired = conn?.status === 'expired';
  const off = !conn && !app.available;
  const status = expired
    ? t('connections.expired')
    : conn
      ? conn.account
        ? t('connections.connected_as', { account: conn.account })
        : t('connections.connected')
      : off
        ? t('connections.unavailable')
        : t(`connections.about_${app.slug}`, { defaultValue: t('connections.not_connected') });
  return (
    <Pressable
      onPress={() => router.push(appRoute(app.slug) as never)}
      disabled={off}
      style={({ pressed }) => [pressed && { backgroundColor: colors.surfaceMuted }, off && styles.off]}
      accessibilityRole="button"
      accessibilityState={{ disabled: off }}
      accessibilityLabel={`${app.name}, ${status}`}
    >
      <View style={styles.row}>
        <AppLogo app={app.slug} size={LOGO} />
        <View style={styles.words}>
          <Text style={[Typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>
            {app.name}
          </Text>
          <Text
            style={[Typography.caption, { color: expired ? colors.danger : conn ? colors.success : colors.textSecondary }]}
            numberOfLines={2}
          >
            {status}
          </Text>
        </View>
        {off ? null : <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />}
      </View>
      {last ? null : <View style={[styles.divider, { backgroundColor: colors.divider }]} />}
    </Pressable>
  );
}

const LOGO = Sizes.hitTarget;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { padding: Spacing.lg, gap: Spacing.xl, width: '100%', maxWidth: 640, alignSelf: 'center' },
  section: { gap: Spacing.sm },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radii.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md },
  words: { flex: 1, gap: Spacing.xxs },
  off: { opacity: 0.55 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.md * 2 + LOGO },
  bone: { borderRadius: Radii.md },
  line: { height: Spacing.md },
});
