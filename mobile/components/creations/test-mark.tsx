import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import { t } from '@/i18n';

/**
 * On everything that nobody of the team has looked at, wherever it is seen, so
 * that it is never taken for something that was. `over`: on a picture or a game,
 * whatever they draw.
 */
export function TestMark({ over, work }: { over?: boolean; /** From the computer of whoever is looking. */ work?: boolean }) {
  const c = useTable();
  return (
    <View style={[styles.mark, { backgroundColor: over ? PlayColors.gold : c.quiet }]}>
      <Ionicons name="flask" size={12} color={over ? PlayColors.goldInk : c.text} />
      <Text style={[Typography.micro, { color: over ? PlayColors.goldInk : c.text }]} numberOfLines={1} maxFontSizeMultiplier={1.4}>{t(work ? 'creations.from_computer' : 'creations.under_test')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'center', borderRadius: Radii.pill, paddingHorizontal: Spacing.sm, paddingVertical: 3 },
});
