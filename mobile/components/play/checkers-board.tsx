import { useEffect, useMemo, useRef, useState } from 'react';
import { PixelRatio, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';

import { BoardPiece, HOP_MS, Landing, useCarry, usePieces, type Holds } from '@/components/play/board-piece';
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
 * only one line ends where the finger is. Carried, it goes the whole line to
 * where it is let go.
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

  /** What was picked up before the finger came down: a second tap puts it back. */
  const held = useRef<number | undefined>(undefined);
  const press = (sq: number) => {
    held.current = path[0];
    if (movable.has(sq) && !ends.has(sq) && !next.has(sq)) setPath([sq]);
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
    setPath(movable.has(sq) && sq !== held.current ? [sq] : []);
  };

  const { pieces, gone } = usePieces(view.board, view.last_path);
  /** Put on the board one after the other, when the game is seen to begin. */
  const [begins] = useState(view.plies === 0);
  /** The piece that was let go last, how many were before it, and the turn it was let go on. */
  const [dropped, setDropped] = useState({ key: '', n: 0, plies: -1 });
  const spotOf = (sq: number) => (view.side === 1 ? 63 - sq : sq);
  const holds: Holds = {};
  for (const p of pieces) {
    const from = view.legal.filter((m) => m.path[0] === p.sq);
    // Where two lines end on the same square they are told apart by walking them, one square at a time.
    const to = from.map((m) => m.path[m.path.length - 1]).filter((sq, i, all) => all.indexOf(sq) === i && all.lastIndexOf(sq) === i);
    if (to.length) holds[spotOf(p.sq)] = { key: p.key, to: to.map(spotOf) };
  }
  const { gesture, hand } = useCarry({
    cell,
    holds,
    onPick: (spot) => setPath([spotOf(spot)]),
    onDrop: (a, b) => {
      setDropped((d) => ({ key: holds[a]?.key ?? '', n: d.n + 1, plies: view.plies }));
      const line = view.legal.find((m) => m.path[0] === spotOf(a) && m.path[m.path.length - 1] === spotOf(b));
      if (line) play(line);
    },
  });
  /** By hand it is already there: nothing to walk, and what it took goes at once. */
  const byHand = dropped.plies >= 0 && dropped.plies === view.plies - 1;
  const steps = useMemo(() => view.last_path.map((sq) => (view.side === 1 ? 63 - sq : sq)), [view.last_path, view.side]);

  return (
    <GestureDetector gesture={gesture}>
    {/* Not cut at the edge: what is carried is over the board, not in it. */}
    <View style={{ width: cell * 8, height: cell * 8 }} collapsable={false}>
      <View style={[StyleSheet.absoluteFill, styles.board, { backgroundColor: c.boardBase }]}>
      {order.map((sq, at) => {
        const piece = view.board[sq];
        const dark = isDark(sq);
        const touched = view.last_path.includes(sq) || path.includes(sq);
        return (
          <Pressable
            key={sq}
            disabled={!dark}
            onPressIn={() => press(sq)}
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
      </View>
      <Landing hand={hand} cell={cell} color={PlayColors.gold} />

      {gone.map(({ key, piece, sq }) => (
        // Each as it is jumped over.
        <BoardPiece key={`${key}-${view.plies}`} id="" spot={spotOf(sq)} cell={cell} hand={hand} leaves={byHand ? 0 : 60 + Math.max(0, view.last_taken.indexOf(sq)) * HOP_MS}>
          <Cap side={piece.toLowerCase() === 'w' ? 0 : 1} size={cell * 0.92} king={piece === piece.toUpperCase()} />
        </BoardPiece>
      ))}
      {pieces.map(({ key, piece, sq }) => {
        const free = movable.has(sq) && !path.length;
        const moved = view.last_path[view.last_path.length - 1] === sq;
        return (
          <BoardPiece
            key={key}
            id={key}
            spot={spotOf(sq)}
            cell={cell}
            hand={hand}
            path={moved ? steps.slice(1) : undefined}
            turn={dropped.key === key ? dropped.n : 0}
            over={sq === path[0] || moved}
            comes={begins ? 40 + (spotOf(sq) < 32 ? spotOf(sq) : 63 - spotOf(sq)) * 14 : undefined}
            changed={piece}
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
          </BoardPiece>
        );
      })}
    </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  board: { borderRadius: Radii.sm, overflow: 'hidden' },
  // Placed, not wrapped: eight rounded widths can add up to more than the row.
  square: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  free: { position: 'absolute', borderWidth: 1, borderColor: PlayColors.violetInk },
  mark: { flex: 1 },
  inside: { flex: 1, borderWidth: 1, borderColor: PlayColors.violetInk },
});
