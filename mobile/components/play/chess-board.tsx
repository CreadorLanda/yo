import { useEffect, useMemo, useRef, useState } from 'react';
import { PixelRatio, Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { BoardPiece, Landing, useCarry, usePieces, type Holds } from '@/components/play/board-piece';
import { ChessPiece } from '@/components/play/pieces';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { ChessView, PlayMove } from '@/data/api/play';
import { boardOrder } from '@/data/play-model';
import { t } from '@/i18n';

const FILES = 'abcdefgh';
export const squareName = (sq: number) => `${FILES[sq % 8]}${8 - Math.floor(sq / 8)}`;
export const isDark = (sq: number) => (Math.floor(sq / 8) + (sq % 8)) % 2 === 1;

/**
 * The chess board: carry a piece to where it goes, or tap it, see where it may
 * go and tap there. The moves come with the view, so nothing here knows how a
 * knight jumps.
 */
export function ChessBoard({
  view,
  size,
  fell, over,
  onMove,
}: {
  view: ChessView;
  size: number;
  /** The side whose king goes down: it lost. */
  fell?: number;
  over?: boolean;
  onMove: (move: PlayMove) => void;
}) {
  const c = useTable();
  const [from, setFrom] = useState<number | null>(null);
  const [promoting, setPromoting] = useState<{ from: number; to: number } | null>(null);
  // Whole device pixels: a fraction leaves hairlines between the squares.
  const cell = Math.floor((size / 8) * PixelRatio.get()) / PixelRatio.get();
  const order = useMemo(() => boardOrder(view.side), [view.side]);
  const { pieces, gone } = usePieces(view.board, view.last);
  /** Put on the board one after the other, when the game is seen to begin. */
  const [begins] = useState(view.plies === 0);
  /** The piece that was let go last, and how many were before it. */
  const [dropped, setDropped] = useState({ key: '', n: 0 });
  const targets = from === null ? [] : (view.legal[String(from)] ?? []);
  const kingInCheck = view.check ? view.board.indexOf(view.plies % 2 === 0 ? 'K' : 'k') : -1;
  // Black sees the board from the other side: the same turn both ways.
  const spotOf = (sq: number) => (view.side === 1 ? 63 - sq : sq);

  // A new position is a new question: whatever was picked up is put down.
  useEffect(() => {
    setFrom(null);
    setPromoting(null);
  }, [view.plies]);

  const go = (a: number, b: number) => {
    const pawn = view.board[a].toLowerCase() === 'p';
    if (pawn && (b < 8 || b > 55)) return setPromoting({ from: a, to: b });
    setFrom(null);
    onMove({ type: 'move', from: a, to: b });
  };

  /** What was picked up before the finger came down: a second tap puts it back. */
  const held = useRef<number | null>(null);
  const press = (sq: number) => {
    held.current = from;
    if (view.legal[String(sq)] && !targets.includes(sq)) setFrom(sq);
  };
  const tap = (sq: number) => {
    if (from !== null && targets.includes(sq)) return go(from, sq);
    setFrom(view.legal[String(sq)] && held.current !== sq ? sq : null);
  };

  const holds: Holds = {};
  if (!promoting) for (const p of pieces) if (view.legal[String(p.sq)]) holds[spotOf(p.sq)] = { key: p.key, to: view.legal[String(p.sq)].map(spotOf) };
  const { gesture, hand } = useCarry({
    cell,
    holds,
    onPick: (spot) => setFrom(spotOf(spot)),
    onDrop: (a, b) => {
      setDropped((d) => ({ key: holds[a]?.key ?? '', n: d.n + 1 }));
      go(spotOf(a), spotOf(b));
    },
  });

  return (
    <GestureDetector gesture={gesture}>
    {/* Not cut at the edge: what is carried is over the board, not in it. */}
    <View style={{ width: cell * 8, height: cell * 8 }} collapsable={false}>
      <View style={[StyleSheet.absoluteFill, styles.board, { backgroundColor: c.boardBase }]}>
      {order.map((sq, i) => {
        const dark = isDark(sq);
        const piece = view.board[sq];
        const target = targets.includes(sq);
        const coord = dark ? c.coordOnDark : c.coordOnLight;
        return (
          <Pressable
            key={sq}
            onPressIn={() => press(sq)}
            onPress={() => tap(sq)}
            style={[
              styles.square,
              { left: (i % 8) * cell, top: Math.floor(i / 8) * cell, width: cell, height: cell, backgroundColor: dark ? c.squareDark : c.squareLight },
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              piece === '.'
                ? squareName(sq)
                : `${squareName(sq)}, ${t(`play.piece_${piece.toLowerCase()}`)} ${t(piece === piece.toUpperCase() ? 'play.white' : 'play.black')}`
            }
            aria-selected={sq === from}
          >
            {view.last.includes(sq) || sq === from ? (
              <View style={[StyleSheet.absoluteFill, { backgroundColor: PlayColors.lastMove }]} />
            ) : null}
            {sq === kingInCheck ? <Check still={over} /> : null}
            {i % 8 === 0 ? (
              <Text style={[styles.rank, { color: coord }]}>{8 - Math.floor(sq / 8)}</Text>
            ) : null}
            {i >= 56 ? <Text style={[styles.file, { color: coord }]}>{FILES[sq % 8]}</Text> : null}
            {target ? (
              piece === '.' ? (
                <View style={{ width: cell * 0.3, height: cell * 0.3, borderRadius: cell, backgroundColor: c.hint }} />
              ) : (
                <View style={[styles.take, { borderColor: c.hint, borderRadius: cell, borderWidth: cell * 0.09, margin: cell * 0.03 }]} />
              )
            ) : null}
          </Pressable>
        );
      })}

      </View>
      <Landing hand={hand} cell={cell} color={PlayColors.gold} />

      {/* Over the squares and not inside them: a piece keeps its identity
          when it moves, so it slides instead of vanishing and reappearing. */}
      {gone.map(({ key, piece, sq }) => (
        <BoardPiece key={`${key}-${view.plies}`} id="" spot={spotOf(sq)} cell={cell} hand={hand} leaves={90}>
          <ChessPiece piece={piece} size={cell * 0.94} />
        </BoardPiece>
      ))}
      {pieces.map(({ key, piece, sq }) => {
        const rests = promoting?.from === sq ? promoting.to : sq;
        const moved = sq === view.last[1];
        return (
          <BoardPiece
            key={key}
            id={key}
            spot={spotOf(rests)}
            cell={cell}
            hand={hand}
            turn={dropped.key === key ? dropped.n : 0}
            delay={moved || view.last.length === 0 ? 0 : 70}
            over={sq === from || moved}
            comes={begins ? comesAfter(spotOf(sq)) : undefined}
            changed={piece}
            fallen={fell !== undefined && piece === (fell === 0 ? 'K' : 'k')}
          >
            <ChessPiece piece={piece} size={cell * 0.94} />
          </BoardPiece>
        );
      })}

      {promoting ? (
        <Pressable style={styles.promote} onPress={() => setPromoting(null)}>
          <View style={styles.promoteBox}>
            <Text style={styles.promoteTitle}>{t('play.promote')}</Text>
            <View style={styles.promoteRow}>
              {(['q', 'r', 'b', 'n'] as const).map((p) => (
                <Pressable
                  key={p}
                  onPress={() => {
                    setPromoting(null);
                    setFrom(null);
                    onMove({ type: 'move', from: promoting.from, to: promoting.to, promo: p });
                  }}
                  style={({ pressed }) => [styles.promoteBtn, pressed && { backgroundColor: 'rgba(20,18,31,0.12)' }]}
                  accessibilityRole="button"
                  accessibilityLabel={t(`play.piece_${p}`)}
                >
                  <ChessPiece piece={view.side === 0 ? p.toUpperCase() : p} size={Math.min(56, cell * 1.3)} />
                </Pressable>
              ))}
            </View>
          </View>
        </Pressable>
      ) : null}
    </View>
    </GestureDetector>
  );
}

/** From the middle out, the nearer side first. */
const comesAfter = (spot: number) => Math.abs((spot % 8) - 3.5) * 28 + (spot < 32 ? 90 : 0);

/** The king is in danger: its square breathes, until the game is over. */
function Check({ still }: { still?: boolean }) {
  const lit = useSharedValue(0.35);
  useEffect(() => {
    const full = withTiming(1, { duration: 620, easing: Easing.inOut(Easing.quad) });
    lit.value = still ? full : withRepeat(full, -1, true);
  }, [lit, still]);
  const style = useAnimatedStyle(() => ({ opacity: lit.value }));
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: PlayColors.check }, style]} />;
}

const styles = StyleSheet.create({
  board: { borderRadius: Radii.sm, overflow: 'hidden' },
  // Placed, not wrapped: eight rounded widths can add up to more than the row.
  square: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  rank: { ...Typography.micro, fontSize: 10, lineHeight: 12, fontWeight: '700', position: 'absolute', left: 3, top: 2 },
  file: { ...Typography.micro, fontSize: 10, lineHeight: 12, fontWeight: '700', position: 'absolute', right: 3, bottom: 1 },
  take: { ...StyleSheet.absoluteFillObject },
  promote: { ...StyleSheet.absoluteFillObject, zIndex: 40, borderRadius: Radii.sm, backgroundColor: PlayColors.scrim, alignItems: 'center', justifyContent: 'center' },
  promoteBox: { backgroundColor: PlayColors.paper, borderRadius: Radii.lg, padding: Spacing.md, gap: Spacing.sm },
  promoteTitle: { ...Typography.label, color: PlayColors.ink, textAlign: 'center' },
  promoteRow: { flexDirection: 'row', gap: Spacing.xs },
  promoteBtn: { padding: Spacing.xs, borderRadius: Radii.md },
});
