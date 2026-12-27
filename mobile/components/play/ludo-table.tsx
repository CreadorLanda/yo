import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { Drawing } from '@/components/play/drawing';
import { litCorner, ludoBoard, ludoPiece, LUDO_STANDS } from '@/components/play/drawings/ludo';
import { Die } from '@/components/play/ludo-die';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { namesAt, useOneMove } from '@/components/play/table-moves';
import { Text } from '@/components/ui/text';
import { Times } from '@/constants/motion';
import { PlayColors, Spacing, Typography } from '@/constants/theme';
import type { LudoView, PlayMove, PlayPerson } from '@/data/api/play';
import { cornerOf, goesTo, HOME, LUDO_END, LUDO_FALLS, LUDO_FORCES, LUDO_HOME, LUDO_STEP, ludoLasts, ludoLayout, ludoSpots, nearestPiece, sideOf, walkOf, type LudoSpot, type Point } from '@/data/play-ludo';
import type { TableColors } from '@/data/play-theme';
import { withAlpha } from '@/data/theme-model';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

/** How wide a piece is drawn, to one square. It stands on its square, and its head is over the one behind. */
const PIECE = 1.34;
/** The light under a piece that may go, to one square. */
const HALO = 1.42;
/** The frame round the board, in points. */
const FRAME = 5;
/** A piece going home, in milliseconds. */
const SLIDES = 420;

/** What lies under the board, for what floats over a table. */
export const ludoFoot = (width: number, height: number) => ludoLayout(width, height).foot;

/**
 * Ludo: the board from my corner, everyone in theirs with their pieces, and
 * one die under it, which falls before anything it does is shown. The server
 * throws it and sends the pieces that may go.
 */
