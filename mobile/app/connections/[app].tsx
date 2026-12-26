import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppLogo } from '@/components/connections/app-logo';
import { SocialSection } from '@/components/connections/social-section';
import { TargetSheet } from '@/components/connections/target-sheet';
import { EmptyState } from '@/components/ui/empty-state';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { disconnect, setAppEvent, setBotAccess, type AppTargetDTO, type ToolkitDTO } from '@/data/api/integrations';
import { appEventIcon, appEvents, type AppEventKey } from '@/data/connected-apps';
import { connect } from '@/data/connections';
import { putApp, refreshConnections, useConnections } from '@/data/connections-store';
import { appAlert } from '@/data/dialog-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const failed = (body: string) => appAlert(t('connections.failed_title'), body);

/**
 * One connected app (#337): what it can tell you, which official bots may use
 * it, and disconnecting it. Before it is connected, what connecting it does.
 * With `?bot=github_bot` it also offers to let that bot in.
 */
export default function AppScreen() {
  const { colors } = useTheme();
  const { app: slug, bot: askedBot } = useLocalSearchParams<{ app: string; bot?: string }>();
  const { apps, failed: notLoaded } = useConnections();
  const app = apps?.find((a) => a.slug === slug);

  useFocusEffect(
    useCallback(() => {
      void refreshConnections();
    }, []),
  );

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[Typography.h3, { color: colors.text }]} accessibilityRole="header">
          {app?.name ?? t('connections.title')}
        </Text>
      </View>
      {app ? (
        <AppDetails key={app.slug} app={app} askedBot={askedBot} />
      ) : apps ? (
        <EmptyState icon="apps-outline" title={t('connections.unknown_title')} description={t('connections.unknown_body')} />
      ) : notLoaded ? (
        <EmptyState
          icon="cloud-offline-outline"
          title={t('chats.action_failed_title')}
          description={t('chats.action_failed_body')}
        />
      ) : (
        <ActivityIndicator color={colors.primary} style={styles.loading} />
      )}
    </SafeAreaView>
  );
}

