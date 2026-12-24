import { useEffect, useMemo, useState } from 'react';
import { PixelRatio, Pressable, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition, withTiming } from 'react-native-reanimated';

import { isDark, squareName } from '@/components/play/chess-board';
import { Cap } from '@/components/play/pieces';
import { useTable } from '@/components/play/table-theme';
import { PlayColors, Radii } from '@/constants/theme';
import type { CheckersMove, CheckersView, PlayMove } from '@/data/api/play';
import { boardOrder } from '@/data/play-model';
import { t } from '@/i18n';

/**
 * The draughts board. Capturing is compulsory, so the pieces that can move
 * are marked: without it, a tap that does nothing looks like a broken app.
 *
 * A capture of several pieces is played square by square, or in one tap when
 * only one line ends where the finger is.
 */
export function CheckersBoard({
  view,
  size,
  onMove,
}: {
  view: CheckersView;
  size: number;
  onMove: (move: PlayMove) => void;
}) {
  /** The squares gone through so far, the piece's own first. */
  const c = useTable();
  const [path, setPath] = useState<number[]>([]);
  // Whole device pixels: a fraction leaves hairlines between the squares.
  const cell = Math.floor((size / 8) * PixelRatio.get()) / PixelRatio.get();
  const order = useMemo(() => boardOrder(view.side), [view.side]);
  useEffect(() => setPath([]), [view.plies]);

  const lines = view.legal.filter((m) => path.every((sq, i) => m.path[i] === sq));
  const movable = new Set(view.legal.map((m) => m.path[0]));
  const next = new Set(path.length ? lines.map((m) => m.path[path.length]) : []);
  const ends = new Set(path.length ? lines.map((m) => m.path[m.path.length - 1]) : []);
  const mustTake = view.legal.some((m) => m.taken?.length);

  const play = (m: CheckersMove) => {
    setPath([]);
    onMove({ type: 'move', path: m.path });
  };

  const tap = (sq: number) => {
    if (path.length) {
      const toEnd = lines.filter((m) => m.path[m.path.length - 1] === sq);
      if (toEnd.length === 1) return play(toEnd[0]);
      if (next.has(sq)) {
        const walked = [...path, sq];
        const left = lines.filter((m) => m.path[path.length] === sq);
        if (left.length === 1) return play(left[0]);
        return setPath(walked);
      }
    }
    setPath(movable.has(sq) && sq !== path[0] ? [sq] : []);
  };

  return (
    <View style={[styles.board, { width: cell * 8, height: cell * 8, backgroundColor: c.boardBase }]}>
      {order.map((sq, at) => {
        const piece = view.board[sq];
        const dark = isDark(sq);
        const touched = view.last_path.includes(sq) || path.includes(sq);
        return (
          <Pressable
            key={sq}
            disabled={!dark}
            onPress={() => tap(sq)}
            style={[
              styles.square,
              { left: (at % 8) * cell, top: Math.floor(at / 8) * cell, width: cell, height: cell, backgroundColor: dark ? c.squareDark : c.squareLight },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`${squareName(sq)}, ${
              piece === '.'
                ? t('play.square_empty')
                : t(piece.toLowerCase() === 'w' ? 'play.piece_metal' : 'play.piece_cork')
            }`}
            aria-selected={path[0] === sq}
          >
            {touched ? <View style={[StyleSheet.absoluteFill, { backgroundColor: PlayColors.lastMove }]} /> : null}
            {next.has(sq) || ends.has(sq) ? (
              <View style={{ width: cell * 0.3, height: cell * 0.3, borderRadius: cell, backgroundColor: c.hint }} />
            ) : null}
          </Pressable>
        );
      })}
      {order.map((sq, at) => {
        const piece = view.board[sq];
        if (piece === '.') return null;
        const free = movable.has(sq) && !path.length;
        // The piece that just moved slides in from where it came.
        const moved = view.last_path[view.last_path.length - 1] === sq;
        return (
          <Animated.View
            key={moved ? `moved-${view.plies}` : `sq${sq}`}
            pointerEvents="none"
            layout={LinearTransition.duration(180)}
            entering={moved ? slideFrom(order, view.last_path, cell, at) : undefined}
            style={[styles.piece, { left: (at % 8) * cell, top: Math.floor(at / 8) * cell, width: cell, height: cell }]}
          >
            <Cap side={piece.toLowerCase() === 'w' ? 0 : 1} size={cell * 0.92} king={piece === piece.toUpperCase()} />
            {free ? (
              // Over the teeth of the cap, which nearly fill the square, and dark on both sides: it is told on metal and on cork.
              <View style={[styles.free, { borderRadius: cell, width: cell * 0.98, height: cell * 0.98 }]}>
                <View style={[styles.mark, { borderRadius: cell, borderWidth: Math.max(2, cell * (mustTake ? 0.06 : 0.045)), borderColor: mustTake ? PlayColors.gold : PlayColors.paper }]}>
                  <View style={[styles.inside, { borderRadius: cell }]} />
                </View>
              </View>
            ) : null}
          </Animated.View>
        );
      })}
    </View>
  );
}

/** Enter from the square the move started on. */
function slideFrom(order: number[], path: readonly number[], cell: number, at: number) {
  const from = order.indexOf(path[0]);
  const dx = ((from % 8) - (at % 8)) * cell;
  const dy = (Math.floor(from / 8) - Math.floor(at / 8)) * cell;
  return () => {
    'worklet';
    return {
      initialValues: { transform: [{ translateX: dx }, { translateY: dy }] },
      animations: {
        transform: [{ translateX: withTiming(0, { duration: 220 }) }, { translateY: withTiming(0, { duration: 220 }) }],
      },
    };
  };
}

const styles = StyleSheet.create({
  board: { borderRadius: Radii.sm, overflow: 'hidden' },
  // Placed, not wrapped: eight rounded widths can add up to more than the row.
  square: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  piece: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  free: { position: 'absolute', borderWidth: 1, borderColor: PlayColors.violetInk },
  mark: { flex: 1 },
  inside: { flex: 1, borderWidth: 1, borderColor: PlayColors.violetInk },
});
