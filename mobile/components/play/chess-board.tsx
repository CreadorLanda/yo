import { useEffect, useMemo, useState } from 'react';
import { PixelRatio, Pressable, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { ChessPiece } from '@/components/play/pieces';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { ChessView, PlayMove } from '@/data/api/play';
import { boardOrder, trackPieces, type Placed } from '@/data/play-model';
import { t } from '@/i18n';

const FILES = 'abcdefgh';
export const squareName = (sq: number) => `${FILES[sq % 8]}${8 - Math.floor(sq / 8)}`;
export const isDark = (sq: number) => (Math.floor(sq / 8) + (sq % 8)) % 2 === 1;

/**
 * The chess board: tap a piece, see where it may go, tap there. The moves
 * come with the view, so nothing here knows how a knight jumps.
 */
export function ChessBoard({
  view,
  size,
  onMove,
}: {
  view: ChessView;
  size: number;
  onMove: (move: PlayMove) => void;
}) {
  const c = useTable();
  const [from, setFrom] = useState<number | null>(null);
  const [promoting, setPromoting] = useState<{ from: number; to: number } | null>(null);
  // Whole device pixels: a fraction leaves hairlines between the squares.
  const cell = Math.floor((size / 8) * PixelRatio.get()) / PixelRatio.get();
  const order = useMemo(() => boardOrder(view.side), [view.side]);
  const pieces = usePieces(view);
  const targets = from === null ? [] : (view.legal[String(from)] ?? []);
  const kingInCheck = view.check ? view.board.indexOf(view.plies % 2 === 0 ? 'K' : 'k') : -1;

  // A new position is a new question: whatever was picked up is put down.
  useEffect(() => {
    setFrom(null);
    setPromoting(null);
  }, [view.plies]);

  const tap = (sq: number) => {
    if (from !== null && targets.includes(sq)) {
      const pawn = view.board[from].toLowerCase() === 'p';
      if (pawn && (sq < 8 || sq > 55)) setPromoting({ from, to: sq });
      else {
        setFrom(null);
        onMove({ type: 'move', from, to: sq });
      }
      return;
    }
    setFrom(view.legal[String(sq)] && sq !== from ? sq : null);
  };

  return (
    <View style={[styles.board, { width: cell * 8, height: cell * 8, backgroundColor: c.boardBase }]}>
      {order.map((sq, i) => {
        const dark = isDark(sq);
        const piece = view.board[sq];
        const target = targets.includes(sq);
        const coord = dark ? c.coordOnDark : c.coordOnLight;
        return (
          <Pressable
            key={sq}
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
            {sq === kingInCheck ? <View style={[StyleSheet.absoluteFill, { backgroundColor: PlayColors.check }]} /> : null}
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

      {/* Over the squares and not inside them: a piece keeps its identity
          when it moves, so it slides instead of vanishing and reappearing. */}
      {pieces.map(({ key, piece, sq }) => {
        const at = order.indexOf(sq);
        return (
          <Animated.View
            key={key}
            pointerEvents="none"
            layout={LinearTransition.duration(180)}
            style={[styles.piece, { left: (at % 8) * cell, top: Math.floor(at / 8) * cell, width: cell, height: cell }]}
          >
            <ChessPiece piece={piece} size={cell * 0.94} />
          </Animated.View>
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
  );
}

function usePieces(view: ChessView): Placed[] {
  const [placed, setPlaced] = useState<{ board: string; list: Placed[] }>(() => ({
    board: view.board,
    list: trackPieces([], view.board, []),
  }));
  if (placed.board !== view.board) {
    // Set while rendering, so no frame shows the new squares with old pieces.
    const next = { board: view.board, list: trackPieces(placed.list, view.board, view.last) };
    setPlaced(next);
    return next.list;
  }
  return placed.list;
}

const styles = StyleSheet.create({
  board: { borderRadius: Radii.sm, overflow: 'hidden' },
  // Placed, not wrapped: eight rounded widths can add up to more than the row.
  square: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  piece: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  rank: { ...Typography.micro, fontSize: 10, lineHeight: 12, fontWeight: '700', position: 'absolute', left: 3, top: 2 },
  file: { ...Typography.micro, fontSize: 10, lineHeight: 12, fontWeight: '700', position: 'absolute', right: 3, bottom: 1 },
  take: { ...StyleSheet.absoluteFillObject },
  promote: { ...StyleSheet.absoluteFillObject, backgroundColor: PlayColors.scrim, alignItems: 'center', justifyContent: 'center' },
  promoteBox: { backgroundColor: PlayColors.paper, borderRadius: Radii.lg, padding: Spacing.md, gap: Spacing.sm },
  promoteTitle: { ...Typography.label, color: PlayColors.ink, textAlign: 'center' },
  promoteRow: { flexDirection: 'row', gap: Spacing.xs },
  promoteBtn: { padding: Spacing.xs, borderRadius: Radii.md },
});
