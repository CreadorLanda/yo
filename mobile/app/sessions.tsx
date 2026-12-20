import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { authPinStatus, authRevokeOtherSessions, authRevokeSession, authSessions } from '@/data/api/auth';
import { appAlert, appPrompt } from '@/data/dialog-store';
import {
  formatPinSetAt,
  sessionDevice,
  shortAgo,
  sortSessionsCurrentFirst,
  type AccountSession,
} from '@/data/pin-pad-policy';
import { getLocale, t } from '@/i18n';
import { useTheme } from '@/hooks/use-theme';

/**
 * Active sessions (Definições › Privacidade › Sessões ativas, #585 §2).
 * Ending a session revokes its refresh-token family server-side; when an
 * account PIN is set the server also requires it (X-Account-Pin header).
 */
export default function ActiveSessionsScreen() {
  const { colors, card, isDark } = useTheme();
  const [sessions, setSessions] = useState<AccountSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [pinSet, setPinSet] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const [list, status] = await Promise.all([authSessions(), authPinStatus().catch(() => null)]);
      setSessions(sortSessionsCurrentFirst(list));
      setPinSet(status?.pinSet === true);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const when = (iso?: string) => (iso ? formatPinSetAt(iso, getLocale()) : '');

  // "há 2 h", short enough for its own line: the long date sat beside the
  // start date and was cut to "Último ace…" (#653).
  const ago = (iso: string) => {
    const a = shortAgo(iso);
    if (!a) return '';
    if (a.kind === 'now') return t('sessions.ago_now');
    if (a.kind === 'date') return when(a.iso);
    return t(`sessions.ago_${a.kind}`, { count: a.count });
  };

  const deviceName = (s: AccountSession) => {
    const { system, model } = sessionDevice(s);
    if (system && model) return t('sessions.device_model', { system, model });
    return model ?? system ?? t('sessions.device_unknown');
  };

  const askPinThen = (action: (pin?: string) => Promise<void>) => {
    if (!pinSet) {
      void action(undefined).catch(() => appAlert(t('sessions.failed_title'), t('sessions.failed_body')));
      return;
    }
    appPrompt(t('account_pin.pin_gate_title'), {
      message: t('account_pin.pin_gate_subtitle'),
      secure: true,
      keyboard: 'number-pad',
      cancelLabel: t('common.cancel'),
      submitLabel: t('common.confirm'),
      onSubmit: async (value) => {
        const pin = value.trim();
        if (!/^\d{6,12}$/.test(pin)) return false;
        try {
          await action(pin);
          return true;
        } catch {
          appAlert(t('sessions.failed_title'), t('sessions.failed_body'));
          return false;
        }
      },
    });
  };

  const endOne = (session: AccountSession) => {
    appAlert(t('sessions.end_confirm_title'), t('sessions.end_confirm_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('sessions.end_session'),
        style: 'destructive',
        onPress: () =>
          askPinThen(async (pin) => {
            await authRevokeSession(session.id, pin);
            appAlert(t('sessions.ended'));
            await load();
          }),
      },
    ]);
  };

  const endOthers = () => {
    appAlert(t('sessions.terminate_others_confirm_title'), t('sessions.terminate_others_confirm_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('sessions.terminate_others'),
        style: 'destructive',
        onPress: () =>
          askPinThen(async (pin) => {
            await authRevokeOtherSessions(pin);
            appAlert(t('sessions.terminate_others_done'));
            await load();
          }),
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('auth.back')}>
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text style={[styles.title, { color: colors.text }]}>{t('sessions.title')}</Text>
        </View>

        {failed ? (
          <View style={styles.block}>
            <Text style={[styles.body, { color: colors.textSecondary }]}>{t('sessions.load_failed')}</Text>
            <PrimaryButton label={t('sessions.retry')} onPress={() => void load()} />
          </View>
        ) : loading ? null : sessions.length === 0 ? (
          <Text style={[styles.body, { color: colors.textSecondary }]}>{t('sessions.empty')}</Text>
        ) : (
          <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
            {sessions.map((s, i) => (
              <Pressable
                key={s.id}
                disabled={s.isCurrent}
                onPress={() => endOne(s)}
                style={({ pressed }) => [
                  styles.row,
                  i > 0 && { borderTopWidth: 1, borderTopColor: colors.border },
                  pressed && !s.isCurrent ? { backgroundColor: colors.surfaceMuted } : null,
                ]}
                accessibilityRole={s.isCurrent ? undefined : 'button'}
              >
                <Ionicons
                  name={s.platform === 'ios' ? 'logo-apple' : s.platform === 'android' ? 'logo-android' : 'phone-portrait-outline'}
                  size={20}
                  color={colors.textSecondary}
                />
                <View style={styles.rowText}>
                  <Text style={[styles.rowLabel, { color: colors.text }]} numberOfLines={1}>
                    {deviceName(s)}
                  </Text>
                  {s.isCurrent ? (
                    <View style={[styles.currentPill, { backgroundColor: colors.primary }]}>
                      <Text style={[styles.currentPillText, { color: colors.onPrimary }]}>{t('sessions.this_device')}</Text>
                    </View>
                  ) : null}
                  <Text style={[styles.rowSub, { color: colors.textSecondary }]} numberOfLines={1}>
                    {s.isCurrent
                      ? t('sessions.active_now')
                      : s.lastUsedAt
                        ? t('sessions.last_used', { when: ago(s.lastUsedAt) })
                        : t('sessions.never_used')}
                  </Text>
                  {s.createdAt ? (
                    <Text style={[styles.rowSub, { color: colors.textMuted }]} numberOfLines={1}>
                      {t('sessions.started', { when: when(s.createdAt) })}
                    </Text>
                  ) : null}
                </View>
                {!s.isCurrent ? <Ionicons name="chevron-forward" size={16} color={colors.textMuted} /> : null}
              </Pressable>
            ))}
          </View>
        )}

        {sessions.length > 1 ? (
          <PrimaryButton variant="danger" label={t('sessions.terminate_others')} onPress={endOthers} />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { paddingHorizontal: Spacing.xl, paddingVertical: Spacing.xl, gap: Spacing.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  title: { ...Typography.h1 },
  body: { ...Typography.body },
  block: { gap: Spacing.md },
  card: { borderWidth: 1, borderRadius: Radii.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  rowText: { flex: 1, gap: 2 },
  rowLabel: { ...Typography.bodyStrong },
  rowSub: { ...Typography.caption },
  currentPill: { alignSelf: 'flex-start', borderRadius: Radii.pill, paddingHorizontal: Spacing.sm, paddingVertical: 2 },
  currentPillText: { ...Typography.micro, fontWeight: '700' },
});
