import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { useOnline, watchDeviceNetwork } from '@/data/connection';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * A strip across the top only while the device has no internet (#349). A
 * server that is down does not show it. It does not take touches, so what is
 * under it still works, and it goes the moment the device is back online.
 */
export function OfflineBanner() {
  const online = useOnline();
  useEffect(() => {
    void watchDeviceNetwork();
  }, []);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  if (online) return null;
  return (
    <Animated.View
      entering={FadeInUp.duration(180)}
      exiting={FadeOutUp.duration(160)}
      pointerEvents="none"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.wrap, { backgroundColor: colors.danger, paddingTop: insets.top + Spacing.xs }]}
    >
      <View style={styles.row}>
        <Ionicons name="cloud-offline-outline" size={16} color={colors.onPrimary} />
        <Text style={[styles.text, { color: colors.onPrimary }]}>{t('connection.offline')}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingBottom: Spacing.xs, zIndex: 1000 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs },
  text: { ...Typography.label },
});
