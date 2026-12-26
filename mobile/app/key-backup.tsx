import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PinPad } from '@/components/ui/pin-pad';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import type { KeyBackupStatus } from '@/data/api/key-backup';
import { PIN_LENGTH } from '@/data/crypto/key-backup';
import { appAlert } from '@/data/dialog-store';
import { syncImports } from '@/data/imports-store';
import {
  backupOnThisPhone,
  backupStatus,
  restoreFromBackup,
  setUpBackup,
  turnOffBackup,
  uploadBackup,
  type RestoreResult,
} from '@/data/key-backup-store';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/**
 * PIN key backup (Definições › Privacidade): a copy of this account's
 * end-to-end keys, sealed with a PIN only the person knows, so a new phone can
 * open old messages. Distinct from the account PIN, which the server sees.
 */
type Stage = 'menu' | 'create' | 'confirm' | 'restore';

function when(iso: string | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString(getLocale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function KeyBackupScreen() {
  const { colors, card, isDark } = useTheme();
  const params = useLocalSearchParams<{ restore?: string }>();
  const [status, setStatus] = useState<KeyBackupStatus | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [mine, setMine] = useState(false);
  const [stage, setStage] = useState<Stage>('menu');
  const [firstPin, setFirstPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);

  const load = useCallback(async () => {
    try {
      const [s, here] = await Promise.all([backupStatus(), backupOnThisPhone()]);
      setStatus(s);
      setMine(here && s.exists);
      setUnavailable(false);
      return s;
    } catch (err) {
      setUnavailable(err instanceof ApiError && err.code === 'backup_unavailable');
      setStatus(null);
      return null;
    }
  }, []);

  useEffect(() => {
    void load().then((s) => {
      if (params.restore === '1' && s?.exists && s.has_blob) setStage('restore');
    });
  }, [load, params.restore]);

  const toMenu = () => {
    setError(null);
    setFirstPin('');
    setStage('menu');
  };

  const back = () => (stage === 'menu' ? router.back() : toMenu());

  const fail = (message: string) => {
    setError(message);
    setRound((n) => n + 1);
  };

  const create = async (pin: string) => {
    if (!firstPin) {
      setFirstPin(pin);
      setError(null);
      setStage('confirm');
      return;
    }
    if (pin !== firstPin) {
      setFirstPin('');
      setStage('create');
      fail(t('key_backup.mismatch'));
      return;
    }
    setBusy(true);
    try {
      if (!(await setUpBackup(pin))) {
        toMenu();
        return;
      }
      showToast(t('key_backup.created'), 'success');
      await load();
      toMenu();
    } catch {
      setFirstPin('');
      setStage('create');
      fail(t('key_backup.failed'));
    } finally {
      setBusy(false);
    }
  };

  const explain = (r: RestoreResult): string => {
    switch (r.kind) {
      case 'wrong':
        return r.lockedUntil
          ? t('key_backup.wrong_wait', { count: r.attemptsLeft, when: when(r.lockedUntil) })
          : t('key_backup.wrong', { count: r.attemptsLeft });
      case 'locked':
        return t('key_backup.locked', { when: when(r.lockedUntil), count: r.attemptsLeft });
      case 'unreadable':
        return t('key_backup.unreadable');
      default:
        return t('key_backup.failed');
    }
  };

  const restore = async (pin: string) => {
    setBusy(true);
    try {
      const r = await restoreFromBackup(pin);
      if (r.kind === 'restored') {
        appAlert(t('key_backup.restored_title'), t('key_backup.restored_body'));
        // Their keys came with the others.
        void syncImports();
        await load();
        toMenu();
        return;
      }
      if (r.kind === 'wiped' || r.kind === 'none') {
        appAlert(t('key_backup.wiped_title'), t(r.kind === 'wiped' ? 'key_backup.wiped_body' : 'key_backup.none_body'));
        await load();
        toMenu();
        return;
      }
      await load();
      fail(explain(r));
    } catch {
      fail(t('key_backup.failed'));
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    setBusy(true);
    try {
      await uploadBackup();
      showToast(t('key_backup.updated'), 'success');
      await load();
    } catch {
      showToast(t('key_backup.failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const turnOff = () => {
    appAlert(t('key_backup.off_title'), t('key_backup.off_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('key_backup.off_action'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await turnOffBackup();
              await load();
            } catch {
              showToast(t('key_backup.failed'), 'error');
            }
          })();
        },
      },
    ]);
  };

  const replaceOther = () => {
    appAlert(t('key_backup.replace_title'), t('key_backup.replace_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('key_backup.replace_action'), style: 'destructive', onPress: () => setStage('create') },
    ]);
  };

  const exists = !!status?.exists && !!status.has_blob;
  const lockedUntil = status?.locked_until;

  let statusLine = t('key_backup.status_none');
  let statusIcon: keyof typeof Ionicons.glyphMap = 'cloud-offline-outline';
  let statusColor = colors.textSecondary;
  if (unavailable) {
    statusLine = t('key_backup.status_unavailable');
  } else if (!status) {
    statusLine = t('key_backup.status_loading');
  } else if (mine) {
    statusLine = t('key_backup.status_on', { when: when(status.updated_at) });
    statusIcon = 'shield-checkmark-outline';
    statusColor = colors.success;
  } else if (exists) {
    statusLine = t('key_backup.status_elsewhere', { when: when(status.updated_at) });
    statusIcon = 'cloud-download-outline';
    statusColor = colors.primary;
  }

  const headerTitle =
    stage === 'restore' ? t('key_backup.restore_action') : stage === 'menu' ? t('key_backup.title') : t('key_backup.create_action');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={back} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('auth.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">
          {headerTitle}
        </Text>
        {busy ? <ActivityIndicator color={colors.primary} /> : null}
      </View>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {stage === 'menu' ? (
          <>
            <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
              <View style={styles.statusRow}>
                <Ionicons name={statusIcon} size={22} color={statusColor} />
                <Text style={[styles.status, { color: colors.text }]}>{statusLine}</Text>
              </View>
              <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('key_backup.what')}</Text>
              <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('key_backup.not_account_pin')}</Text>
              <Text style={[styles.hint, { color: colors.textSecondary }]}>
                {t('key_backup.attempts', { free: 3, max: 10 })}
              </Text>
              {lockedUntil ? (
                <Text style={[styles.hint, { color: colors.warning }]}>
                  {t('key_backup.locked', { when: when(lockedUntil), count: status?.attempts_left ?? 0 })}
                </Text>
              ) : null}
            </View>

            {unavailable || !status ? null : (
              <View style={styles.actions}>
                {mine ? (
                  <>
                    <PrimaryButton label={t('key_backup.update_action')} onPress={() => void refresh()} disabled={busy} />
                    <PrimaryButton label={t('key_backup.change_action')} onPress={() => setStage('create')} disabled={busy} />
                    <PrimaryButton variant="danger" label={t('key_backup.off_action')} onPress={turnOff} disabled={busy} />
                  </>
                ) : exists ? (
                  <>
                    <PrimaryButton label={t('key_backup.restore_action')} onPress={() => setStage('restore')} disabled={busy} />
                    <Pressable onPress={replaceOther} hitSlop={8} style={styles.link} accessibilityRole="button">
                      <Text style={[styles.linkText, { color: colors.primary }]}>{t('key_backup.replace_action')}</Text>
                    </Pressable>
                  </>
                ) : (
                  <PrimaryButton label={t('key_backup.create_action')} onPress={() => setStage('create')} disabled={busy} />
                )}
              </View>
            )}
          </>
        ) : null}

        {stage === 'create' || stage === 'confirm' ? (
          <PinPad
            key={`${stage}-${round}`}
            title={stage === 'confirm' ? t('key_backup.confirm_title') : t('key_backup.pin_title')}
            subtitle={stage === 'confirm' ? undefined : t('key_backup.pin_subtitle')}
            expectedLength={PIN_LENGTH}
            error={error}
            busy={busy}
            onCancel={toMenu}
            onSubmit={create}
          />
        ) : null}

        {stage === 'restore' ? (
          <PinPad
            key={`restore-${round}`}
            title={t('key_backup.restore_title')}
            subtitle={
              status ? t('key_backup.restore_subtitle', { count: status.attempts_left }) : undefined
            }
            expectedLength={PIN_LENGTH}
            error={error}
            busy={busy}
            onCancel={toMenu}
            onSubmit={restore}
          />
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { ...Typography.h3, flex: 1 },
  scroll: { paddingHorizontal: Spacing.xl, paddingTop: Spacing.lg, paddingBottom: Spacing.xxxl, gap: Spacing.lg },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: Radii.lg, padding: Spacing.lg, gap: Spacing.sm },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  status: { ...Typography.bodyStrong, flex: 1 },
  hint: { ...Typography.caption },
  actions: { gap: Spacing.md },
  link: { alignSelf: 'center', paddingVertical: Spacing.sm },
  linkText: { ...Typography.bodyStrong },
});
