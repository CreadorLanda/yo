import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Gesture } from 'react-native-gesture-handler';
import Animated, { Easing, runOnJS, runOnUI, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import { Springs } from '@/constants/motion';
import { gonePieces, trackPieces, type Placed } from '@/data/play-model';

/**
 * How pieces move on a board of eight by eight: with the finger while it holds
 * them, and by themselves the rest of the time. Which moves there are comes
 * from outside, so a piece only stays where it is let go if it may be there.
 */

/** A square as it is on screen, counted from the top left, whoever is playing. */
export type Spot = number;
/** What can be picked up at a spot, and where it may be let go. */
export type Holds = Record<Spot, { key: string; to: Spot[] }>;

/** How far a finger goes before it is carrying and not tapping. */
const TAP = 4;
/** One step of a capture that takes several. */
export const HOP_MS = 170;
const HOP = { duration: HOP_MS, easing: Easing.inOut(Easing.quad) };

function spotAt(x: number, y: number, cell: number): Spot {
  'worklet';
  const [col, row] = [Math.floor(x / cell), Math.floor(y / cell)];
  return col < 0 || col > 7 || row < 0 || row > 7 ? -1 : row * 8 + col;
}

/** The hand over a board: what it holds and how far it has taken it. */
export type Hand = { key: SharedValue<string>; dx: SharedValue<number>; dy: SharedValue<number>; up: SharedValue<number>; over: SharedValue<number> };

export function useCarry({ cell, holds, onPick, onDrop }: {
  cell: number;
  holds: Holds;
  onPick: (from: Spot) => void;
  /** Let go over somewhere it may go. */
  onDrop: (from: Spot, to: Spot) => void;
}) {
  const key = useSharedValue('');
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const up = useSharedValue(0);
  /** The spot under the finger, when what it holds may go there. */
  const over = useSharedValue(-1);
  const from = useSharedValue(-1);
  const x0 = useSharedValue(0);
  const y0 = useSharedValue(0);

  const picked = (spot: Spot) => {
    Haptics.selectionAsync().catch(() => {});
    onPick(spot);
  };
  const dropped = (a: Spot, b: Spot) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onDrop(a, b);
  };

  const gesture = Gesture.Pan()
    .manualActivation(true)
    .maxPointers(1)
    .onTouchesDown((e, touch) => {
      // Another finger: what the first one holds is still what is held.
      if (e.allTouches.length > 1) return;
      const at = e.allTouches[0];
      const spot = spotAt(at.x, at.y, cell);
      x0.value = at.x;
      y0.value = at.y;
      from.value = spot;
      if (!holds[spot]) touch.fail();
    })
    .onTouchesMove((e, touch) => {
      const at = e.allTouches[0];
      if (Math.abs(at.x - x0.value) + Math.abs(at.y - y0.value) > TAP) touch.activate();
    })
    .onStart(() => {
      const held = holds[from.value];
      if (!held) return;
      key.value = held.key;
      dx.value = 0;
      dy.value = 0;
      up.value = withSpring(1, Springs.pop);
      runOnJS(picked)(from.value);
    })
    .onUpdate((e) => {
      const held = holds[from.value];
      if (!held || key.value !== held.key) return;
      dx.value = e.x - x0.value;
      dy.value = e.y - y0.value;
      const spot = spotAt(e.x, e.y, cell);
      over.value = held.to.includes(spot) ? spot : -1;
    })
    .onEnd((_, whole) => {
      const held = holds[from.value];
      const to = over.value;
      over.value = -1;
      up.value = withSpring(0, Springs.settle);
      // It may be of nobody any more: the game can end while it is in the air.
      const lands = !!held && whole && to >= 0;
      // To the middle of the square, or back home.
      dx.value = withSpring(lands ? ((to % 8) - (from.value % 8)) * cell : 0, Springs.settle);
      dy.value = withSpring(lands ? (Math.floor(to / 8) - Math.floor(from.value / 8)) * cell : 0, Springs.settle);
      if (lands) runOnJS(dropped)(from.value, to);
    });

  const [hand] = useState<Hand>(() => ({ key, dx, dy, up, over }));
  return { gesture, hand };
}

/** The square the piece would land on, under it while it is carried. */
export function Landing({ hand, cell, color }: { hand: Hand; cell: number; color: string }) {
  const { over } = hand;
  const style = useAnimatedStyle(() => ({
    opacity: over.value >= 0 ? 1 : 0,
    transform: [{ translateX: (Math.max(0, over.value) % 8) * cell }, { translateY: Math.floor(Math.max(0, over.value) / 8) * cell }],
  }));
  return <Animated.View pointerEvents="none" style={[styles.at, { width: cell, height: cell, borderWidth: Math.max(2, cell * 0.07), borderColor: color }, style]} />;
}

