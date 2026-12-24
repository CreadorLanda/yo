import { StyleSheet, View } from 'react-native';

import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { t } from '@/i18n';

/** Where the lane cannot be drawn. */
export function LaneUnavailable() {
  const c = useTable();
  return (
    <View style={styles.root}>
      <Text style={[styles.text, { color: c.text }]}>{t('bowling.unavailable')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  text: { ...Typography.body, textAlign: 'center' },
});
