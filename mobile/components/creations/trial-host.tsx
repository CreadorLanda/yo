import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Movable } from '@/components/ui/movable';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Shadows, Sizes, Spacing, Typography } from '@/constants/theme';
import { keepTrial, stopTrial, TRIAL_MS, useTrial } from '@/data/creations/theme-trial';
import { t } from '@/i18n';

/** A theme is being tried on: how long is left of the minute, and the two ways it can end. Over any screen, since the whole app wears it. */
export function TrialHost() {
  const trial = useTrial();
  if (!trial) return null;
  return <Pill key={trial.ends} name={trial.pack.name} ends={trial.ends} />;
}

/** It says what this is for this long, and then keeps out of the way. */
const SAYS_MS = 5000;

function Pill({ name, ends }: { name: string; ends: number }) {
  const c = useTable();
  const { height } = useWindowDimensions();
  const [busy, setBusy] = useState(false);
  const [says, setSays] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setSays(false), SAYS_MS);
    return () => clearTimeout(timer);
  }, []);
  const left = useSharedValue(Math.max(0, (ends - Date.now()) / TRIAL_MS));
  useEffect(() => {
    left.value = withTiming(0, { duration: Math.max(0, ends - Date.now()), easing: Easing.linear });
  }, [ends, left]);
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: left.value }] }));
  return (
    // Over the bar at the foot of the app: walking around is what it is for.
    <Movable start={{ x: 0.5, y: 1 - (Sizes.tabBar + 62) / height }}>
      <View style={[Shadows.md, styles.pill]}>
        <SheetGlass color={c.sheet} dark={c.dark} />
        {says ? (
          <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(120)} style={styles.says}>
            <Text style={[Typography.caption, { color: c.soft }]}>{t('creations.trial')}</Text>
          </Animated.View>
        ) : null}
        <View style={styles.row}>
          <Text style={[Typography.label, styles.name, { color: c.text }]} numberOfLines={1}>{name}</Text>
          <TableButton
            small
            tone="main"
            label={t('creations.trial_keep')}
            busy={busy}
            onPress={() => {
              setBusy(true);
              void keepTrial().finally(() => setBusy(false));
            }}
          />
          <Pressable onPress={stopTrial} hitSlop={10} style={styles.close} accessibilityRole="button" accessibilityLabel={t('creations.trial_stop')}>
            <Ionicons name="close" size={20} color={c.soft} />
          </Pressable>
        </View>
        <Animated.View style={[styles.left, line]} />
      </View>
    </Movable>
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: Radii.xl, overflow: 'hidden', maxWidth: 320 },
  says: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingLeft: Spacing.lg, paddingRight: Spacing.md, paddingVertical: Spacing.sm + 1 },
  name: { flexShrink: 1, maxWidth: 160 },
  close: { width: 26, height: 36, alignItems: 'center', justifyContent: 'center' },
  left: { height: 3, backgroundColor: PlayColors.gold, transformOrigin: 'left' },
});