export function LudoTable({ view, me, people, turn, over, width, height, face, onMove }: {
  view: LudoView;
  me: string;
  people: readonly PlayPerson[];
  turn?: string;
  over: boolean;
  width: number;
  height: number;
  /** Someone's face, at a size, with their clock when they are up and the place they finished in. */
  face: (person: PlayPerson, w: number, h: number, up: boolean, place: number) => ReactNode;
  /** Resolves false when the server refused it. */
  onMove: (move: PlayMove) => Promise<boolean>;
}) {
  const styles = useTableStyles(make);
  const c = useTable();
  const still = useReduceMotion();
  const { personOf, nameOf } = namesAt(people);
  const { waiting, send } = useOneMove(view.ply, onMove);
  // Whoever only watches sits where the first of them does.
  const mine = (view.seats.find((s) => s.user_id === me) ?? view.seats[0]).color;
  const { size, status } = ludoLayout(width, height, over);
  const cell = size / 15;

  // ── what just happened, in its order: the die, the piece, whoever it sent home ──
  const e = view.event;
  const [opened] = useState(e.seq);
  const fresh = e.seq !== opened && !still;
  const falls = fresh && e.kind === 'roll' ? LUDO_FALLS : 0;
  const landed = useLanded(e.seq, falls);
  const by = view.seats.find((s) => s.user_id === e.by);
  const walk = fresh && by && e.piece !== undefined ? walkOf(sideOf(by.color, mine), e.from, e.to) : [];
  const arrives = fresh ? ludoLasts(e) : 0;
  const settled = useLanded(e.seq, arrives);

  const up = landed ? turn : e.by;
  const my = up === me && !over;
  const choosing = my && landed && !waiting && view.movable.length > 0;
  const spots = ludoSpots(view.seats, mine);
  const seat = view.seats.findIndex((s) => s.user_id === me);
  const live = choosing ? spots.filter((s) => s.seat === seat && view.movable.includes(s.piece)) : [];
  // Where each would go, and what a finger may touch for it: any of mine that share its square, and the square it goes to.
  const goals = live.flatMap((s) => walkOf(sideOf(s.color, mine), s.at, goesTo(s.at, view.die ?? 0)).slice(-1).map((to) => ({ ...to, piece: s.piece })));
  const aims = [...live.flatMap((s) => spots.filter((o) => o.seat === s.seat && o.at === s.at).map(({ x, y }) => ({ x, y, piece: s.piece }))), ...goals];
  const go = (piece: number) => void send({ type: 'move', piece });

  const side = view.seats.find((s) => s.user_id === up);
  const sides = [0, 1, 2, 3].map((i) => {
    const there = view.seats.find((s) => sideOf(s.color, mine) === i);
    return there ? LUDO_FORCES[there.color] : null;
  });
  const board = ludoBoard({
    sides, pieces: view.seats[0].pieces.length,
    look: { empty: c.tile, mark: withAlpha(PlayColors.ink, 0.42), dark: c.dark },
  });

  const title = my ? t('play.your_turn') : up ? t('play.turn_of', { name: nameOf(up) }) : '';
  const line = choosing ? t('play.ludo_choose') : landed ? said(view, me, nameOf) || (my && view.can_roll && !waiting ? t('play.ludo_throw_hint') : '') : '';
  // The number too, for whoever does not see the die, unless the words have it.
  const fell = view.phase === 'move' || (e.kind === 'roll' && (e.piece !== undefined || e.again)) ? (view.die ?? e.die) : undefined;
  const heard = [landed && fell ? t('play.ludo_fell', { n: fell }) : '', title, line].filter(Boolean).join('. ');
  const die = Math.min(status - 8, 84);

  return (
    <View style={[styles.table, { width, height }]}>
      <View style={{ width: size, height: size }}>
        <View pointerEvents="none" style={[styles.frame, { borderRadius: cell * 0.5 }]} />
        <View style={[styles.board, { borderRadius: cell * 0.34 }]}>
          <Drawing svg={board} w={size} h={size} />
        </View>
        {sides.map((force, i) =>
          force ? <Lit key={force} testID={`ludo-lit-${i}`} on={!over && !!side && sideOf(side.color, mine) === i} at={litCorner(i, size)} /> : null,
        )}
        {/* A square is small for a finger: anywhere near a piece that may go is that piece. Read out, each is a button of its own. */}
        <Pressable
          testID="ludo-board"
          accessible={false}
          disabled={!choosing}
          onPress={(ev) => {
            const hit = nearestPiece(aims, { x: ev.nativeEvent.locationX, y: ev.nativeEvent.locationY }, cell);
            if (hit) go(hit.piece);
          }}
          style={StyleSheet.absoluteFill}
        />
        {view.seats.map((s) => {
          const at = cornerOf(sideOf(s.color, mine));
          const count = (is: (n: number) => boolean) => s.pieces.filter(is).length;
          return (
            <View key={s.user_id} pointerEvents="box-none" style={[styles.at, { left: at.x * cell, top: at.y * cell, width: HOME.size * cell, height: HOME.size * cell }]}>
              <View style={[styles.at, { left: HOME.face.x * cell, top: HOME.face.y * cell }, s.gone && styles.gone]}>
                {face(personOf(s.user_id), HOME.face.w * cell, HOME.face.h * cell, s.user_id === up, settled ? s.place : 0)}
              </View>
              {s.gone ? null : (
                <View
                  pointerEvents="none"
                  accessible
                  accessibilityLabel={t('play.ludo_home', { name: nameOf(s.user_id), home: count((n) => n === LUDO_HOME), out: count((n) => n !== LUDO_HOME && n !== LUDO_END), end: count((n) => n === LUDO_END) })}
                  style={[styles.at, { left: 0, right: 0, bottom: 0, top: (HOME.face.y + HOME.face.h) * cell }]}
                />
              )}
            </View>
          );
        })}
        {goals.map((to) =>
          // With someone there already, a broken ring round them: under them it would not be seen.
          spots.some((s) => s.at !== LUDO_END && Math.hypot(s.x - to.x, s.y - to.y) < 0.5) ? (
            <View key={to.piece} testID="ludo-taken" pointerEvents="none" style={[styles.taken, { left: (to.x - 0.62) * cell, top: (to.y - 0.62) * cell, width: cell * 1.24, height: cell * 1.24, borderRadius: cell }]} />
          ) : (
            <View key={to.piece} pointerEvents="none" style={[styles.goal, { left: (to.x - PIECE / 2) * cell, top: (to.y - PIECE * LUDO_STANDS) * cell }]}>
              <Drawing svg={ludoPiece(LUDO_FORCES[view.seats[seat].color])} w={cell * PIECE} h={cell * PIECE} />
            </View>
          ),
        )}
        {spots.map((s) => {
          const moved = by && view.seats[s.seat] === by && s.piece === e.piece;
          return (
            <Piece
              key={`${s.seat} ${s.piece}`}
              spot={s}
              cell={cell}
              walk={moved ? walk : []}
              delay={!fresh ? 0 : moved ? falls : arrives}
              still={still}
              live={live.includes(s)}
              label={s.at === LUDO_HOME ? t('play.ludo_piece_home', { n: s.piece + 1 }) : t('play.ludo_piece_a11y', { n: s.piece + 1, count: LUDO_END - s.at })}
              onPress={() => go(s.piece)}
            />
          );
        })}
      </View>

      {over ? null : (
        <View style={[styles.status, { height: status, width: Math.min(width, size + Spacing.lg) }]}>
          <View style={styles.words} accessible accessibilityLabel={heard} accessibilityLiveRegion="polite">
            <Text style={[styles.title, my && styles.titleMine]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{title}</Text>
            {line ? (
              <Animated.View key={line} entering={FadeInDown.duration(180)}>
                <Text style={styles.line} numberOfLines={2}>{line}</Text>
              </Animated.View>
            ) : null}
          </View>
          <Die
            value={view.die ?? e.die}
            thrown={e.kind === 'roll' ? e.seq : 0}
            rolling={!!waiting && view.can_roll}
            // My next throw waits for my piece: it may be the same one that goes again.
            can={view.can_roll && (e.by === me ? settled : landed) && !waiting}
            mine={e.by === me}
            size={die}
            color={side ? PlayColors.force[LUDO_FORCES[side.color]].face : c.line}
            still={still}
            label={t('play.ludo_throw')}
            onPress={() => void send({ type: 'roll' })}
          />
        </View>
      )}
    </View>
  );
}

/** The light that goes from corner to corner with the turn. */
function Lit({ on, at, testID }: { on: boolean; at: ViewStyle; testID: string }) {
  const light = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    light.set(withTiming(on ? 1 : 0, { duration: Times.leave }));
  }, [on, light]);
  const lit = useAnimatedStyle(() => ({ opacity: light.get() }));
  return <Animated.View testID={testID} style={[styles.lit, at, lit]} />;
}
const styles = StyleSheet.create({ lit: { position: 'absolute' } });

