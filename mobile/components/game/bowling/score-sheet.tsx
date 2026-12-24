import { StyleSheet, View } from 'react-native';

import { useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { GameView } from '@/data/bowling/score';
import type { TableColors } from '@/data/play-theme';
import { t } from '@/i18n';

/** Ten frames in a row: what each ball did, and the total so far under it. */
export function ScoreSheet({ game }: { game: GameView }) {
  const styles = useTableStyles(make);
  return (
    <View
      style={styles.sheet}
      accessible
      accessibilityLabel={`${t('bowling.frame', { n: game.current + 1 })}. ${t('bowling.total')}: ${game.score}`}
    >
      {game.frames.map((frame, i) => {
        const on = !game.done && i === game.current;
        const played = frame.marks.length > 0;
        return (
          <View key={i} style={[styles.cell, on && styles.cellOn, i === 9 && styles.last]}>
            <Text style={[styles.marks, on && styles.inkOn, !played && !on && styles.waiting]} numberOfLines={1} maxFontSizeMultiplier={1}>
              {played ? frame.marks.join(' ') : i + 1}
            </Text>
            <Text style={[styles.total, on && styles.inkOn]} numberOfLines={1} maxFontSizeMultiplier={1}>
              {frame.total ?? ' '}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  sheet: { flexDirection: 'row', padding: Spacing.xs, borderRadius: Radii.xl, backgroundColor: c.sheet },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: Radii.lg, backgroundColor: 'transparent' },
  last: { flex: 1.5 },
  cellOn: { backgroundColor: c.on },
  marks: { ...Typography.micro, color: c.soft },
  waiting: { opacity: 0.55 },
  total: { ...Typography.label, color: c.text, fontVariant: ['tabular-nums'] },
  inkOn: { color: c.onInk },
});