export function BoardPiece({ id, spot, cell, hand, path, turn = 0, delay = 0, over, leaves, comes, changed, fallen, children }: {
  id: string;
  spot: Spot;
  cell: number;
  hand: Hand;
  /** Where it goes through on its way, the last being where it is now. */
  path?: readonly Spot[];
  /** Goes up with each move sent, also with one that is not taken: it goes to its place again. */
  turn?: number;
  /** Before it sets off: the rook waits for the king. */
  delay?: number;
  /** Over the others: it is moving. */
  over?: boolean;
  /** It was taken: it goes this long after. */
  leaves?: number;
  /** It is being put on the board, this long after the first. */
  comes?: number;
  /** What it is, when that can change: it says so. */
  changed?: string;
  /** It lost: down it goes. */
  fallen?: boolean;
  children: ReactNode;
}) {
  const [toX, toY] = [(spot % 8) * cell, Math.floor(spot / 8) * cell];
  const x = useSharedValue(toX);
  const y = useSharedValue(toY);
  const seen = useSharedValue(comes === undefined ? 1 : 0);
  const pop = useSharedValue(1);
  const tip = useSharedValue(0);
  const { key, dx, dy, up } = hand;

  const was = useRef({ cell, toX, toY, turn });
  useEffect(() => {
    const before = was.current;
    was.current = { cell, toX, toY, turn };
    if (before.cell !== cell) {
      // The board was resized and everything on it with it.
      x.value = toX;
      y.value = toY;
      return;
    }
    if (before.toX === toX && before.toY === toY && before.turn === turn) return;
    const through = (path ?? []).map((p) => [(p % 8) * cell, Math.floor(p / 8) * cell]);
    runOnUI((gx: number, gy: number, xs: number[], ys: number[], wait: number) => {
      'worklet';
      const carried = key.value === id;
      if (carried) {
        // What the finger did is its own from here on.
        x.value += dx.value;
        y.value += dy.value;
        key.value = '';
        dx.value = 0;
        dy.value = 0;
      }
      if (!carried && xs.length > 1) {
        x.value = withSequence(...xs.map((v) => withTiming(v, HOP)));
        y.value = withSequence(...ys.map((v) => withTiming(v, HOP)));
      } else {
        x.value = wait ? withDelay(wait, withSpring(gx, Springs.settle)) : withSpring(gx, Springs.settle);
        y.value = wait ? withDelay(wait, withSpring(gy, Springs.settle)) : withSpring(gy, Springs.settle);
      }
    })(toX, toY, through.map((p) => p[0]), through.map((p) => p[1]), delay);
  }, [toX, toY, cell, turn, path, delay, id, x, y, key, dx, dy]);

  useEffect(() => {
    if (leaves !== undefined) seen.value = withDelay(leaves, withTiming(0, { duration: 150 }));
    else if (comes !== undefined) seen.value = withDelay(comes, withSpring(1, Springs.pop));
    // Once: it is one or the other for as long as it is drawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const kind = useRef(changed);
  useEffect(() => {
    if (kind.current === changed) return;
    kind.current = changed;
    pop.value = withDelay(120, withSequence(withTiming(1.35, { duration: 120 }), withSpring(1, Springs.pop)));
  }, [changed, pop]);

  useEffect(() => {
    tip.value = fallen ? withDelay(260, withTiming(1, { duration: 520, easing: Easing.bezier(0.5, 0, 0.75, 1.25) })) : 0;
  }, [fallen, tip]);

  const style = useAnimatedStyle(() => {
    const held = key.value === id;
    const lift = held ? up.value : 0;
    return {
      opacity: Math.min(1, seen.value) * (1 - 0.35 * tip.value),
      transform: [
        { translateX: x.value + (held ? dx.value : 0) },
        // Over the finger, which would hide it.
        { translateY: y.value + (held ? dy.value : 0) - lift * cell * 0.55 },
        { rotate: `${tip.value * 82}deg` },
        { scale: (0.6 + 0.4 * seen.value) * pop.value * (1 + 0.38 * lift) },
      ],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.at, { width: cell, height: cell, zIndex: over ? 20 : leaves === undefined ? 2 : 1 }, style]}>
      {children}
    </Animated.View>
  );
}

/** The pieces of a board by name, and the ones the last move took off it. */
export function usePieces(board: string, last: readonly number[]): { pieces: Placed[]; gone: Placed[] } {
  const [on, setOn] = useState(() => ({ board, pieces: trackPieces([], board, []), gone: [] as Placed[] }));
  if (on.board === board) return on;
  // Set while rendering, so no frame shows the new squares with old pieces.
  const pieces = trackPieces(on.pieces, board, last);
  const next = { board, pieces, gone: gonePieces(on.pieces, pieces) };
  setOn(next);
  return next;
}

const styles = StyleSheet.create({
  at: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
});
