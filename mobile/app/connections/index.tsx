import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/empty-state';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { disconnect, listConnections, setBotAccess, type ToolkitDTO } from '@/data/api/integrations';
import { connect } from '@/data/connections';
import { appAlert } from '@/data/dialog-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const ICONS: Record<string, keyof typeof Ionicons.glyphMap> = { github: 'logo-github' };

/**
 * Settings → Connected apps (#337): your accounts at other services, and the
 * official bots you let use them. Opened by a bot as
 * `/connections?toolkit=github&bot=github_bot`, it also offers to let that bot in.
 */
export default function ConnectionsScreen() {
  const { colors, card } = useTheme();
  const { toolkit: askedToolkit, bot: askedBot } = useLocalSearchParams<{ toolkit?: string; bot?: string }>();
  const [toolkits, setToolkits] = useState<ToolkitDTO[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [skippedBot, setSkippedBot] = useState(false);

  const load = useCallback(() => {
    listConnections()
      .then((res) => {
        setToolkits(res.toolkits);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const replace = (next: ToolkitDTO) =>
    setToolkits((list) => (list ?? []).map((tk) => (tk.slug === next.slug ? next : tk)));

  const onConnect = async (tk: ToolkitDTO) => {
    setBusy(tk.slug);
    try {
      const res = await connect(tk.slug);
      if (res.ok) {
        replace(res.toolkit);
      } else if (res.reason === 'pending') {
        appAlert(t('connections.pending_title'), t('connections.pending_body'));
      } else if (res.reason === 'failed') {
        appAlert(t('connections.failed_title'), t('connections.failed_body'));
      }
    } catch {
      appAlert(t('connections.failed_title'), t('connections.failed_body'));
    } finally {
      setBusy(null);
    }
  };

  const onDisconnect = (tk: ToolkitDTO) => {
    appAlert(t('connections.disconnect_title', { name: tk.name }), t('connections.disconnect_body'), [
      { text: t('profile.cancel'), style: 'cancel' },
      {
        text: t('connections.disconnect'),
        style: 'destructive',
        onPress: () => {
          setBusy(tk.slug);
          disconnect(tk.slug)
            .then(() => replace({ ...tk, connection: undefined }))
            .catch(() => appAlert(t('connections.failed_title'), t('connections.failed_body')))
            .finally(() => setBusy(null));
        },
      },
    ]);
  };

  const onBotAccess = (tk: ToolkitDTO, bot: string, allowed: boolean) => {
    setBusy(tk.slug);
    setBotAccess(tk.slug, bot, allowed)
      .then(replace)
      .catch(() => appAlert(t('connections.failed_title'), t('connections.bot_failed_body')))
      .finally(() => setBusy(null));
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]}>{t('connections.title')}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <Text style={[Typography.caption, { color: colors.textSecondary }]}>{t('connections.intro')}</Text>
        {toolkits === null && !failed ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: Spacing.xl }} />
        ) : failed ? (
          <EmptyState icon="cloud-offline-outline" title={t('chats.action_failed_title')} description={t('chats.action_failed_body')} />
        ) : (
          toolkits!.map((tk) => {
            const conn = tk.connection;
            const offerBot =
              !!askedBot &&
              !skippedBot &&
              askedToolkit === tk.slug &&
              !!conn &&
              !conn.bots.some((b) => b.username.toLowerCase() === askedBot.toLowerCase());
            return (
              <View key={tk.slug} style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
                <View style={styles.cardHead}>
                  <Ionicons name={ICONS[tk.slug] ?? 'apps-outline'} size={30} color={colors.text} />
                  <View style={{ flex: 1 }}>
                    <Text style={[Typography.bodyStrong, { color: colors.text }]}>{tk.name}</Text>
                    <Text style={[Typography.caption, { color: conn ? colors.success : colors.textSecondary }]}>
                      {conn
                        ? conn.account
                          ? t('connections.connected_as', { account: conn.account })
                          : t('connections.connected')
                        : tk.available
                          ? t('connections.not_connected')
                          : t('connections.unavailable')}
                    </Text>
                  </View>
                  {busy === tk.slug ? <ActivityIndicator color={colors.primary} /> : null}
                </View>

                {offerBot ? (
                  <View style={[styles.offer, { backgroundColor: colors.surfaceMuted }]}>
                    <Text style={[Typography.callout, { color: colors.text }]}>
                      {t('connections.allow_bot', { bot: askedBot, name: tk.name })}
                    </Text>
                    <Text style={[Typography.caption, { color: colors.textSecondary }]}>{t('connections.allow_bot_hint')}</Text>
                    <View style={styles.offerActions}>
                      <PrimaryButton label={t('connections.allow')} onPress={() => onBotAccess(tk, askedBot!, true)} />
                      <PrimaryButton label={t('connections.not_now')} variant="secondary" onPress={() => setSkippedBot(true)} />
                    </View>
                  </View>
                ) : null}

                {conn && conn.bots.length > 0 ? (
                  <View style={styles.bots}>
                    <Text style={[Typography.label, { color: colors.textSecondary }]}>{t('connections.bots_allowed')}</Text>
                    {conn.bots.map((b) => (
                      <View key={b.id} style={styles.botRow}>
                        <Text style={[Typography.callout, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                          {b.display_name} <Text style={{ color: colors.textSecondary }}>@{b.username}</Text>
                        </Text>
                        <Pressable
                          onPress={() => onBotAccess(tk, b.id, false)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={t('connections.remove_bot', { bot: b.username })}
                        >
                          <Text style={[Typography.label, { color: colors.danger }]}>{t('connections.remove')}</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                ) : null}

                {conn ? (
                  <PrimaryButton
                    label={t('connections.disconnect')}
                    variant="secondary"
                    disabled={busy !== null}
                    onPress={() => onDisconnect(tk)}
                  />
                ) : (
                  <PrimaryButton
                    label={t('connections.connect', { name: tk.name })}
                    disabled={!tk.available || busy !== null}
                    onPress={() => void onConnect(tk)}
                  />
                )}
              </View>
            );
          })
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
  title: { ...Typography.h3 },
  body: { padding: Spacing.lg, gap: Spacing.lg },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radii.lg, padding: Spacing.lg, gap: Spacing.md },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  offer: { borderRadius: Radii.md, padding: Spacing.md, gap: Spacing.sm },
  offerActions: { gap: Spacing.sm },
  bots: { gap: Spacing.sm },
  botRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
});
