import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PlaySheet, TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { doorKey } from '@/data/play-model';
import { changePlaySettings } from '@/data/play-store';
import { showToast } from '@/data/toast-store';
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
  const [then, setThen] = useState<{ go: () => void; no?: () => void } | null>(null);
  /** Runs an action; shows the rules if that is what stopped it. `at`: the table it is about, if any. `no`: it was not done, and will not be. */
  const guard = async (action: () => Promise<void>, at?: { from_chat: boolean }, no?: () => void) => {
    try {
      await action();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'consent_required') {
        setThen({ go: () => void guard(action, at, no), no });
        return;
      }
      showToast(playError(e, at), 'error');
      no?.();
    }
  };
  const sheet = <RulesSheet visible={!!then} onClose={() => {
    setThen(null);
    then?.no?.();
  }} onAgreed={() => {
    setThen(null);
    then?.go();
  }} />;
  return { guard, sheet };
}

/** What to tell someone about a refusal they can do something about. */
export function playError(e: unknown, at?: { from_chat: boolean }): string {
  const code = e instanceof ApiError ? e.code : '';
  switch (code) {
    case 'table_full':
      return t('play.full');
    case 'no_table':
      return t('play.closed');
    case 'friends_only':
      return t(doorKey({ can: 'friends_only', ...at }));
    case 'declined':
      return t('play.declined');
    case 'test_only':
      return t('webgames.test_only');
    case 'old_build':
      return t('webgames.old_build');
    case 'illegal_move':
    case 'not_your_turn':
      return t('play.move_refused');
    default:
      return t('play.failed');
  }
}

/** Closing it is a no. */
export function RulesSheet({ visible, onClose, onAgreed }: { visible: boolean; onClose: () => void; onAgreed: () => void }) {
  const c = useTable();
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
            <Ionicons name={icon} size={22} color={c.main} />
            <Text style={[styles.ruleText, { color: c.text }]}>{t(key)}</Text>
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
        <Ionicons name={adult ? 'checkbox' : 'square-outline'} size={24} color={adult ? c.text : c.soft} />
        <Text style={[Typography.bodyStrong, { color: c.text }]}>{t('play.rules_age')}</Text>
      </Pressable>
      <TableButton tone="main" label={t('play.rules_accept')} disabled={!adult} busy={busy} onPress={() => void agree()} />
    </PlaySheet>
  );
}

const styles = StyleSheet.create({
  rules: { gap: Spacing.lg },
  rule: { flexDirection: 'row', gap: Spacing.md },
  ruleText: { ...Typography.callout, flex: 1 },
  adult: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: Sizes.hitTarget, marginVertical: Spacing.lg },
});
