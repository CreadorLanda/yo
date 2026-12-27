import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Said before talking to, or adding, a bot nobody has checked (#327). */
export function UnverifiedNote() {
  const { colors, card } = useTheme();
  return (
    <View style={[styles.note, { backgroundColor: card, borderColor: colors.warning }]} accessibilityRole="alert">
      <Ionicons name="warning-outline" size={20} color={colors.warning} />
      <View style={styles.text}>
        <Text style={[styles.title, { color: colors.text }]}>{t('bots.unverified_title')}</Text>
        <Text style={[styles.body, { color: colors.textSecondary }]}>{t('bots.unverified_body')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { alignSelf: 'stretch', flexDirection: 'row', gap: Spacing.md, padding: Spacing.lg, borderWidth: 1, borderRadius: Radii.lg },
  text: { flex: 1, gap: Spacing.xxs },
  title: { ...Typography.bodyStrong },
  body: { ...Typography.caption },
});