/** False until this long after an event: while its die is in the air, or its piece on the way. */
function useLanded(seq: number, after: number): boolean {
  const [landed, setLanded] = useState(seq);
  useEffect(() => {
    const id = setTimeout(() => setLanded(seq), after);
    return () => clearTimeout(id);
  }, [seq, after]);
  return !after || landed === seq;
}

/** One piece: it walks over each square on its way, and slides home when it is sent there. */
function Piece({ spot, cell, walk, delay, still, live, label, onPress }: {
  spot: LudoSpot;
  cell: number;
  walk: readonly Point[];
  /** Until what comes before it is over. */
  delay: number;
  still: boolean;
  /** It may be moved now. */
  live: boolean;
  label: string;
  onPress: () => void;
}) {
  const styles = useTableStyles(make);
  const [x, y, scale] = [useSharedValue(spot.x * cell), useSharedValue(spot.y * cell), useSharedValue(spot.scale)];
  const hop = useSharedValue(0);
  const lift = useSharedValue(0);
  const size = cell * PIECE;
  const drawn = useRef(cell);
  useEffect(() => {
    const to = { x: spot.x * cell, y: spot.y * cell };
    // A screen that turns moves everything, and nobody walks.
    const resized = drawn.current !== cell;
    drawn.current = cell;
    if (still || resized) {
      hop.set(0);
      x.set(to.x);
      y.set(to.y);
      scale.set(spot.scale);
      return;
    }
    const along = (k: 'x' | 'y') =>
      walk.length
        ? withDelay(delay, withSequence(...walk.map((p, i) => withTiming(i === walk.length - 1 ? to[k] : p[k] * cell, { duration: LUDO_STEP, easing: Easing.inOut(Easing.quad) }))))
        : withDelay(delay, withTiming(to[k], { duration: SLIDES, easing: Easing.inOut(Easing.cubic) }));
    x.set(along('x'));
    y.set(along('y'));
    scale.set(withDelay(delay + walk.length * LUDO_STEP, withTiming(spot.scale, { duration: 160 })));
    if (walk.length) {
      const half = { duration: LUDO_STEP / 2, easing: Easing.inOut(Easing.quad) };
      hop.set(withDelay(delay, withRepeat(withSequence(withTiming(1, half), withTiming(0, half)), walk.length)));
    }
    // Where it lies now decides; the way there is that of the event that put it there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spot.x, spot.y, spot.scale, cell]);
  useEffect(() => {
    lift.set(live && !still ? withRepeat(withTiming(1, { duration: 460, easing: Easing.inOut(Easing.quad) }), -1, true) : withTiming(0, { duration: 120 }));
  }, [live, still, lift]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - size / 2 },
      { translateY: y.value - size * LUDO_STANDS + size * (LUDO_STANDS - 0.5) * (1 - scale.value) - hop.value * cell * 0.3 - lift.value * cell * 0.14 },
      { scale: scale.value * (1 + hop.value * 0.12) * (live ? 1.12 : 1) },
    ],
  }));
  const drawing = <Drawing svg={ludoPiece(LUDO_FORCES[spot.color])} w={size} h={size} />;
  return (
    <Animated.View pointerEvents={live ? 'auto' : 'none'} style={[styles.piece, { width: size, height: size, zIndex: live ? 30 : walk.length ? 20 : 10 }, style]}>
      {live ? (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
          <View pointerEvents="none" style={[styles.live, { borderRadius: size, left: (size - cell * HALO) / 2, width: cell * HALO, height: cell * HALO, top: size * LUDO_STANDS - cell * HALO * 0.52 }]} />
          {drawing}
        </Pressable>
      ) : (
        drawing
      )}
    </Animated.View>
  );
}

