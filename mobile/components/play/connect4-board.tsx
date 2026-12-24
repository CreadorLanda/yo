import * as Haptics from 'expo-haptics';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Mask, Rect } from 'react-native-svg';

import { SewnButton } from '@/components/play/pieces';
import { useTable } from '@/components/play/table-theme';
import { Springs } from '@/constants/motion';
import { PlayColors } from '@/constants/theme';
import type { Connect4View, PlayMove } from '@/data/api/play';
import { t } from '@/i18n';

const COLS = 7;
const ROWS = 6;

/** The wood round the holes, as a part of the width. */
const PAD = 0.025;
/** How tall the rack is at this width. */
export const rackHeight = (width: number) => ((width * (1 - PAD * 2)) / COLS) * ROWS + width * PAD * 2;

/**
 * The rack of 4 in a row, a sheet with holes that the buttons fall behind. A
 * whole column is what is pressed: aim is for darts. The finger can go along
 * the rack, with the hole it would fill lit, and lets go over the one it wants.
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
  const pad = width * PAD;
  const cell = (width - pad * 2) / COLS;
  const height = rackHeight(width);
  const won = new Set(view.line ?? []);
  /** The column under the finger. */
  const [aim, setAim] = useState(-1);
  const landing = (col: number) => {
    for (let i = col + COLS * (ROWS - 1); i >= 0; i -= COLS) if (view.board[i] === '.') return i;
    return -1;
  };
  const ghost = aim >= 0 && view.legal.includes(aim) ? landing(aim) : -1;

  const over = useSharedValue(-1);
  const x0 = useSharedValue(0);
  const legal = view.legal;
  const look = (col: number) => {
    if (col >= 0) Haptics.selectionAsync().catch(() => {});
    setAim(col);
  };
  const drop = (col: number) => {
    setAim(-1);
    if (col >= 0) onMove({ type: 'drop', col });
  };
  const slide = Gesture.Pan()
    .manualActivation(true)
    .maxPointers(1)
    .onTouchesDown((e, touch) => {
      x0.value = e.allTouches[0].x;
      if (!legal.length) touch.fail();
    })
    .onTouchesMove((e, touch) => {
      if (Math.abs(e.allTouches[0].x - x0.value) > 5) touch.activate();
    })
    .onUpdate((e) => {
      const col = Math.floor((e.x - pad) / cell);
      const next = e.y > -cell && e.y < height + cell && legal.includes(col) ? col : -1;
      if (next === over.value) return;
      over.value = next;
      runOnJS(look)(next);
    })
    .onEnd((_, whole) => {
      runOnJS(drop)(whole ? over.value : -1);
      over.value = -1;
    });

  return (
    <GestureDetector gesture={slide}>
    <View style={{ width, height }} collapsable={false}>
      {/* Behind the holes it is darker than any button, mother-of-pearl too. */}
      <View style={[styles.at, { left: pad, top: pad, right: pad, bottom: pad, borderRadius: cell * 0.3, backgroundColor: c.rackHole }]} />
      {[...view.board].map((mark, i) =>
        mark === '.' ? null : (
          <Falling
            // The same hole in the next game is another button.
            key={`${i}${mark}`}
            from={i === view.last ? (Math.floor(i / COLS) + 1.2) * cell : 0}
            wins={won.has(i) ? [...won].indexOf(i) : -1}
            cell={cell}
            style={[styles.at, { left: pad + (i % COLS) * cell + cell * 0.05, top: pad + Math.floor(i / COLS) * cell + cell * 0.05 }, won.size > 0 && !won.has(i) && styles.lost]}
          >
            <SewnButton side={mark === '0' ? 0 : 1} size={cell * 0.9} />
          </Falling>
        ),
      )}
      {ghost >= 0 ? (
        <View pointerEvents="none" style={[styles.at, styles.ghost, { left: pad + (ghost % COLS) * cell + cell * 0.05, top: pad + Math.floor(ghost / COLS) * cell + cell * 0.05 }]}>
          <SewnButton side={view.side === 1 ? 1 : 0} size={cell * 0.9} />
        </View>
      ) : null}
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
              onPressIn={() => setAim(col)}
              onPressOut={() => setAim(-1)}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                onMove({ type: 'drop', col });
              }}
              style={[styles.column, aim === col && open && styles.pressed, { borderRadius: cell * 0.3 }]}
              accessibilityRole="button"
              accessibilityLabel={t('play.column', { n: col + 1 })}
              aria-disabled={!open}
            />
          );
        })}
      </View>
    </View>
    </GestureDetector>
  );
}

/** A button in its hole. The last one falls there, and gives a little when it lands. */
function Falling({ from, wins, cell, style, children }: { from: number; wins: number; cell: number; style: object; children: ReactNode }) {
  const y = useSharedValue(-from);
  const pop = useSharedValue(1);
  useEffect(() => {
    if (!from) return;
    // As a thing falls: the time goes with the root of the height.
    const fall = 62 * Math.sqrt(from / cell) * 1.9;
    y.value = withSequence(
      withTiming(0, { duration: fall, easing: Easing.in(Easing.quad) }),
      withTiming(-Math.min(cell * 0.22, from * 0.07), { duration: 80, easing: Easing.out(Easing.quad) }),
      withTiming(0, { duration: 80, easing: Easing.in(Easing.quad) }),
    );
    // Once, when it goes in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (wins < 0) return;
    // One after the other, once the last has landed.
    pop.value = withDelay(420 + wins * 90, withSequence(withTiming(1.16, { duration: 120 }), withSpring(1, Springs.pop)));
  }, [wins, pop]);
  const falling = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { scale: pop.value }] }));
  return <Animated.View style={[style, falling]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  at: { position: 'absolute' },
  // The four that won are told by the others going back: one kind of button is nearly white, as a mark would be.
  lost: { opacity: 0.35 },
  ghost: { opacity: 0.32 },
  columns: { ...StyleSheet.absoluteFillObject, flexDirection: 'row' },
  column: { flex: 1 },
  pressed: { backgroundColor: 'rgba(255,255,255,0.14)' },
});
