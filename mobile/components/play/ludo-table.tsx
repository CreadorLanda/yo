import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { Drawing } from '@/components/play/drawing';
import { ludoBoard, ludoPiece } from '@/components/play/drawings/ludo';
import { Die, FALLS } from '@/components/play/ludo-die';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { namesAt, useOneMove } from '@/components/play/table-moves';
import { Text } from '@/components/ui/text';
import { PlayColors, Spacing, Typography } from '@/constants/theme';
import type { LudoView, PlayMove, PlayPerson } from '@/data/api/play';
import { cornerOf, goesTo, HOME, LUDO_END, LUDO_FORCES, LUDO_HOME, ludoLayout, ludoSpots, nearestPiece, sideOf, walkOf, type LudoSpot, type Point } from '@/data/play-ludo';
import type { TableColors } from '@/data/play-theme';
import { withAlpha } from '@/data/theme-model';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

/** One square of a piece's walk, and a piece going home. */
const STEP = 125;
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
  /** Someone's face, at a size, with their clock when they are up. */
  face: (person: PlayPerson, w: number, h: number, up: boolean) => ReactNode;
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
  const falls = fresh && e.kind === 'roll' ? FALLS : 0;
  const landed = useLanded(e.seq, falls);
  const by = view.seats.find((s) => s.user_id === e.by);
  const walk = fresh && by && e.piece !== undefined ? walkOf(sideOf(by.color, mine), e.from, e.to) : [];
  const arrives = falls + walk.length * STEP;

  const up = landed ? turn : e.by;
  const my = up === me && !over;
  const choosing = my && landed && !waiting && view.movable.length > 0;
  const spots = ludoSpots(view.seats, mine);
  const seat = view.seats.findIndex((s) => s.user_id === me);
  const live = choosing ? spots.filter((s) => s.seat === seat && view.movable.includes(s.piece)) : [];
  const go = (piece: number) => void send({ type: 'move', piece });

  const side = view.seats.find((s) => s.user_id === up);
  const sides = [0, 1, 2, 3].map((i) => {
    const there = view.seats.find((s) => sideOf(s.color, mine) === i);
    return there ? LUDO_FORCES[there.color] : null;
  });
  const board = ludoBoard({
    sides, up: side && !over ? sideOf(side.color, mine) : -1, pieces: view.seats[0].pieces.length,
    look: { cell: withAlpha(c.text, c.dark ? 0.13 : 0.085), empty: withAlpha(c.text, c.dark ? 0.06 : 0.035), mark: withAlpha(c.text, 0.42), dark: c.dark },
  });

  const title = my ? t('play.your_turn') : up ? t('play.turn_of', { name: nameOf(up) }) : '';
  const line = choosing ? t('play.ludo_choose') : landed ? said(view, me, nameOf) || (my ? t('play.ludo_throw_hint') : '') : '';
  const die = Math.min(status - 8, 84);

  return (
    <View style={[styles.table, { width, height }]}>
      <View style={{ width: size, height: size }}>
        <Drawing svg={board} w={size} h={size} />
        {/* A square is small for a finger: anywhere near a piece that may go is that piece. Read out, each is a button of its own. */}
        <Pressable
          testID="ludo-board"
          accessible={false}
          disabled={!choosing}
          onPress={(ev) => {
            const hit = nearestPiece(live, { x: ev.nativeEvent.locationX, y: ev.nativeEvent.locationY }, cell);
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
                {face(personOf(s.user_id), HOME.face.w * cell, HOME.face.h * cell, s.user_id === up)}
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
        {live.map((s) => {
          const to = walkOf(sideOf(s.color, mine), s.at, goesTo(s.at, view.die ?? 0)).at(-1);
          return to ? (
            <View key={s.piece} pointerEvents="none" style={[styles.goal, { left: (to.x - 0.48) * cell, top: (to.y - 0.48) * cell }]}>
              <Drawing svg={ludoPiece(LUDO_FORCES[s.color])} w={cell * 0.96} h={cell * 0.96} />
            </View>
          ) : null;
        })}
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
              ring={c.text}
              label={s.at === LUDO_HOME ? t('play.ludo_piece_home', { n: s.piece + 1 }) : t('play.ludo_piece_a11y', { n: s.piece + 1, count: LUDO_END - s.at })}
              onPress={() => go(s.piece)}
            />
          );
        })}
      </View>

      {over ? null : (
        <View style={[styles.status, { height: status, width: Math.min(width, size + Spacing.lg) }]}>
          <View style={styles.words}>
            <Text style={[styles.title, my && styles.titleMine]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} accessibilityLiveRegion="polite">{title}</Text>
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
            can={view.can_roll && landed && !waiting}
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

/** False while the die of this event is in the air. */
function useLanded(seq: number, falls: number): boolean {
  const [landed, setLanded] = useState(seq);
  useEffect(() => {
    const id = setTimeout(() => setLanded(seq), falls);
    return () => clearTimeout(id);
  }, [seq, falls]);
  return !falls || landed === seq;
}

/** One piece: it walks over each square on its way, and slides home when it is sent there. */
function Piece({ spot, cell, walk, delay, still, live, ring, label, onPress }: {
  spot: LudoSpot;
  cell: number;
  walk: readonly Point[];
  /** Until what comes before it is over. */
  delay: number;
  still: boolean;
  /** It may be moved now. */
  live: boolean;
  ring: string;
  label: string;
  onPress: () => void;
}) {
  const styles = useTableStyles(make);
  const [x, y, scale] = [useSharedValue(spot.x * cell), useSharedValue(spot.y * cell), useSharedValue(spot.scale)];
  const hop = useSharedValue(0);
  const lift = useSharedValue(0);
  const size = cell * 0.96;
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
        ? withDelay(delay, withSequence(...walk.map((p, i) => withTiming(i === walk.length - 1 ? to[k] : p[k] * cell, { duration: STEP, easing: Easing.inOut(Easing.quad) }))))
        : withDelay(delay, withTiming(to[k], { duration: SLIDES, easing: Easing.inOut(Easing.cubic) }));
    x.set(along('x'));
    y.set(along('y'));
    scale.set(withDelay(delay + walk.length * STEP, withTiming(spot.scale, { duration: 160 })));
    if (walk.length) {
      const half = { duration: STEP / 2, easing: Easing.inOut(Easing.quad) };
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
      { translateY: y.value - size / 2 - hop.value * cell * 0.3 - lift.value * cell * 0.14 },
      { scale: scale.value * (1 + hop.value * 0.12) * (live ? 1.12 : 1) },
    ],
  }));
  const drawing = <Drawing svg={ludoPiece(LUDO_FORCES[spot.color])} w={size} h={size} />;
  return (
    <Animated.View pointerEvents={live ? 'auto' : 'none'} style={[styles.piece, { width: size, height: size, zIndex: live ? 30 : walk.length ? 20 : 10 }, style]}>
      {live ? (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
          <View pointerEvents="none" style={[styles.live, { borderRadius: size, borderColor: ring }]} />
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
  piece: { position: 'absolute', left: 0, top: 0 },
  live: { position: 'absolute', top: -4, left: -3, right: -3, bottom: -3, borderWidth: 2 },
  status: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingLeft: Spacing.md, paddingRight: Spacing.sm },
  words: { flex: 1 },
  title: { ...Typography.callout, color: c.soft },
  titleMine: { ...Typography.bodyStrong, color: c.text },
  line: { ...Typography.caption, color: c.soft },
});
