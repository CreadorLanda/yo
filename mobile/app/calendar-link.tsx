import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/empty-state';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { endCalendarFeed, getCalendarFeed, newCalendarFeed, type CalendarFeed } from '@/data/api/calendar';
import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const failed = () => appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));

/**
 * Settings → My events in your calendar (#336): a private address that any
 * calendar can follow, with the times of the events I said yes or maybe to.
 */
export default function CalendarLinkScreen() {
  const { colors, card } = useTheme();
  /** Undefined until it is known; null for no link. */
  const [feed, setFeed] = useState<CalendarFeed | null | undefined>(undefined);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      getCalendarFeed()
        .then((f) => {
          setFeed(f);
          setError(false);
        })
        .catch(() => setError(true));
    }, []),
  );

  const run = (what: () => Promise<CalendarFeed | null | void>) => {
    setBusy(true);
    what()
      .then((f) => {
        setFeed(f ?? null);
        setError(false);
      })
      .catch(failed)
      .finally(() => setBusy(false));
  };

  const ask = (title: string, body: string, action: string, what: () => Promise<CalendarFeed | null | void>) =>
    appAlert(title, body, [
      { text: t('chat.cancel'), style: 'cancel' },
      { text: action, style: 'destructive', onPress: () => run(what) },
    ]);

  const copy = (url: string) =>
    void Clipboard.setStringAsync(url)
      .then(() => showToast(t('events.link_copied')))
      .catch(failed);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]}>{t('events.link_title')}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Text style={[Typography.body, { color: colors.text }]}>{t('events.link_intro')}</Text>
        <Text style={[Typography.caption, { color: colors.textSecondary }]}>{t('events.link_privacy')}</Text>

        {feed === undefined ? (
          error ? (
            <EmptyState icon="cloud-offline-outline" title={t('chats.action_failed_title')} description={t('chats.action_failed_body')} />
          ) : (
            <ActivityIndicator color={colors.primary} style={styles.wait} />
          )
        ) : feed === null ? (
          <PrimaryButton label={t('events.link_create')} loading={busy} onPress={() => run(newCalendarFeed)} />
        ) : (
          <>
            <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
              <Text style={[Typography.caption, { color: colors.textSecondary }]} numberOfLines={2} selectable>
                {feed.url}
              </Text>
              <PrimaryButton label={t('events.link_copy')} disabled={busy} onPress={() => copy(feed.url)} />
              <PrimaryButton
                label={t('events.link_open')}
                variant="secondary"
                disabled={busy}
                // A phone without an app for it, as most Androids, gets the address.
                onPress={() => void Linking.openURL(feed.url.replace(/^https?:/, 'webcal:')).catch(() => copy(feed.url))}
              />
            </View>
            <PrimaryButton
              label={t('events.link_renew')}
              variant="secondary"
              disabled={busy}
              onPress={() => ask(t('events.link_renew'), t('events.link_renew_body'), t('events.link_renew'), newCalendarFeed)}
            />
            <PrimaryButton
              label={t('events.link_end')}
              variant="danger"
              disabled={busy}
              onPress={() => ask(t('events.link_end'), t('events.link_end_body'), t('events.link_end'), endCalendarFeed)}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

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
  title: { ...Typography.h3, flex: 1 },
  body: { padding: Spacing.lg, gap: Spacing.lg },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radii.lg, padding: Spacing.lg, gap: Spacing.md },
  wait: { marginTop: Spacing.xl },
});
