import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { TableButton, useNow } from '@/components/play/bits';
import { CheckersBoard } from '@/components/play/checkers-board';
import { ChessBoard } from '@/components/play/chess-board';
import { Connect4Board, rackHeight } from '@/components/play/connect4-board';
import { Cap, ChessPiece, SewnButton } from '@/components/play/pieces';
import { useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Springs } from '@/constants/motion';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { CheckersView, ChessView, Connect4View, GameId, PlayMatch, PlayMove, PlayPerson } from '@/data/api/play';
import { appAlert } from '@/data/dialog-store';
import { bankOf, chessTaken, clockText, firstName } from '@/data/play-model';
import type { TableColors } from '@/data/play-theme';
import { t } from '@/i18n';

type Duel = ChessView | CheckersView | Connect4View;

/** What a side plays with, on the corner of its face, and its clock. */
export function SideMark({ game, match, side, skew }: { game: GameId; match: PlayMatch; side: number; skew: number }) {
  const styles = useTableStyles(make);
  const timed = game !== 'connect4';
  const now = useNow(timed ? 500 : 60000);
  const ms = bankOf(match, side, now, skew);
  return (
    <View style={styles.mark}>
      {game === 'chess' ? (
        // On a square of the board: a black king on black is no king.
        <View style={styles.square}>
          <ChessPiece piece={side === 0 ? 'K' : 'k'} size={17} />
        </View>
      ) : game === 'checkers' ? (
        <Cap side={side === 0 ? 0 : 1} size={18} />
      ) : (
        <SewnButton side={side === 0 ? 0 : 1} size={16} />
      )}
      {timed ? <Text style={[styles.clock, ms < 30000 && { color: PlayColors.clockLow }]}>{clockText(ms)}</Text> : null}
    </View>
  );
}

/** A board for two, with what was captured and the ways to end it early. */
export function DuelTable({
  game,
  match,
  people,
  me,
  width,
  height,
  onMove,
}: {
  game: GameId;
  match: PlayMatch;
  people: PlayPerson[];
  me: string;
  width: number;
  height: number;
  onMove: (move: PlayMove) => Promise<boolean>;
}) {
  const styles = useTableStyles(make);
  const view = match.view as Duel;
  const [offered, setOffered] = useState(-1);
  const seated = view.side >= 0;
  const mine = match.turn === me && !match.over;
  const nameOf = (id?: string) => firstName(people.find((p) => p.user_id === id));
  const send = (move: PlayMove) => void onMove(move);
  const askedOfMe = seated && view.draw_by >= 0 && view.draw_by !== view.side;

  // The row under the board goes when the game does: the result takes over.
  const chrome = (game === 'chess' ? 52 : 0) + (match.over ? 8 : 48);
  const fits =
    game === 'connect4'
      ? Math.floor(Math.min(width - Spacing.md * 2, ((height - chrome - 8) * 7) / 6, 600))
      : Math.floor(Math.min(width - Spacing.md * 2, height - chrome, 640));
  // At the end the result takes some of the room. The board stays the one that
  // was played on and is made smaller: drawn again at another size, thirty-two
  // pieces stop everything just when someone won.
  const [played, setPlayed] = useState(match.over ? 0 : fits);
  if (!match.over && played !== fits) setPlayed(fits);
  // Whoever comes when it is over has not seen it bigger.
  const side = (match.over && played) || fits;
  const scale = side > 0 ? Math.min(1, fits / side) : 1;

  const status = mine
    ? 'check' in view && view.check
      ? `${t('play.in_check')}. ${t('play.your_turn')}`
      : game === 'checkers' && (view as CheckersView).legal.some((m) => m.taken?.length)
        ? t('play.must_take')
        : t('play.your_turn')
    : t('play.turn_of', { name: nameOf(match.turn) });

  return (
    <View style={styles.wrap}>
      {game === 'chess' ? <Taken view={view as ChessView} top /> : null}
      <Shrinks w={side} h={game === 'connect4' ? rackHeight(side) : side} scale={scale}>
      {game === 'chess' ? (
        <ChessBoard view={view as ChessView} size={side} over={match.over} fell={match.over && match.winner ? 1 - view.players.indexOf(match.winner) : undefined} onMove={send} />
      ) : game === 'checkers' ? (
        <CheckersBoard view={view as CheckersView} size={side} onMove={send} />
      ) : (
        <Connect4Board view={view as Connect4View} width={side} onMove={send} />
      )}
      </Shrinks>
      {game === 'chess' ? <Taken view={view as ChessView} /> : null}

      {match.over ? null : (
      <View style={[styles.actions, { width: Math.min(width, 640) }]}>
        {askedOfMe ? (
          <>
            <Text style={[styles.status, styles.asked]} numberOfLines={2}>
              {t('play.draw_asked', { name: nameOf(view.players[view.draw_by]) })}
            </Text>
            <TableButton small label={t('play.decline')} onPress={() => send({ type: 'draw_decline' })} />
            <TableButton small tone="main" label={t('play.accept')} onPress={() => send({ type: 'draw_accept' })} />
          </>
        ) : (
          <>
            <Text style={[styles.status, mine && styles.mine]} numberOfLines={2} accessibilityLiveRegion="polite">
              {status}
            </Text>
            {seated && game !== 'connect4' ? (
              <TableButton
                small
                label={t(offered === view.plies || view.draw_by === view.side ? 'play.draw_offered' : 'play.offer_draw')}
                disabled={offered === view.plies || view.draw_by === view.side}
                onPress={() => {
                  setOffered(view.plies);
                  void onMove({ type: 'draw_offer' }).then((ok) => {
                    if (!ok) setOffered(-1);
                  });
                }}
              />
            ) : null}
            {seated ? (
              <TableButton
                small
                label={t('play.resign')}
                onPress={() =>
                  appAlert(t('play.resign_title'), undefined, [
                    { text: t('play.stay'), style: 'cancel' },
                    { text: t('play.resign'), style: 'destructive', onPress: () => send({ type: 'resign' }) },
                  ])
                }
              />
            ) : null}
          </>
        )}
      </View>
      )}
    </View>
  );
}