function AppDetails({ app, askedBot }: { app: ToolkitDTO; askedBot?: string }) {
  const { colors, card } = useTheme();
  const [busy, setBusy] = useState(false);
  const [skippedBot, setSkippedBot] = useState(false);
  /** Switches on their way to the server, showing what was asked for. */
  const [asked, setAsked] = useState<Partial<Record<AppEventKey, boolean>>>({});
  const [choosing, setChoosing] = useState<AppEventKey | null>(null);
  const [saving, setSaving] = useState<string[]>([]);

  const conn = app.connection;
  const active = conn?.status === 'active';
  const events = appEvents(app);
  const chosenOf = (key: AppEventKey | null) => events.find((e) => e.key === key)?.targets ?? [];
  const offerBot =
    !!askedBot && !skippedBot && active && !conn.bots.some((b) => b.username.toLowerCase() === askedBot.toLowerCase());

  const onConnect = async () => {
    setBusy(true);
    try {
      const res = await connect(app.slug);
      if (res.ok) putApp(res.toolkit);
      else if (res.reason === 'pending') appAlert(t('connections.pending_title'), t('connections.pending_body'));
      else if (res.reason === 'failed') failed(t('connections.failed_body'));
    } catch {
      failed(t('connections.failed_body'));
    } finally {
      setBusy(false);
    }
  };

  const onDisconnect = () => {
    appAlert(t('connections.disconnect_title', { name: app.name }), t('connections.disconnect_body'), [
      { text: t('profile.cancel'), style: 'cancel' },
      {
        text: t('connections.disconnect'),
        style: 'destructive',
        onPress: () => {
          setBusy(true);
          disconnect(app.slug)
            .then(() => {
              putApp({ ...app, connection: undefined, social: undefined, events: app.events?.map((e) => ({ ...e, on: false, targets: undefined })) });
              void refreshConnections();
            })
            .catch(() => failed(t('connections.disconnect_failed')))
            .finally(() => setBusy(false));
        },
      },
    ]);
  };

  const onBotAccess = (bot: string, allowed: boolean) => {
    setBusy(true);
    setBotAccess(app.slug, bot, allowed)
      .then(putApp)
      .catch(() => failed(t('connections.bot_failed_body')))
      .finally(() => setBusy(false));
  };

  const eventFailed = (err: unknown) => {
    const code = err instanceof ApiError ? err.code : '';
    if (code === 'too_many_targets') failed(t('connections.too_many_targets'));
    else if (code === 'action_failed') failed(t('connections.event_refused', { name: app.name }));
    else failed(t('connections.event_failed'));
  };

  const onSwitch = (key: AppEventKey, on: boolean) => {
    setAsked((a) => ({ ...a, [key]: on }));
    setAppEvent(app.slug, key, on)
      .then(putApp)
      .catch(eventFailed)
      .finally(() => setAsked((a) => ({ ...a, [key]: undefined })));
  };

  const onTarget = (key: AppEventKey, target: AppTargetDTO, on: boolean) => {
    setSaving((s) => [...s, target.id]);
    setAppEvent(app.slug, key, on, target)
      .then(putApp)
      .catch(eventFailed)
      .finally(() => setSaving((s) => s.filter((id) => id !== target.id)));
  };

  return (
    <>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.top}>
          <AppLogo app={app.slug} size={LOGO} />
          <Text style={[Typography.h2, { color: colors.text }]}>{app.name}</Text>
          <Text style={[Typography.callout, styles.center, { color: active ? colors.success : colors.textSecondary }]}>
            {conn
              ? conn.account
                ? t('connections.connected_as', { account: conn.account })
                : t('connections.connected')
              : t(`connections.about_${app.slug}`, { defaultValue: t('connections.not_connected') })}
          </Text>
        </View>

        {conn && !active ? (
          <View style={[styles.note, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[Typography.bodyStrong, { color: colors.text }]}>{t('connections.expired')}</Text>
            <Text style={[Typography.callout, { color: colors.textSecondary }]}>
              {t('connections.expired_body', { name: app.name })}
            </Text>
            <PrimaryButton
              label={t('connections.reconnect')}
              loading={busy}
              disabled={!app.available}
              onPress={() => void onConnect()}
            />
          </View>
        ) : null}

        {offerBot ? (
          <View style={[styles.note, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[Typography.callout, { color: colors.text }]}>
              {t('connections.allow_bot', { bot: askedBot, name: app.name })}
            </Text>
            <Text style={[Typography.caption, { color: colors.textSecondary }]}>{t('connections.allow_bot_hint')}</Text>
            <PrimaryButton label={t('connections.allow')} disabled={busy} onPress={() => onBotAccess(askedBot!, true)} />
            <PrimaryButton label={t('connections.not_now')} variant="secondary" onPress={() => setSkippedBot(true)} />
          </View>
        ) : null}

        {active && app.social ? <SocialSection app={app} social={app.social} /> : null}

        {events.length > 0 ? (
          <View style={styles.section}>
            <Text style={[Typography.label, { color: colors.textSecondary }]} accessibilityRole="header">
              {t(conn ? 'connections.tell_me' : 'connections.can_tell')}
            </Text>
            <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
              {events.map((e, i) => {
                const on = asked[e.key] ?? e.on;
                const label = t(`connections.event_${e.key}`);
                const names = (e.targets ?? []).map((x) => x.name).join(', ');
                const choose = !!e.target && active;
                return (
                  <Pressable
                    key={e.key}
                    disabled={!choose}
                    onPress={() => setChoosing(e.key)}
                    style={({ pressed }) => pressed && choose && { backgroundColor: colors.surfaceMuted }}
                    accessibilityRole={choose ? 'button' : undefined}
                    accessibilityLabel={choose ? `${label}, ${names || t(`connections.none_${e.target}`)}` : undefined}
                  >
                    <View style={styles.row}>
                      <Ionicons name={appEventIcon(e.key)} size={22} color={colors.textSecondary} />
                      <View style={styles.words}>
                        <Text style={[Typography.body, { color: colors.text }]}>{label}</Text>
                        {choose ? (
                          <Text style={[Typography.caption, { color: colors.textSecondary }]} numberOfLines={2}>
                            {names || t(`connections.none_${e.target}`)}
                          </Text>
                        ) : null}
                      </View>
                      {choose ? (
                        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                      ) : active ? (
                        <Switch
                          value={on}
                          disabled={asked[e.key] !== undefined}
                          onValueChange={(v) => onSwitch(e.key, v)}
                          accessibilityLabel={label}
                          trackColor={{ false: colors.border, true: colors.primary }}
                          thumbColor="#FFFFFF"
                        />
                      ) : null}
                    </View>
                    {i === events.length - 1 ? null : <View style={[styles.divider, { backgroundColor: colors.divider }]} />}
                  </Pressable>
                );
              })}
            </View>
            {active ? (
              <Text style={[Typography.caption, { color: colors.textMuted }]}>{t('connections.tell_hint')}</Text>
            ) : null}
          </View>
        ) : null}

        {active && conn.bots.length > 0 ? (
          <View style={styles.section}>
            <Text style={[Typography.label, { color: colors.textSecondary }]} accessibilityRole="header">
              {t('connections.bots_allowed')}
            </Text>
            <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
              {conn.bots.map((b) => (
                <View key={b.id} style={styles.row}>
                  <Text style={[Typography.body, styles.words, { color: colors.text }]} numberOfLines={1}>
                    {b.display_name} <Text style={{ color: colors.textSecondary }}>@{b.username}</Text>
                  </Text>
                  <Pressable
                    onPress={() => onBotAccess(b.id, false)}
                    disabled={busy}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={t('connections.remove_bot', { bot: b.username })}
                  >
                    <Text style={[Typography.label, { color: colors.danger }]}>{t('connections.remove')}</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.section}>
          {app.group === 'social' ? (
            <>
              {conn ? null : <Fact icon="briefcase-outline" text={t(`connections.needs_${app.slug}`, { defaultValue: '' })} />}
              <Fact icon="eye-outline" text={t('connections.privacy_social')} />
            </>
          ) : (
            <Fact icon="eye-outline" text={t('connections.privacy_line')} />
          )}
          <Fact icon="lock-closed-outline" text={t('connections.privacy_token')} />
        </View>

        {conn ? (
          <PrimaryButton label={t('connections.disconnect')} variant="danger" disabled={busy} onPress={onDisconnect} />
        ) : (
          <PrimaryButton
            label={app.available ? t('connections.connect', { name: app.name }) : t('connections.unavailable')}
            loading={busy}
            disabled={!app.available}
            onPress={() => void onConnect()}
          />
        )}
      </ScrollView>

      <TargetSheet
        app={app.slug}
        title={choosing && t(`connections.event_${choosing}`)}
        kind={events.find((e) => e.target)?.target ?? 'repo'}
        chosen={chosenOf(choosing)}
        busy={saving}
        onToggle={(target, on) => choosing && onTarget(choosing, target, on)}
        onClose={() => setChoosing(null)}
      />
    </>
  );
}

function Fact({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={18} color={colors.textMuted} />
      <Text style={[Typography.caption, styles.words, { color: colors.textSecondary }]}>{text}</Text>
    </View>
  );
}

const LOGO = 72;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loading: { marginTop: Spacing.xxl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { padding: Spacing.lg, gap: Spacing.xl, width: '100%', maxWidth: 640, alignSelf: 'center' },
  top: { alignItems: 'center', gap: Spacing.sm },
  center: { textAlign: 'center' },
  note: { borderRadius: Radii.lg, padding: Spacing.lg, gap: Spacing.md },
  section: { gap: Spacing.sm },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radii.lg, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: Sizes.control,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  words: { flex: 1, gap: Spacing.xxs },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.lg + 22 + Spacing.md },
  fact: { flexDirection: 'row', gap: Spacing.sm },
});
