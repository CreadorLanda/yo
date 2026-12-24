import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PlaySheet } from '@/components/play/bits';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Text } from '@/components/ui/text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { changePlaySettings } from '@/data/play-store';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const RULES = [
  ['videocam-off-outline', 'play.rules_camera'],
  ['flag-outline', 'play.rules_leave'],
  ['hand-left-outline', 'play.rules_respect'],
] as const;

/**
 * The rules of playing with strangers, agreed to once. The server keeps the
 * answer and refuses until it has it, so this opens when it says so and then
 * does what the person was trying to do.
 */
export function useStrangerRules() {
  const [then, setThen] = useState<(() => void) | null>(null);
  /** Runs an action; shows the rules if that is what stopped it. */
  const guard = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'consent_required') {
        setThen(() => () => void guard(action));
        return;
      }
      showToast(playError(e), 'error');
    }
  };
  const sheet = <RulesSheet visible={!!then} onClose={() => setThen(null)} onAgreed={() => {
    const go = then;
    setThen(null);
    go?.();
  }} />;
  return { guard, sheet };
}

/** What to tell someone about a refusal they can do something about. */
export function playError(e: unknown): string {
  const code = e instanceof ApiError ? e.code : '';
  switch (code) {
    case 'table_full':
      return t('play.full');
    case 'no_table':
      return t('play.closed');
    case 'friends_only':
      return t('play.friends_only');
    case 'declined':
      return t('play.declined');
    case 'illegal_move':
    case 'not_your_turn':
      return t('play.move_refused');
    default:
      return t('play.failed');
  }
}

/** Closing it is a no. */
export function RulesSheet({ visible, onClose, onAgreed }: { visible: boolean; onClose: () => void; onAgreed: () => void }) {
  const { colors } = useTheme();
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  // Said each time it is asked, never left ticked from the last.
  const [shown, setShown] = useState(visible);
  if (shown !== visible) {
    setShown(visible);
    if (visible) setAdult(false);
  }
  const agree = async () => {
    setBusy(true);
    try {
      await changePlaySettings({ strangers_ok: true });
      onAgreed();
    } catch (e) {
      showToast(playError(e), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <PlaySheet visible={visible} onClose={onClose} title={t('play.rules_title')}>
      <View style={styles.rules}>
        {RULES.map(([icon, key]) => (
          <View key={key} style={styles.rule}>
            <Ionicons name={icon} size={22} color={colors.primary} />
            <Text style={[styles.ruleText, { color: colors.text }]}>{t(key)}</Text>
          </View>
        ))}
      </View>
      <Pressable
        onPress={() => setAdult(!adult)}
        style={styles.adult}
        accessibilityRole="checkbox"
        aria-checked={adult}
        accessibilityLabel={t('play.rules_age')}
      >
        <Ionicons name={adult ? 'checkbox' : 'square-outline'} size={24} color={adult ? colors.primary : colors.textSecondary} />
        <Text style={[Typography.bodyStrong, { color: colors.text }]}>{t('play.rules_age')}</Text>
      </Pressable>
      <PrimaryButton label={t('play.rules_accept')} disabled={!adult} loading={busy} onPress={() => void agree()} />
    </PlaySheet>
  );
}

const styles = StyleSheet.create({
  rules: { gap: Spacing.lg },
  rule: { flexDirection: 'row', gap: Spacing.md },
  ruleText: { ...Typography.callout, flex: 1 },
  adult: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: Sizes.hitTarget, marginVertical: Spacing.lg },
});
