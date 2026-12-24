import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Mask, Rect } from 'react-native-svg';

import { SewnButton } from '@/components/play/pieces';
import { useTable } from '@/components/play/table-theme';
import { PlayColors } from '@/constants/theme';
import type { Connect4View, PlayMove } from '@/data/api/play';
import { t } from '@/i18n';

const COLS = 7;
const ROWS = 6;

/**
 * The rack of 4 in a row, a sheet with holes that the buttons fall behind. A
 * whole column is what is pressed: aim is for darts.
 */
export function Connect4Board({
  view,
  width,
  onMove,
}: {
  view: Connect4View;
  width: number;
  onMove: (move: PlayMove) => void;
}) {
  const c = useTable();
  const pad = width * 0.025;
  const cell = (width - pad * 2) / COLS;
  const height = cell * ROWS + pad * 2;
  const won = new Set(view.line ?? []);

  return (
    <View style={{ width, height }}>
      {/* Behind the holes it is darker than any button, mother-of-pearl too. */}
      <View style={[styles.at, { left: pad, top: pad, right: pad, bottom: pad, borderRadius: cell * 0.3, backgroundColor: c.rackHole }]} />
      {[...view.board].map((mark, i) =>
        mark === '.' ? null : (
          <Animated.View
            key={i}
            entering={i === view.last ? dropFrom((Math.floor(i / COLS) + 1.2) * cell) : undefined}
            style={[styles.at, { left: pad + (i % COLS) * cell + cell * 0.05, top: pad + Math.floor(i / COLS) * cell + cell * 0.05 }, won.size > 0 && !won.has(i) && styles.lost]}
          >
            <SewnButton side={mark === '0' ? 0 : 1} size={cell * 0.9} />
          </Animated.View>
        ),
      )}
      <Svg width={width} height={height} style={styles.at} pointerEvents="none">
        <Defs>
          <Mask id="holes">
            <Rect x={0} y={0} width={width} height={height} fill="#FFFFFF" />
            {[...view.board].map((_, i) => (
              <Circle key={i} cx={pad + ((i % COLS) + 0.5) * cell} cy={pad + (Math.floor(i / COLS) + 0.5) * cell} r={cell * 0.39} fill="#000000" />
            ))}
          </Mask>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} rx={cell * 0.34} fill={c.rack} mask="url(#holes)" />
        {[...view.board].map((_, i) => (
          <Circle
            key={i}
            cx={pad + ((i % COLS) + 0.5) * cell}
            cy={pad + (Math.floor(i / COLS) + 0.5) * cell}
            r={cell * 0.39}
            fill="none"
            stroke={won.has(i) ? PlayColors.gold : c.rackRim}
            strokeWidth={won.has(i) ? cell * 0.09 : cell * 0.03}
          />
        ))}
      </Svg>
      <View style={[styles.columns, { paddingHorizontal: pad }]}>
        {Array.from({ length: COLS }, (_, col) => {
          const open = view.legal.includes(col);
          return (
            <Pressable
              key={col}
              disabled={!open}
              onPress={() => onMove({ type: 'drop', col })}
              style={({ pressed }) => [styles.column, pressed && styles.pressed, { borderRadius: cell * 0.3 }]}
              accessibilityRole="button"
              accessibilityLabel={t('play.column', { n: col + 1 })}
              aria-disabled={!open}
            />
          );
        })}
      </View>
    </View>
  );
}

function dropFrom(distance: number) {
  const duration = 180 + distance * 0.7;
  return () => {
    'worklet';
    return {
      initialValues: { transform: [{ translateY: -distance }] },
      animations: { transform: [{ translateY: withTiming(0, { duration, easing: Easing.in(Easing.quad) }) }] },
    };
  };
}

const styles = StyleSheet.create({
  at: { position: 'absolute' },
  // The four that won are told by the others going back: one kind of button is nearly white, as a mark would be.
  lost: { opacity: 0.35 },
  columns: { ...StyleSheet.absoluteFillObject, flexDirection: 'row' },
  column: { flex: 1 },
  pressed: { backgroundColor: 'rgba(255,255,255,0.14)' },
});
