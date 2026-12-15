import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PinPad } from '@/components/ui/pin-pad';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

export type PinCreateFlowProps = {
  /** First-step title. Defaults to the registration wording. */
  title?: string;
  subtitle?: string;
  /** Second-step title. */
  confirmTitle?: string;
  /**
   * Persists the confirmed PIN. Throw to stay on the confirm step with the
   * pad shaken; resolve when the server has it.
   */
  onSubmit: (pin: string) => Promise<void>;
  onCancel?: () => void;
  busy?: boolean;
};

/**
 * Enter → confirm, the creation dance shared by registration and Settings.
 *
 * Keeps the first entry in memory only, for the length of this mount, so
 * the two entries can be compared. A mismatch goes back to the first step
 * with a short message — comparing is all the client ever does with an
 * account PIN; the server is the only verifier that matters.
 */
export function PinCreateFlow({
  title,
  subtitle,
  confirmTitle,
  onSubmit,
  onCancel,
  busy = false,
}: PinCreateFlowProps) {
  const { colors } = useTheme();
  const [firstEntry, setFirstEntry] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Bumped to remount the pad with empty dots after a mismatch or a failure.
  const [round, setRound] = useState(0);

  const resetToFirst = (message: string) => {
    setFirstEntry(null);
    setError(message);
    setRound((n) => n + 1);
  };

  const handleSubmit = async (pin: string) => {
    if (firstEntry == null) {
      setFirstEntry(pin);
      setError(null);
      setRound((n) => n + 1);
      return;
    }
    if (pin !== firstEntry) {
      resetToFirst(t('account_pin.mismatch'));
      return;
    }
    try {
      await onSubmit(pin);
    } catch {
      // Stay on the confirm step with cleared dots and one short line; the
      // caller decides whether a dialog with the server's reason is needed.
      setError(t('account_pin.create_failed'));
      setRound((n) => n + 1);
      throw new Error('pin_create_failed');
    }
    setFirstEntry(null);
    setRound((n) => n + 1);
  };

  const confirming = firstEntry != null;

  return (
    <View style={styles.wrap}>
      <PinPad
        key={round}
        title={confirming ? (confirmTitle ?? t('account_pin.confirm_title')) : (title ?? t('account_pin.create_title'))}
        subtitle={confirming ? t('account_pin.confirm_subtitle') : subtitle}
        onSubmit={handleSubmit}
        onCancel={onCancel}
        error={error}
        busy={busy}
      />
      {!confirming ? (
        <Text style={[styles.hint, { color: colors.textMuted }]}>
          {t('account_pin.same_as_lock_hint')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  hint: { ...Typography.caption, textAlign: 'center' },
});
