import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTable, useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { patchTable, type PlayTable } from '@/data/api/play';
import { HAND_SIZE } from '@/data/play-model';
import type { TableColors } from '@/data/play-theme';
import { t } from '@/i18n';

/** What there is to choose about a game before it starts: the host chooses, the others read it. */
export function GameOptions({ table, host, onFail }: { table: PlayTable; host: boolean; onFail: (e: unknown) => void }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const hand = table.options?.hand;
  if (table.game !== 'burro' || !hand) return null;
  if (!host) return <Text style={styles.note}>{t('play.hand_size_note', { count: hand })}</Text>;
  const set = (n: number) => void patchTable(table.id, { options: { hand: n } }).catch(onFail);
  const step = (by: 1 | -1) => {
    const n = hand + by;
    const off = n < HAND_SIZE.min || n > HAND_SIZE.max;
    return (
      <Pressable
        onPress={() => set(n)}
        disabled={off}
        accessibilityRole="button"
        aria-disabled={off}
        accessibilityLabel={`${t('play.hand_size')}: ${t(by > 0 ? 'play.more' : 'play.less')}`}
        style={({ pressed }) => [styles.step, off && styles.off, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name={by > 0 ? 'add' : 'remove'} size={20} color={c.text} />
      </Pressable>
    );
  };
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{t('play.hand_size')}</Text>
      {step(-1)}
      <Text style={styles.value} accessibilityLiveRegion="polite">{hand}</Text>
      {step(1)}
    </View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  note: { ...Typography.callout, color: c.soft, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  label: { ...Typography.body, color: c.text, flex: 1 },
  step: { width: Sizes.iconButton, height: Sizes.iconButton, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet },
  off: { opacity: 0.4 },
  value: { ...Typography.h3, color: c.text, minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] },
});
