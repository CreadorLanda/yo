import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { dayLabel } from '@/data/time-labels';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/** The day the messages under it were sent. */
export function DayPill({ at }: { at: string }) {
  const { colors, chat, layout } = useTheme();
  if (layout.datePillStyle === 'hidden') return null;
  const plain = layout.datePillStyle === 'text';
  return (
    <View style={[styles.row, !layout.centerDatePills && styles.start]}>
      <View style={[styles.pill, !plain && { backgroundColor: chat.datePillBg || colors.surface }]}>
        <Text style={[styles.text, { color: chat.datePillText || colors.textSecondary }]} accessibilityRole="header">
          {dayLabel(at, new Date(), getLocale(), { today: t('chat.today'), yesterday: t('chat.yesterday') })}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', marginTop: Spacing.sm, marginBottom: Spacing.md },
  start: { alignItems: 'flex-start' },
  pill: { paddingHorizontal: Spacing.md, paddingVertical: 5, borderRadius: Radii.pill },
  text: { ...Typography.caption, fontWeight: '600' },
});
