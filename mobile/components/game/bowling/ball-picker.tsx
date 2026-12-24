import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { PlaySheet } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { ballColors, CLOTHS, type BallColors, type BowlingCloth } from '@/data/bowling/paint';
import { saveBowling, useBowlingPrefs } from '@/data/bowling/store';
import { t } from '@/i18n';

/** The band's figures, flat, as the lane draws them round the ball. */
function Figures({ cloth, colors: [, , one, two] }: { cloth: BowlingCloth; colors: BallColors }) {
  return [-14, -7, 0, 7, 14].map((y, i) => {
    if (cloth === 'kente') return <Rect key={y} x={-2.6} y={y - 2.4} width={5.2} height={4.8} fill={i % 2 ? one : two} />;
    if (cloth === 'bogolan') return <Path key={y} d={`M-2.6 ${y - 3.5} L2.6 ${y} L-2.6 ${y + 3.5}`} stroke={one} strokeWidth={1.4} fill="none" />;
    return (
      <G key={y}>
        <Path d={`M0 ${y - 3} L2.6 ${y} L0 ${y + 3} L-2.6 ${y} Z`} fill={one} />
        {cloth === 'samakaka' ? <Path d={`M0 ${y - 1.4} L1.2 ${y} L0 ${y + 1.4} L-1.2 ${y} Z`} fill={two} /> : null}
      </G>
    );
  });
}

function Ball({ cloth, size, id }: { cloth: BowlingCloth; size: number; id: string }) {
  const colors = ballColors(useTable(), cloth);
  return (
    <Svg width={size} height={size} viewBox="-20 -20 40 40">
      <Defs>
        <ClipPath id={id}>
          <Circle r={20} />
        </ClipPath>
      </Defs>
      <Circle r={20} fill={colors[0]} />
      <G clipPath={`url(#${id})`}>
        <G transform="rotate(24)">
          <Rect x={-4.4} y={-22} width={8.8} height={44} fill={colors[1]} />
          <Figures cloth={cloth} colors={colors} />
        </G>
      </G>
    </Svg>
  );
}

/** The ball in use, in the corner of the screen: it opens the others. */
export function BallButton() {
  const { cloth } = useBowlingPrefs();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        hitSlop={8}
        style={({ pressed }) => pressed && styles.pressed}
        accessibilityRole="button"
        accessibilityLabel={`${t('bowling.ball')}: ${t(`bowling.ball_${cloth}`)}`}
      >
        <Ball cloth={cloth} size={32} id="ball-now" />
      </Pressable>
      <PlaySheet visible={open} onClose={() => setOpen(false)} title={t('bowling.ball')}>
        <BallPicker onPick={() => setOpen(false)} />
      </PlaySheet>
    </>
  );
}

/** The theme's ball, or one that wears a cloth of the continent. */
function BallPicker({ onPick }: { onPick: () => void }) {
  const c = useTable();
  const { cloth } = useBowlingPrefs();
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('bowling.ball')}>
      {CLOTHS.map((name) => {
        const on = name === cloth;
        return (
          <Pressable
            key={name}
            onPress={() => {
              saveBowling({ cloth: name });
              onPick();
            }}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
          >
            <View style={[styles.ring, { borderColor: on ? c.on : 'transparent' }]}>
              <Ball cloth={name} size={52} id={`ball-${name}`} />
            </View>
            <Text style={[styles.name, { color: on ? c.text : c.soft }]} numberOfLines={1}>
              {t(`bowling.ball_${name}`)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  item: { alignItems: 'center', gap: Spacing.xs, minWidth: Sizes.hitTarget },
  ring: { padding: 3, borderWidth: 2, borderRadius: Radii.pill },
  pressed: { opacity: 0.7 },
  name: { ...Typography.caption },
});
