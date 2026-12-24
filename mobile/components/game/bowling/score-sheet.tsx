import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { BowlingColors, Radii, Typography } from '@/constants/theme';
import type { GameView } from '@/data/bowling/score';
import { t } from '@/i18n';

export function ScoreSheet({ game }: { game: GameView }) {
  return (
    <View
      style={styles.sheet}
      accessible
      accessibilityLabel={`${t('bowling.frame', { n: game.current + 1 })}. ${t('bowling.total')}: ${game.score}`}
    >
      {game.frames.map((frame, i) => {
        const on = !game.done && i === game.current;
        const ink = { color: on ? BowlingColors.onActive : BowlingColors.onStage };
        return (
          <View key={i} style={[styles.cell, i > 0 && styles.divided, on && styles.cellOn, i === 9 && styles.last]}>
            <Text style={[styles.marks, ink]} numberOfLines={1} maxFontSizeMultiplier={1}>
              {frame.marks.join(' ') || ' '}
            </Text>
            <Text style={[styles.total, ink]} numberOfLines={1} maxFontSizeMultiplier={1}>
              {frame.total ?? ' '}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    flexDirection: 'row',
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: BowlingColors.panel,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: BowlingColors.hairline,
  },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 6 },
  last: { flex: 1.5 },
  divided: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: BowlingColors.hairline },
  cellOn: { backgroundColor: BowlingColors.panelActive },
  marks: { ...Typography.micro },
  total: { ...Typography.label, fontVariant: ['tabular-nums'] },
});