/** What just happened, in a few words. */
function said(view: LudoView, me: string, nameOf: (id?: string) => string): string {
  const e = view.event;
  const name = nameOf(e.by);
  const mine = e.by === me;
  const say = (key: string, more: Record<string, unknown> = {}) => (mine ? t(`play.${key}_you`, more) : t(`play.${key}`, { name, ...more }));
  if (e.kind === 'start') return '';
  if (e.kind === 'left') return mine ? '' : t('play.ev_left', { name });
  const place = view.seats.find((s) => s.user_id === e.by)?.place;
  if (place) return say('ludo_out', { place: t('play.place_n', { n: place }) });
  if (e.sent?.length) {
    const who = [...new Set(e.sent.map((s) => s.by))];
    if (who.includes(me)) return t('play.ludo_sent_me', { name });
    return say('ludo_sent', { who: who.map(nameOf).join(' + ') });
  }
  if (e.lost) return say('ludo_lost');
  if (e.auto) return mine ? t('play.ev_late_play_you') : t('play.ev_late_play', { name });
  if (e.piece !== undefined && e.to === LUDO_END) return say('ludo_in');
  if (e.again) return say('ludo_again');
  if (e.piece === undefined && view.phase !== 'move' && e.die) return say('ludo_none', { n: e.die });
  return '';
}

const make = (c: TableColors) => StyleSheet.create({
  table: { alignItems: 'center', justifyContent: 'center' },
  at: { position: 'absolute' },
  gone: { opacity: 0.4 },
  goal: { position: 'absolute', opacity: 0.45 },
  taken: { position: 'absolute', zIndex: 25, borderWidth: 2, borderStyle: 'dashed', borderColor: c.text },
  piece: { position: 'absolute', left: 0, top: 0 },
  live: { position: 'absolute', borderWidth: 3.5, borderColor: PlayColors.gold, backgroundColor: withAlpha(PlayColors.cardPaper, 0.8), boxShadow: `0px 0px 0px 1.5px ${PlayColors.violetInk}` },
  /** Wood, like the one it is played on at home. */
  frame: { position: 'absolute', left: -FRAME, right: -FRAME, top: -FRAME, bottom: -FRAME, backgroundColor: PlayColors.ludo.frame, borderWidth: 1.5, borderColor: PlayColors.ludo.rim },
  board: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  status: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingLeft: Spacing.md, paddingRight: Spacing.sm },
  words: { flex: 1 },
  title: { ...Typography.callout, color: c.soft },
  titleMine: { ...Typography.bodyStrong, color: c.text },
  line: { ...Typography.caption, color: c.soft },
});
