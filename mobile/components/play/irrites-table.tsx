import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { Drawing } from '@/components/play/drawing';
import { CLOTH_EDGE, clothBoard } from '@/components/play/drawings/irrites';
import { litCorner } from '@/components/play/drawings/ludo';
import { crownCap } from '@/components/play/drawings/pieces';
import { Die } from '@/components/play/ludo-die';
import { namesAt, useOneMove } from '@/components/play/table-moves';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Times } from '@/constants/motion';
import { PlayColors, Spacing, Typography } from '@/constants/theme';
import type { IrritesMove, IrritesView, PlayMove, PlayPerson } from '@/data/api/play';
import { CAP_FLIES, capStep, capWalks, seatsAt, stepLasts, usedDice } from '@/data/play-irrites';
import { cornerOf, HOME, LUDO_END, LUDO_FALLS, LUDO_FORCES, LUDO_HOME, ludoLayout, ludoSpots, nearestPiece, sideOf, walkOf, type LudoSpot, type Point } from '@/data/play-ludo';
import type { TableColors } from '@/data/play-theme';
import { withAlpha } from '@/data/theme-model';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

/** How wide a cap is, to one square. */
const CAP = 1.02;
/** The light round a cap that may go, to one cap. */
const HALO = 1.2;

/**
 * Não te irrites: the cloth from my corner, everyone in theirs with their caps,
 * and two dice under it. What happened is shown in its order, the dice, each cap
 * from square to square, whoever it sends back and the bonus that comes of it.
 * The server throws, and says every move there is to make.
 */
