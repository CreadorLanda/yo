import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { BowlingColors, Spacing, Typography } from '@/constants/theme';
import { t } from '@/i18n';

import type { BowlingLaneProps } from './lane-props';

/** The browser has no CanvasKit loaded, so the lane cannot be drawn there. */
export function BowlingLane(_: BowlingLaneProps) {
  return (
    <View style={styles.root}>
      <Text style={styles.text}>{t('bowling.unavailable')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  text: { ...Typography.body, color: BowlingColors.onStage, textAlign: 'center' },
});