/** Takes the room of its smaller size at once, and goes down to it from the middle. */
function Shrinks({ w, h, scale, children }: { w: number; h: number; scale: number; children: ReactNode }) {
  const now = useSharedValue(scale);
  useEffect(() => {
    now.value = withSpring(scale, Springs.settle);
  }, [scale, now]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: now.value }] }));
  return (
    <View style={{ width: w * scale, height: h * scale, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={style}>{children}</Animated.View>
    </View>
  );
}

/** How tall a game for two wants to be at this width, all of it on screen. */
export const duelHeight = (game: GameId, width: number) => {
  const board = Math.min(width - Spacing.md * 2, 640);
  return (game === 'connect4' ? (board * 6) / 7 + 12 : board + (game === 'chess' ? 52 : 0)) + 52;
};

/** The pieces one side has taken, on that side of the board. */
export function Taken({ view, top }: { view: ChessView; top?: boolean }) {
  const styles = useTableStyles(make);
  const { byWhite, byBlack, lead } = chessTaken(view.taken);
  // The bottom of the board is this person's side, or white's for a guest.
  const white = (view.side === 1) === !!top;
  const list = white ? byWhite : byBlack;
  const ahead = white ? lead : -lead;
  return (
    <View style={styles.taken}>
      {list.length ? (
        <View style={styles.takenRow}>
          {list.map((p, i) => (
            <View key={i} style={{ marginLeft: i && list[i - 1] === p ? -9 : 0 }}>
              <ChessPiece piece={p} size={18} />
            </View>
          ))}
        </View>
      ) : null}
      {ahead > 0 ? <Text style={styles.lead}>+{ahead}</Text> : null}
    </View>
  );
}

/** A square for a piece to stand on by itself: a black king on black is no king. */
const SQUARE = 'rgba(214,220,236,0.72)';

const make = (c: TableColors) => StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  mark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingLeft: 5,
    paddingRight: 7,
    height: 24,
    borderRadius: Radii.pill,
    backgroundColor: PlayColors.scrim,
  },
  clock: { ...Typography.label, color: PlayColors.onScrim, fontVariant: ['tabular-nums'] },
  actions: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  status: { ...Typography.callout, color: c.soft, flex: 1 },
  mine: { ...Typography.bodyStrong, color: c.text },
  asked: { ...Typography.label, color: c.text },
  square: { width: 18, height: 18, borderRadius: 9, backgroundColor: SQUARE, alignItems: 'center', justifyContent: 'center' },
  takenRow: { flexDirection: 'row', height: 21, alignItems: 'center', paddingHorizontal: 4, borderRadius: Radii.sm, backgroundColor: SQUARE },
  taken: { height: 26, width: '100%', maxWidth: 640, flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.lg },
  lead: { ...Typography.micro, color: c.soft, marginLeft: Spacing.xs },
});
