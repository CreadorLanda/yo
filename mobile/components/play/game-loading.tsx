import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import { t } from '@/i18n';

/** Said over a game that is on its way, so that nobody takes the wait for a game that stopped. */
export function GameLoading({ name, bottom }: { name: string; /** From the bottom edge. Left out, it is in the middle. */ bottom?: number }) {
  return (
    <Animated.View
      entering={FadeIn.duration(180)}
      exiting={FadeOut.duration(160)}
      pointerEvents="none"
      style={[styles.over, bottom === undefined ? styles.middle : { justifyContent: 'flex-end', paddingBottom: bottom }]}
    >
      <View style={styles.pill} accessible accessibilityRole="progressbar" accessibilityLabel={t('play.loading_game', { name })} accessibilityLiveRegion="polite">
        <ActivityIndicator color={PlayColors.onScrim} />
        <Text style={[Typography.label, styles.words]} numberOfLines={1} maxFontSizeMultiplier={1.4}>{t('play.loading_game', { name })}</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  over: { ...StyleSheet.absoluteFillObject, alignItems: 'center', paddingHorizontal: Spacing.lg },
  middle: { justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 48, paddingHorizontal: Spacing.xl, borderRadius: Radii.pill, backgroundColor: PlayColors.scrim },
  words: { color: PlayColors.onScrim, flexShrink: 1 },
});