export function IrritesTable({ view, me, people, turn, over, width, height, face, onMove }: {
  view: IrritesView;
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

  const e = view.event;
  const steps = e.steps ?? [];
  const at = useShown(view, still);
  const settled = at >= steps.length;
  const step = steps[at];
  const seats = seatsAt(view.seats, e, at + 1);
  const by = seats.findIndex((s) => s.user_id === e.by);
  const spots = ludoSpots(seats, mine);

  const up = settled ? turn : e.by;
  const my = up === me && !over;
  const seat = seats.findIndex((s) => s.user_id === me);
  const choosing = my && settled && !waiting && view.moves.length > 0;

  // ── which die, when there are two to choose from ──
  const [picked, setPicked] = useState<{ ply: number; n: number } | null>(null);
  const ns = [...new Set(view.moves.map((m) => m.n))];
  const n = picked?.ply === view.ply && ns.includes(picked.n) ? picked.n : ns[0];
  const moves = choosing ? view.moves.filter((m) => m.n === n) : [];
  const twoDice = choosing && ns.length > 1;
  const live = moves.map((m) => ({ m, spot: spots.find((s) => s.seat === seat && s.piece === m.piece)! }));
  const goals = live.flatMap(({ m, spot }) => walkOf(sideOf(spot.color, mine), m.from, m.to).slice(-1).map((to) => ({ ...to, m })));
  // Any of mine that share its square is that cap, and so is the square it goes to.
  const aims = [...live.flatMap(({ m, spot }) => spots.filter((o) => o.seat === spot.seat && o.at === spot.at).map(({ x, y }) => ({ x, y, m }))), ...goals];
  const go = (m: IrritesMove) => void send({ type: 'move', piece: m.piece, n: m.n });

  const side = seats.find((s) => s.user_id === up);
  const sides = [0, 1, 2, 3].map((i) => {
    const there = seats.find((s) => sideOf(s.color, mine) === i);
    return there ? LUDO_FORCES[there.color] : null;
  });
  const board = clothBoard({ sides, pieces: seats[0].pieces.length, dark: c.dark });
  const hem = (size / 150) * CLOTH_EDGE;

  // ── the dice: the ones that fell, and then the ones to throw ──
  const dice = settled && view.phase === 'roll' ? view.throw : (e.dice ?? view.dice).length || 2;
  const fell = view.dice.length ? view.dice : (e.dice ?? []);
  const used = settled && view.phase === 'move' ? usedDice(view.dice, view.left) : [];
  const canThrow = view.can_roll && settled && !waiting;
  const die = Math.min(status - 8, 84, (Math.min(width, size + Spacing.lg) * 0.5) / dice);

  const title = my ? t('play.your_turn') : up ? t('play.turn_of', { name: nameOf(up) }) : '';
  const ask = !choosing ? '' : view.bonus ? t('play.irrites_choose_bonus', { n: view.bonus }) : twoDice ? t('play.irrites_choose_die') : t('play.irrites_choose', { n });
  const said = at < 0 ? '' : tell(view, at, settled, me, nameOf);
  const line = ask || said || (my && canThrow ? t(view.throw > 1 ? 'play.irrites_throw_hint' : 'play.irrites_throw_hint_one') : '');
  const number = e.kind === 'roll' && at >= 0 && e.dice ? t('play.irrites_fell', { n: e.dice.length > 1 ? t('play.irrites_and', { a: e.dice[0], b: e.dice[1] }) : e.dice[0] }) : '';
  const heard = [number, title, ask ? said : '', line].filter(Boolean).join('. ');

  return (
    <View style={[styles.table, { width, height }]}>
      <View style={{ width: size, height: size }}>
        <View pointerEvents="none" style={[styles.at, { left: -hem, top: -hem }]}>
          <Drawing svg={board} w={size + hem * 2} h={size + hem * 2} />
        </View>
        {sides.map((force, i) => (force ? <Lit key={force} testID={`irrites-lit-${i}`} on={!over && !!side && sideOf(side.color, mine) === i} at={litCorner(i, size)} /> : null))}
        {/* A square is small for a finger: anywhere near a cap that may go is that cap. Read out, each is a button of its own. */}
        <Pressable
          testID="irrites-board"
          accessible={false}
          disabled={!choosing}
          onPress={(ev) => {
            const hit = nearestPiece(aims, { x: ev.nativeEvent.locationX, y: ev.nativeEvent.locationY }, cell);
            if (hit) go(hit.m);
          }}
          style={StyleSheet.absoluteFill}
        />
        {seats.map((s) => {
          const corner = cornerOf(sideOf(s.color, mine));
          const count = (is: (v: number) => boolean) => s.pieces.filter(is).length;
          return (
            <View key={s.user_id} pointerEvents="box-none" style={[styles.at, { left: corner.x * cell, top: corner.y * cell, width: HOME.size * cell, height: HOME.size * cell }]}>
              <View style={[styles.at, { left: HOME.face.x * cell, top: HOME.face.y * cell }, s.gone && styles.gone]}>
                {face(personOf(s.user_id), HOME.face.w * cell, HOME.face.h * cell, s.user_id === up, settled ? s.place : 0)}
              </View>
              {s.gone ? null : (
                <View
                  pointerEvents="none"
                  accessible
                  accessibilityLabel={t('play.irrites_home', { name: nameOf(s.user_id), home: count((v) => v === LUDO_HOME), out: count((v) => v !== LUDO_HOME && v !== LUDO_END), end: count((v) => v === LUDO_END) })}
                  style={[styles.at, { left: 0, right: 0, bottom: 0, top: (HOME.face.y + HOME.face.h) * cell }]}
                />
              )}
            </View>
          );
        })}
        {goals.map((to) => (
          // Where it would lie: a ring in charcoal, broken when somebody is sent back from there.
          <View
            key={to.m.piece}
            testID={to.m.sent ? 'irrites-kills' : 'irrites-goal'}
            pointerEvents="none"
            style={[styles.goal, to.m.sent && styles.kills, { left: (to.x - 0.6) * cell, top: (to.y - 0.6) * cell, width: cell * 1.2, height: cell * 1.2, borderRadius: cell }]}
          />
        ))}
        {spots.map((s) => {
          const walks = !!step && s.seat === by && (s.piece === step.piece || s.piece === step.also);
          const dies = !!step?.sent?.some((x) => x.by === seats[s.seat].user_id && x.piece === s.piece);
          const move = live.find((l) => l.spot === s)?.m;
          return (
            <Cap
              key={`${s.seat} ${s.piece}`}
              spot={s}
              cell={cell}
              walk={walks ? walkOf(sideOf(s.color, mine), step.from, step.to) : []}
              pace={step ? capStep(step) : 0}
              delay={!step || walks ? (walks && s.piece === step?.also ? 90 : 0) : capWalks(step)}
              dies={dies}
              still={still}
              live={!!move}
              label={move?.sent ? t('play.irrites_piece_kills', { n: s.piece + 1, who: move.sent.map((x) => nameOf(x.by)).join(' + ') }) : s.at === LUDO_HOME ? t('play.irrites_piece_home', { n: s.piece + 1 }) : t('play.irrites_piece', { n: s.piece + 1, count: LUDO_END - s.at })}
              onPress={() => move && go(move)}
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
          {Array.from({ length: dice }, (_, i) => {
            const value = fell[i];
            const choice = twoDice && !used[i] && ns.includes(value);
            return (
              // The dice that is not chosen steps back, and one that was played more so.
              <View key={i} style={used[i] || (choosing && view.bonus) ? styles.played : choice && value !== n ? styles.waits : null}>
                <Die
                  second={i === 1}
                  value={value}
                  thrown={e.kind === 'roll' ? e.seq : 0}
                  rolling={!!waiting && view.can_roll}
                  can={canThrow || choice}
                  mine={e.by === me}
                  size={die}
                  color={side ? PlayColors.force[LUDO_FORCES[side.color]].face : c.line}
                  still={still}
                  label={choice ? t('play.irrites_die', { n: value }) : t(dice > 1 ? 'play.irrites_throw' : 'play.irrites_throw_single')}
                  onPress={() => (choice ? setPicked({ ply: view.ply, n: value }) : void send({ type: 'roll' }))}
                />
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

/**
 * How much of the last event has been shown: -1 while its dice are in the air,
 * then the move that is being made, and the number of them once all is done.
 * What was there when the table opened is not played again.
 */
function useShown({ event: e }: IrritesView, still: boolean): number {
  const steps = e.steps ?? [];
  const [shown, setShown] = useState({ seq: e.seq, at: steps.length });
  // A new event, or the answer to the move that was already shown here: it goes on from there.
  const now = shown.seq === e.seq ? shown : { seq: e.seq, at: e.kind === 'roll' ? -1 : 0 };
  if (now !== shown) setShown(now);
  const at = still ? steps.length : now.at;
  const lasts = at < 0 ? LUDO_FALLS : steps[at] ? stepLasts(steps[at]) : 0;
  useEffect(() => {
    if (!lasts) return;
    const id = setTimeout(() => setShown((s) => (s.seq === e.seq && s.at === at ? { ...s, at: at + 1 } : s)), lasts);
    return () => clearTimeout(id);
  }, [e.seq, at, lasts]);
  return at;
}

/** The light that goes from corner to corner with the turn. */
function Lit({ on, at, testID }: { on: boolean; at: ViewStyle; testID: string }) {
  const light = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    light.set(withTiming(on ? 1 : 0, { duration: Times.leave }));
  }, [on, light]);
  const lit = useAnimatedStyle(() => ({ opacity: light.get() }));
  return <Animated.View testID={testID} pointerEvents="none" style={[fixed.lit, at, lit]} />;
}
const fixed = StyleSheet.create({ lit: { position: 'absolute' } });

/** One cap: it hops over each square on its way, and flies back spinning when it is taken. */
function Cap({ spot, cell, walk, pace, delay, dies, still, live, label, onPress }: {
  spot: LudoSpot;
  cell: number;
  walk: readonly Point[];
  /** How long each square takes. */
  pace: number;
  /** Until whoever moves has got there. */
  delay: number;
  dies: boolean;
  still: boolean;
  /** It may be moved now. */
  live: boolean;
  label: string;
  onPress: () => void;
}) {
  const styles = useTableStyles(make);
  const [x, y, scale] = [useSharedValue(spot.x * cell), useSharedValue(spot.y * cell), useSharedValue(spot.scale)];
  const hop = useSharedValue(0);
  const spin = useSharedValue(0);
  const lift = useSharedValue(0);
  const size = cell * CAP;
  const drawn = useRef(cell);
  useEffect(() => {
    const to = { x: spot.x * cell, y: spot.y * cell };
    // A screen that turns moves everything, and nobody walks.
    const resized = drawn.current !== cell;
    drawn.current = cell;
    if (still || resized) {
      hop.set(0);
      spin.set(0);
      x.set(to.x);
      y.set(to.y);
      scale.set(spot.scale);
      return;
    }
    const slide = { duration: dies ? CAP_FLIES : 220, easing: Easing.inOut(Easing.cubic) };
    const along = (k: 'x' | 'y') =>
      walk.length
        ? withDelay(delay, withSequence(...walk.map((p, i) => withTiming(i === walk.length - 1 ? to[k] : p[k] * cell, { duration: pace, easing: Easing.inOut(Easing.quad) }))))
        : withDelay(delay, withTiming(to[k], slide));
    x.set(along('x'));
    y.set(along('y'));
    scale.set(withDelay(delay + walk.length * pace, withTiming(spot.scale, { duration: 160 })));
    if (walk.length) {
      const half = { duration: pace / 2, easing: Easing.inOut(Easing.quad) };
      hop.set(withDelay(delay, withRepeat(withSequence(withTiming(1, half), withTiming(0, half)), walk.length)));
    } else if (dies) {
      // Knocked off the cloth: up at once, over and over, and down on its base.
      hop.set(withDelay(delay, withSequence(withTiming(3.4, { duration: CAP_FLIES * 0.4, easing: Easing.out(Easing.quad) }), withTiming(0, { duration: CAP_FLIES * 0.6, easing: Easing.in(Easing.quad) }))));
      spin.set(0);
      spin.set(withDelay(delay, withTiming(720, { duration: CAP_FLIES, easing: Easing.out(Easing.quad) })));
    }
    // Where it lies now decides; the way there is that of the move that put it there.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spot.x, spot.y, spot.scale, cell]);
  useEffect(() => {
    lift.set(live && !still ? withRepeat(withTiming(1, { duration: 460, easing: Easing.inOut(Easing.quad) }), -1, true) : withTiming(0, { duration: 120 }));
  }, [live, still, lift]);
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value - size / 2 },
      { translateY: y.value - size / 2 - hop.value * cell * 0.34 - lift.value * cell * 0.1 },
      { scale: scale.value * (1 + hop.value * 0.13 + lift.value * 0.06) },
      { rotate: `${spin.value}deg` },
    ],
  }));
  const drawing = <Drawing svg={crownCap(LUDO_FORCES[spot.color])} w={size} h={size} />;
  const halo = size * HALO;
  return (
    <Animated.View pointerEvents={live ? 'auto' : 'none'} style={[styles.piece, { width: size, height: size, zIndex: dies ? 40 : live ? 30 : walk.length ? 20 : 10 }, style]}>
      {live ? (
        <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
          <View pointerEvents="none" style={[styles.live, { borderRadius: halo, left: (size - halo) / 2, top: (size - halo) / 2, width: halo, height: halo }]} />
          {drawing}
        </Pressable>
      ) : (
        drawing
      )}
    </Animated.View>
  );
}

/** What is happening, or what just happened, in a few words. */
function tell(view: IrritesView, at: number, settled: boolean, me: string, nameOf: (id?: string) => string): string {
  const e = view.event;
  const steps = e.steps ?? [];
  const name = nameOf(e.by);
  const mine = e.by === me;
  const say = (key: string, more: Record<string, unknown> = {}) => (mine ? t(`play.irrites_${key}_you`, more) : t(`play.irrites_${key}`, { name, ...more }));
  if (e.kind === 'start') return '';
  if (e.kind === 'left') return mine ? '' : t('play.ev_left', { name });
  const place = view.seats.find((s) => s.user_id === e.by)?.place;
  if (settled && place) return say('out', { place: t('play.place_n', { n: place }) });
  if (settled && e.lost?.length) return say('lost', { n: e.lost[0] });
  const step = steps[Math.min(at, steps.length - 1)];
  if (step?.sent?.length) {
    const who = [...new Set(step.sent.map((s) => s.by))];
    // Another cap that comes out sends back whoever was at the door, and nobody goes twenty for it.
    const door = step.from === LUDO_HOME;
    if (who.includes(me)) return t(door ? 'play.irrites_door_me' : 'play.irrites_sent_me', { name });
    return say(door ? 'door' : 'sent', { who: who.map(nameOf).join(' + '), n: step.sent.length * 20 });
  }
  if (step?.to === LUDO_END) return say('in', { n: 10 });
  if (step?.also !== undefined) return say('two');
  if (!settled) return step?.bonus ? say('bonus', { n: step.n }) : '';
  if (e.auto) return mine ? t('play.ev_late_play_you') : t('play.ev_late_play', { name });
  if (e.again) return say(e.again > 1 ? 'again_two' : 'again_one');
  if (!step && e.kind === 'roll' && view.phase !== 'move') return say('none');
  return '';
}

const make = (c: TableColors) => StyleSheet.create({
  table: { alignItems: 'center', justifyContent: 'center' },
  at: { position: 'absolute' },
  gone: { opacity: 0.4 },
  goal: { position: 'absolute', borderWidth: 2, borderColor: PlayColors.sack.coal, backgroundColor: withAlpha(PlayColors.gold, 0.55) },
  kills: { zIndex: 25, borderStyle: 'dashed', borderColor: PlayColors.sack.coal, backgroundColor: withAlpha(PlayColors.gold, 0.2) },
  piece: { position: 'absolute', left: 0, top: 0 },
  live: { position: 'absolute', borderWidth: 3, borderColor: PlayColors.gold, backgroundColor: withAlpha(PlayColors.cardPaper, 0.8), boxShadow: `0px 0px 0px 1.5px ${PlayColors.violetInk}` },
  status: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingLeft: Spacing.md, paddingRight: Spacing.sm },
  words: { flex: 1 },
  title: { ...Typography.callout, color: c.soft },
  titleMine: { ...Typography.bodyStrong, color: c.text },
  line: { ...Typography.caption, color: c.soft },
  waits: { opacity: 0.6 },
  played: { opacity: 0.3 },
});
