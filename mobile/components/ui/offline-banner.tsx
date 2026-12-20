import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { useOnline, watchDeviceNetwork } from '@/data/connection';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const IN = { duration: 280, easing: Easing.out(Easing.cubic) };
const OUT = { duration: 220, easing: Easing.in(Easing.cubic) };

/**
 * A strip at the top while the device has no internet (#349), whether the
 * device says so or the internet stops answering. A server that is down does
 * not show it.
 *
 * It takes room rather than covering what is there, like the call bar: the
 * screen below moves down with it, so a header stays whole. It grows in from
 * the top and folds away the same way once the internet is back.
 */
export function OfflineBanner() {
  const online = useOnline();
  useEffect(() => {
    void watchDeviceNetwork();
  }, []);
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(!online);
  const full = useSharedValue(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!online) setMounted(true);
    progress.value = withTiming(online ? 0 : 1, online ? OUT : IN, (finished) => {
      if (finished && online) runOnJS(setMounted)(false);
    });
  }, [online, progress]);

  const wrapStyle = useAnimatedStyle(() => ({ height: progress.value * full.value }));
  const contentStyle = useAnimatedStyle(() => ({ opacity: progress.value }));

  if (!mounted) return null;
  return (
    <Animated.View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.wrap, { backgroundColor: colors.danger }, wrapStyle]}
    >
      {/* Anchored to the bottom, so it slides down as the strip opens. */}
      <Animated.View
        onLayout={(e) => {
          full.value = e.nativeEvent.layout.height;
        }}
        style={[styles.content, { paddingTop: insets.top + Spacing.xs }, contentStyle]}
      >
        <View style={styles.row}>
          <Ionicons name="cloud-offline-outline" size={16} color={colors.onPrimary} />
          <Text style={[styles.text, { color: colors.onPrimary }]} numberOfLines={1}>
            {t('connection.offline')}
          </Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * For what sits right under the strip and pads itself for the status bar (the
 * call bar): while the strip shows, it already covers the status bar.
 */
export function BelowOfflineBanner({ children }: { children: ReactNode }) {
  const online = useOnline();
  const insets = useSafeAreaInsets();
  if (online) return children;
  return (
    <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}>
      {children}
    </SafeAreaInsetsContext.Provider>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden' },
  content: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: Spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.xs },
  text: { ...Typography.label },
});
