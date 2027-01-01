import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { contactTeam } from '@/data/team-contact';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** "Contact the team", for the sign-in screens, which cannot reach Settings. */
export function TeamContactLink() {
  const { colors } = useTheme();

  return (
    <Pressable accessibilityRole="button" onPress={() => void contactTeam()} style={styles.link}>
      <Text style={[styles.label, { color: colors.primary }]}>{t('settings.help_contact')}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'center', paddingVertical: Spacing.md, paddingHorizontal: Spacing.lg },
  label: { ...Typography.caption },
});
