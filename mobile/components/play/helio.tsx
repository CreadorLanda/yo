import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeOut, ZoomIn } from 'react-native-reanimated';

import { Drawing, useDrawingId } from '@/components/play/drawing';
import { helioBust, zwoFlag } from '@/components/play/drawings/helio';
import { useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import type { Saying } from '@/data/helio';
import type { TableColors } from '@/data/play-theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

export const HelioFace = memo(function HelioFace({ size }: { size: number }) {
  const id = useDrawingId();
  return <Drawing svg={helioBust(id)} w={size} h={size} />;
});

/** His name, what he is worth, and where he is from. */
export function HelioName({ small }: { small?: boolean }) {
  const styles = useTableStyles(make);
  return (
    <View style={styles.name} accessible accessibilityLabel={`Hélio, ${t('play.founder')}`}>
      <Text style={[styles.who, small && styles.whoSmall]}>Hélio</Text>
      <Text style={[styles.worth, small && styles.worthSmall]}>???</Text>
      <Drawing svg={zwoFlag()} w={small ? 21 : 27} h={small ? 14 : 18} />
    </View>
  );
}

const FACE = 104;

/** Hélio and what he has just said. */
export function HelioTalks({ saying }: { saying: Saying }) {
  const styles = useTableStyles(make);
  const still = useReduceMotion();
  const words = t(`play.helio_${saying.when}_${saying.n}`);
  return (
    <View style={styles.talks}>
      <HelioFace size={FACE} />
      <Animated.View key={words} entering={still ? undefined : ZoomIn.duration(170)} exiting={still ? undefined : FadeOut.duration(90)} style={styles.bubble} accessibilityLiveRegion="polite">
        <View style={styles.tail} />
        <Text style={styles.words} numberOfLines={3} maxFontSizeMultiplier={1.3}>{words}</Text>
      </Animated.View>
    </View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  name: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  who: { ...Typography.h2, fontWeight: '800', color: c.text },
  whoSmall: { ...Typography.bodyStrong, fontWeight: '700' },
  worth: { ...Typography.h3, fontWeight: '500', color: c.soft },
  worthSmall: { ...Typography.body },
  talks: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  // Light in every theme: it is what he says, and not a part of the page.
  bubble: { flexShrink: 1, minHeight: 54, justifyContent: 'center', backgroundColor: PlayColors.paper, borderRadius: Radii.lg, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, ...Shadows.float },
  // A corner of a square, turned, half under the bubble.
  tail: { position: 'absolute', left: -6, width: 15, height: 15, borderRadius: 3, backgroundColor: PlayColors.paper, transform: [{ rotate: '45deg' }] },
  words: { ...Typography.bodyStrong, fontSize: 17, lineHeight: 23, color: PlayColors.ink },
});
