import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import { Movable } from '@/components/ui/movable';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Shadows, Spacing, Typography } from '@/constants/theme';
import { healthOf, HOLDS, type Health } from '@/data/creations/frames';
import type { Tools } from '@/data/creations/tools';
import { t } from '@/i18n';

const BARS = 10;
const TALL = 16;
const INK: Record<Health, string> = { fine: PlayColors.onScrim, low: PlayColors.goldInk, bad: PlayColors.paper };
const GROUND: Record<Health, string> = { fine: PlayColors.scrim, low: PlayColors.gold, bad: PlayColors.leave };

/**
 * How what is being made runs, over it and never in its way: it goes where the
 * finger puts it. When it passes what is asked of everything on Zwo it turns,
 * and says so in words. A touch opens the tools.
 */
export function ToolsPill({ tools, health, onOpen }: { tools: Tools; health: Health; onOpen: () => void }) {
  const { seconds, errors } = tools;
  const last = seconds[seconds.length - 1];
  const ink = INK[health];
  const says = last ? t('developer.per_second', { count: Math.round(last.fps) }) : t('developer.tools');
  return (
    // Over a game it is out of the way of its middle, and over a page out of the way of its words.
    <Movable start={tools.open.kind === 'game' ? { x: 0, y: 0.2 } : { x: 1, y: 0.86 }}>
      <Pressable
        onPress={onOpen}
        style={({ pressed }) => [Shadows.md, styles.pill, { backgroundColor: GROUND[health] }, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={[t('developer.tools'), last ? says : '', health === 'fine' ? '' : t(`developer.runs_${health}`), errors ? t(errors === 1 ? 'developer.errors_one' : 'developer.errors_count', { count: errors }) : ''].filter(Boolean).join('. ')}
      >
        <Animated.View layout={LinearTransition.duration(180)} style={styles.row}>
          {health === 'fine' ? null : <Animated.View entering={FadeIn.duration(180)}><Ionicons name="warning" size={16} color={ink} /></Animated.View>}
          {last ? (
            <View style={styles.bars} aria-hidden>
              {/* All of its places from the first second, so that it does not grow under a finger. */}
              {Array.from({ length: BARS }, (_, i) => seconds[seconds.length - BARS + i]).map((s, i) => (
                <View key={s?.at ?? -i} style={[styles.bar, { height: s ? Math.max(2, Math.min(1, s.fps / 60) * TALL) : 2, backgroundColor: ink, opacity: !s ? 0.3 : healthOf(s.fps, HOLDS.fps) === 'fine' ? 0.62 : 1 }]} />
              ))}
            </View>
          ) : (
            <Ionicons name="construct" size={16} color={ink} />
          )}
          {last ? <Text style={[Typography.label, styles.number, { color: ink }]} maxFontSizeMultiplier={1.3}>{Math.round(last.fps)}</Text> : null}
          {errors ? (
            <View style={[styles.errors, health === 'bad' && { backgroundColor: PlayColors.scrim }]}>
              <Text style={[Typography.micro, { color: PlayColors.paper }]} maxFontSizeMultiplier={1.3}>{errors > 99 ? '99+' : errors}</Text>
            </View>
          ) : null}
        </Animated.View>
      </Pressable>
    </Movable>
  );
}

const styles = StyleSheet.create({
  pill: { minHeight: 38, minWidth: 44, borderRadius: Radii.pill, paddingHorizontal: Spacing.md, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: TALL },
  bar: { width: 3, borderTopLeftRadius: 1.5, borderTopRightRadius: 1.5 },
  number: { fontVariant: ['tabular-nums'] },
  errors: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center', backgroundColor: PlayColors.leave },
  pressed: { opacity: 0.8 },
});
