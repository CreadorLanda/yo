import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { TableButton } from '@/components/play/bits';
import { Arrive, Flights, TRICK, type Flight } from '@/components/play/card-motion';
import { HandCard, LIFT, useFlying, useScrolls, type Let, type Lies } from '@/components/play/hand-card';
import { cardHeight, ForceMark, MAKA_FORCES, MakaCardView } from '@/components/play/maka-card';
import { MakaMoment, momentOf, THROWN, thrown, type Moment } from '@/components/play/maka-moment';
import { Deck, Pile, ringOf, Stamp, tiltOf, type Mark } from '@/components/play/maka-pile';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Springs, Times } from '@/constants/motion';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import type { PlayMove, PlayPerson, MakaCard, MakaColor, MakaView } from '@/data/api/play';
import type { Box } from '@/data/play-cards';
import { equals, firstName, handLayout, MAKA, setsOf, sortHand } from '@/data/play-model';
import type { TableColors } from '@/data/play-theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

/** Between one card and the next of those that are given, and how many of them are seen on the way. */
const GIVES = 95;
const SEEN = 4;

/**
 * The card table: what was played in the middle, the deck beside it, my hand
 * along the bottom. A ring in the colour to follow goes round the pile, and
 * its arrows are the direction of play. Cards go from one person to another
 * through it, so what a card does is seen on whoever it is done to.
 */
export function MakaTable({
  view,
  me,
  people,
  turn,
  over,
  width,
  height,
  seatAt,
  onMove,
}: {
  view: MakaView;
  me: string;
  people: PlayPerson[];
  turn?: string;
  over: boolean;
  width: number;
  height: number;
  /** Where someone's face is, from the top left of this table: over it, or beside. */
  seatAt: (id: string) => Box | undefined;
  /** Resolves false when the server refused it. */
  onMove: (move: PlayMove) => Promise<boolean>;
}) {
  const styles = useTableStyles(make);
  const c = useTable();
  const still = useReduceMotion();
  const [picking, setPicking] = useState<number | null>(null);
  /** Played and not yet confirmed: out of the hand at once. */
  const [sent, setSent] = useState<number[]>([]);
  /** A card asked for and not here yet. */
  const [asking, setAsking] = useState(false);
  /** Where the card I played last was let go. */
  const [left, setLeft] = useState<Let & { id: number; asked?: boolean }>();
  const mine = turn === me && !over;
  const hand = useMemo(() => sortHand(view.hand.filter((c) => !sent.includes(c.id))), [view.hand, sent]);
  const playing = view.seats.some((s) => s.user_id === me);
  // After the end, what is left in the hand gives way to the result.
  const showHand = playing && (!over || height >= MIDDLE + handHeight(width));
  // Names stay after people go: "left the game" is about someone who has.
  const [names, setNames] = useState<Record<string, string>>({});
  const missing = people.filter((p) => names[p.user_id] !== firstName(p));
  if (missing.length) setNames({ ...names, ...Object.fromEntries(missing.map((p) => [p.user_id, firstName(p)])) });
  const nameOf = (id?: string) => (id && names[id]) || '';

  const [seq, setSeq] = useState(view.event.seq);
  if (seq !== view.event.seq) {
    setSeq(view.event.seq);
    setPicking(null);
    setSent([]);
  }
  /** It does not go down at once: a colour, or how many, has to be chosen. */
  const asks = (card: MakaCard) => !card.color || (!!view.sets && equals(view.hand, card.id).length > 0);

  const play = async ([card, ...more]: MakaCard[], color?: MakaColor) => {
    setPicking(null);
    setSent([card, ...more].map((c) => c.id));
    // It is the last of them that is seen to land.
    if (more.length) setLeft((l) => l && { ...l, id: more[more.length - 1].id });
    if (!(await onMove({ type: 'play', card: card.id, ...(more.length ? { more: more.map((c) => c.id) } : {}), ...(color ? { color } : {}) }))) setSent([]);
  };
  const tap = (card: MakaCard, at: Let) => {
    if (!mine || !view.playable.includes(card.id)) return;
    setLeft({ id: card.id, ...at, asked: asks(card) });
    if (!asks(card)) void play([card]);
    else setPicking(picking === card.id ? null : card.id);
  };
  const draw = async () => {
    setPicking(null);
    setAsking(true);
    Haptics.selectionAsync().catch(() => {});
    try {
      await onMove({ type: 'draw' });
    } finally {
      setAsking(false);
    }
  };

  // ── where things are ──
  const room = Math.max(MIDDLE, height - (over ? 0 : ACTIONS) - (showHand ? handHeight(width) : 0));
  // The ring round the pile, the deck and the colour share the width.
  const pile = Math.max(54, Math.min(116, (room - 40) / 1.5 / 1.24, (width - SIDE * 2 - Spacing.md * 4) / 1.86));
  const ring = ringOf(pile);
  const center = { x: width / 2, y: (room - LINE) / 2 };
  const side = ring / 2 + Spacing.md + SIDE / 2;
  const small = pile * 0.72;
  const deck = { x: center.x - side, y: center.y - (Spacing.sm + UNDER) / 2 };
  const handTop = room + (over ? 0 : ACTIONS);
  const picked = view.hand.find((c) => c.id === picking);
  const exposed = view.exposed && view.exposed !== me && playing ? view.exposed : '';

  // ── where the newest card on the pile came from ──
  const e = view.event;
  /** My hand brings a card there by itself, unless something had to be chosen first. */
  const lands = !still && e.by === me && left && left.id === view.top.id && !left.asked ? left.at + TRICK.flies : undefined;
  const from = (() => {
    if (e.kind === 'deal') return { x: deck.x - center.x, y: deck.y - center.y, scale: small / pile };
    if (e.by === me && left && left.id === view.top.id) return { x: left.x - center.x, y: handTop + left.y - center.y, scale: handCard(width) / pile };
    const face = e.by ? seatAt(e.by) : undefined;
    if (face && e.by !== me) return { x: face.x + face.w / 2 - center.x, y: face.y + face.h / 2 - center.y, scale: 0.4 };
    return { x: 0, y: e.by === me ? pile * 1.4 : -pile * 1.4, scale: 0.86 };
  })();

  // ── what is seen to happen to someone ──
  const [opened] = useState(e.seq);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [mark, setMark] = useState<Mark | null>(null);
  const [seen, setSeen] = useState<{ key: number; moment: Moment; to?: { x: number; y: number }; after: number } | null>(null);
  const jolt = useSharedValue(0);
  const shake = useSharedValue(0);
  useEffect(() => {
    if (e.seq === opened && e.kind !== 'deal') return;
    const on = (id?: string) => {
      if (id === me) return playing ? { x: width / 2, y: handTop - 6 } : undefined;
      const face = id ? seatAt(id) : undefined;
      return face && { x: face.x + face.w / 2, y: face.y + face.h / 2 };
    };
    const given = (id: string | undefined, count: number, after: number, pace: number): Flight[] => {
      const face = id && id !== me ? seatAt(id) : undefined;
      return face && !still ? Array.from({ length: Math.min(count, SEEN) }, (_, i) => ({ key: `${e.seq} ${id} ${i}`, to: face, delay: after + i * pace })) : [];
    };
    const force = PlayColors.force[view.color];
    const falls = still ? 0 : lands ? Math.max(0, lands - 40 - Date.now()) : TRICK.flies - 40;
    const played = e.kind === 'play' && !!e.target;
    const moment = still ? null : momentOf(view);
    // What it does to somebody goes from the pile to them.
    const hits = falls + (played && thrown(moment) ? THROWN : 0);
    const gives = e.count ?? 0;
    const at = on(e.kind === MAKA ? e.by : e.target);
    const says = e.kind === MAKA ? t('play.call_maka') : gives ? `+${gives}` : undefined;
    setMark(
      !at || (!played && e.kind !== MAKA && e.kind !== 'catch')
        ? null
        : { key: e.seq, says, icon: says ? undefined : 'ban', ...at, after: played ? hits : 0, fill: e.kind === MAKA ? c.gold : force.face, ink: e.kind === MAKA ? c.goldInk : force.ink },
    );
    setFlights(
      e.kind === 'deal'
        ? view.seats.flatMap((s, i) => given(s.user_id, SEEN, i * 55, 150))
        : e.kind === 'draw' ? given(e.by, e.count ?? 1, 0, GIVES)
        : given(e.target, gives, played ? hits + 60 : 0, GIVES),
    );
    setSeen(moment && { key: e.seq, moment, to: at, after: moment.does === 'maka' || moment.does === 'caught' ? 0 : falls });
    // The table feels a strong card land.
    let felt: ReturnType<typeof setTimeout> | undefined;
    if (moment && e.kind === 'play' && moment.power >= 0.6) {
      const by = 11 * moment.power;
      jolt.value = withDelay(falls, withSequence(withTiming(by, { duration: 40 }), withTiming(-by * 0.6, { duration: 70 }), withTiming(by * 0.3, { duration: 60 }), withSpring(0, Springs.pop)));
      if (e.target !== me) felt = setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}), falls);
    } else if (moment?.does === 'maka') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    if (e.target === me && (played || e.kind === 'catch')) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      if (!still) shake.value = withDelay(played ? hits : 0, withSequence(withTiming(7, { duration: 45 }), withTiming(-7, { duration: 70 }), withTiming(4, { duration: 60 }), withSpring(0, Springs.pop)));
    }
    const id = setTimeout(() => {
      setFlights([]);
      setSeen(null);
    }, 1900);
    return () => {
      clearTimeout(id);
      clearTimeout(felt);
    };
    // Once for each thing that happens, wherever people sit by then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e.seq, e.kind]);
  const jolted = useAnimatedStyle(() => ({ transform: [{ translateY: jolt.value }, { rotate: `${jolt.value * 0.08}deg` }] }));
  const shaken = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  const can = mine && view.can_draw;
  // While a colour is chosen the pile is still there, for the card to land on, and out of the way.
  const hidden = picked ? ({ pointerEvents: 'none', accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' } as const) : null;
  // Cards given to me set off once the one that gives them has landed.
  const late = e.kind === 'play' && e.target === me ? TRICK.flies + 20 + (still ? 0 : THROWN) : 0;

  return (
    <View style={{ width, height }}>
      <Animated.View style={[{ height: room }, jolted]}>
        <View
          style={[styles.at, { left: center.x - ring / 2, top: center.y - ring / 2 }, !!picked && styles.away]}
          {...hidden}
        >
          <Pile view={view} size={pile} from={from} lands={lands} spins={e.by === me ? 0 : ((e.seq * 53) % 90) - 45} still={still} over={over} />
        </View>
        <View
          style={[styles.at, { left: center.x - side - SIDE / 2, top: center.y - (cardHeight(small) + Spacing.sm + UNDER) / 2, width: SIDE }, !!picked && styles.away]}
          {...hidden}
        >
          <Deck size={small} count={view.deck_size} can={can} must={!view.playable.length} waiting={asking} still={still} onPress={() => void draw()} />
        </View>
        <View style={[styles.at, styles.side, { left: center.x + side - SIDE / 2, top: center.y - (small + Spacing.sm + UNDER) / 2 }, !!picked && styles.away]} {...hidden}>
          <Came key={view.color} still={still}>
            <ForceMark force={view.color} size={small} />
          </Came>
          <Text style={styles.sideText} numberOfLines={1}>{t(`play.force_${view.color}`)}</Text>
        </View>
        {picked?.color ? <SetPicker card={picked} ways={setsOf(view.hand, picked.id, view.playable)} width={width} height={room} still={still} onPick={(cards) => void play(cards)} />
          : picked ? <Picker width={width} height={room} still={still} onPick={(color) => void play([picked], color)} />
          : <EventLine view={view} me={me} nameOf={nameOf} />}
      </Animated.View>

      {over ? null : (
      <View style={styles.actions}>
        <Text style={[styles.status, mine && styles.statusMine]} numberOfLines={1} accessibilityLiveRegion="polite">
          {mine ? t('play.your_turn') : t('play.turn_of', { name: nameOf(turn) })}
        </Text>
        {exposed ? (
          <TableButton small tone="danger" label={t('play.catch', { name: nameOf(exposed) })} onPress={() => void onMove({ type: 'catch', player: exposed })} />
        ) : null}
        {view.can_pass && mine ? <TableButton small label={t('play.pass')} onPress={() => void onMove({ type: 'pass' })} /> : null}
        {view.can_call ? <TableButton small tone="call" label={t('play.call_maka')} onPress={() => void onMove({ type: MAKA })} /> : null}
      </View>
      )}

      {showHand ? (
        <Animated.View style={shaken}>
          <Hand
            hand={hand}
            playable={mine ? view.playable : null}
            width={width}
            drew={view.drew}
            picking={picking}
            dealt={e.kind === 'deal'}
            late={late}
            deck={still ? undefined : { x: deck.x, y: deck.y - handTop, width: small }}
            to={still ? undefined : { x: center.x, y: center.y - handTop, scale: pile / handCard(width), turn: 0 }}
            asks={asks}
            onPlay={tap}
          />
        </Animated.View>
      ) : null}

      <Flights list={flights} from={deck} width={small} />
      {seen ? <MakaMoment key={seen.key} moment={seen.moment} gives={e.count ? `+${e.count}` : undefined} color={view.color} from={center} to={seen.to} after={seen.after} dir={view.dir} width={width} height={height} pile={pile} /> : null}
      {mark ? <Stamp key={mark.key} mark={mark} /> : null}
    </View>
  );
}

/** What just changed gives a little as it takes its place. */
function Came({ still, after = 180, children }: { still: boolean; after?: number; children: React.ReactNode }) {
  const p = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    p.value = withDelay(after, withSpring(1, Springs.pop));
    // Once, when it comes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value * 1.5), transform: [{ scale: 0.4 + 0.6 * p.value }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** The four forces, out of the middle one after the other, for a card that may be any of them. */
function Picker({ width, height, still, onPick }: { width: number; height: number; still: boolean; onPick: (color: MakaColor) => void }) {
  const styles = useTableStyles(make);
  const c = useTable();
  return (
    <View style={[styles.picker, { height }]}>
      <Text style={styles.pickTitle}>{t('play.pick_force')}</Text>
      <View style={styles.pickRow}>
        {MAKA_FORCES.map((color, i) => (
          <Came key={color} still={still} after={i * Times.step * 1.5}>
            <Pressable
              onPress={() => onPick(color)}
              style={({ pressed }) => [styles.pick, pressed && { backgroundColor: c.quiet, transform: [{ scale: 0.94 }] }]}
              accessibilityRole="button"
              accessibilityLabel={t(`play.force_${color}`)}
            >
              <ForceMark force={color} size={Math.min(64, width * 0.17)} />
              <Text style={styles.pickName}>{t(`play.force_${color}`)}</Text>
            </Pressable>
          </Came>
        ))}
      </View>
    </View>
  );
}

/** Only the one that was touched, or all its equals with it: one way for each colour that can end on top. */
function SetPicker({ card, ways, width, height, still, onPick }: { card: MakaCard; ways: MakaCard[][]; width: number; height: number; still: boolean; onPick: (cards: MakaCard[]) => void }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const all = [[card], ...ways];
  // Those under the last one show a corner each.
  const PEEK = 0.26;
  const size = Math.min(52, (height - 86) / 1.5, ((width - Spacing.md * 2) / all.length - Spacing.sm * 2 - Spacing.xs) / (1 + PEEK * (Math.max(...all.map((w) => w.length)) - 1)));
  return (
    <View style={[styles.picker, { height }]}>
      <Text style={styles.pickTitle}>{t('play.set_title')}</Text>
      <View style={styles.pickRow}>
        {all.map((cards, i) => {
          const last = cards[cards.length - 1];
          const name = i ? t('play.set_all', { count: cards.length }) : t('play.set_one');
          const force = t(`play.force_${last.color}`);
          return (
            <Came key={i} still={still} after={i * Times.step * 1.5}>
              <Pressable
                onPress={() => onPick(cards)}
                style={({ pressed }) => [styles.pick, pressed && { backgroundColor: c.quiet, transform: [{ scale: 0.94 }] }]}
                accessibilityRole="button"
                accessibilityLabel={`${name}, ${force}`}
              >
                <View style={styles.fanned}>
                  {cards.map((one, n) => (
                    <View key={one.id} style={n ? { marginLeft: -size * (1 - PEEK) } : undefined}>
                      <MakaCardView card={one} width={size} />
                    </View>
                  ))}
                </View>
                <Text style={styles.setName}>{name}</Text>
                <Text style={styles.pickName}>{force}</Text>
              </Pressable>
            </Came>
          );
        })}
      </View>
    </View>
  );
}

function EventLine({ view, me, nameOf }: { view: MakaView; me: string; nameOf: (id?: string) => string }) {
  const styles = useTableStyles(make);
  const e = view.event;
  const text = (() => {
    const target = e.target === me;
    const by = e.by === me;
    const count = e.count ?? 1;
    switch (e.kind) {
      case 'draw':
        if (e.auto && !by) return t('play.ev_late', { name: nameOf(e.by) });
        return by ? t('play.ev_draw_you', { count }) : t('play.ev_draw', { name: nameOf(e.by), count });
      case MAKA:
        return t('play.ev_maka', { name: by ? t('play.you') : nameOf(e.by) });
      case 'catch':
        return target ? t('play.ev_catch_you', { count }) : t('play.ev_catch', { name: nameOf(e.target), count });
      case 'left':
        return t('play.ev_left', { name: nameOf(e.by) });
      case 'play':
        if (e.card?.value === '+2' || e.card?.value === '+4')
          return target ? t('play.ev_plus_you', { count: e.count }) : t('play.ev_plus', { name: nameOf(e.target), count: e.count });
        if (e.card?.value === 'skip' || (e.card?.value === 'reverse' && e.target))
          return target ? t('play.ev_skip_you') : t('play.ev_skip', { name: nameOf(e.target) });
        if (e.card?.value === 'reverse' && (e.cards?.length ?? 1) % 2) return t('play.ev_reverse');
        if (e.cards) return by ? t('play.ev_set_you', { count: e.cards.length }) : t('play.ev_set', { name: nameOf(e.by), count: e.cards.length });
        return '';
      default:
        return '';
    }
  })();
  return (
    <View style={styles.event}>
      {text ? (
        <Animated.View key={e.seq} entering={FadeInDown.duration(180)}>
          <Text style={styles.eventText} numberOfLines={1}>
            {text}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}

const handCard = (width: number) => Math.max(60, Math.min(86, width * 0.19));
/** How far down the ends of the fan go. */
const DROP = 7;
/** How much of the bottom my cards take, for what floats above them. */
export const handHeight = (width: number) => cardHeight(handCard(width)) + LIFT + Spacing.sm;
const SIDE = 84;
/** The row with whose turn it is, the line under the pile, and the one under the deck. */
const ACTIONS = 48;
const LINE = 24 + Spacing.sm;
const UNDER = 14;
/** The least the pile, and what is said under it, take. */
const MIDDLE = 132;

/** The same way to go, for a card that is itself turned. */
const turned = ({ x, y }: { x: number; y: number }, degrees: number) => {
  const a = (degrees * Math.PI) / 180;
  return { x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) };
};

/**
 * My cards in a fan. New ones come from the deck one after the other, and turn
 * over on the way. One goes to the table with a tap or with the finger.
 */
function Hand({
  hand,
  playable,
  width,
  drew,
  picking,
  dealt,
  late,
  deck,
  to,
  asks,
  onPlay,
}: {
  hand: MakaCard[];
  /** Null when it is someone else's turn: nothing is dimmed then. */
  playable: number[] | null;
  width: number;
  drew?: number;
  /** The one waiting for something to be chosen. */
  picking: number | null;
  /** They have just been dealt: every one of them is new. */
  dealt: boolean;
  /** Before new ones set off. */
  late: number;
  /** Where the deck is, from the top left of the hand. Absent when nothing is to move. */
  deck?: { x: number; y: number; width: number };
  /** Where the pile is, for the one I play. Absent when nothing is to move. */
  to?: Lies;
  /** Whether something has to be chosen before it goes. */
  asks: (card: MakaCard) => boolean;
  onPlay: (card: MakaCard, at: Let) => void;
}) {
  const styles = useTableStyles(make);
  const card = handCard(width);
  const tall = cardHeight(card);
  const room = width - Spacing.lg * 2;
  const { step, total, scrolls } = handLayout(hand.length, room, card);
  const scrolled = useSharedValue(0);
  /** Where the first one is, from the side of the table. */
  const edge = scrolls ? Spacing.lg : (width - total) / 2;

  // Which came since the last time: those set off from the deck, in turn.
  const ids = hand.map((c) => c.id);
  const [last, setLast] = useState(() => ({ key: ids.join(), ids, fresh: dealt ? ids : [] }));
  if (last.key !== ids.join()) setLast({ key: ids.join(), ids, fresh: ids.filter((id) => !last.ids.includes(id)) });
  const pace = Math.min(GIVES, 700 / Math.max(1, last.fresh.length));

  const middle = (hand.length - 1) / 2;
  const places = hand.map((c, i) => {
    const off = i - middle;
    return { id: c.id, c, z: i, left: edge + i * step, top: LIFT + (scrolls || middle < 1 ? 0 : DROP * (off / middle) ** 2), tilt: scrolls ? 0 : off * Math.min(2.4, 9 / Math.max(1, middle)) };
  });
  const { drawn, send } = useFlying<(typeof places)[number]>(places);
  const list = useScrolls(scrolls, drawn.length > places.length, scrolled);
  const row = (
    <View style={{ width: scrolls ? total + Spacing.lg * 2 : width, height: tall + LIFT }}>
      {drawn.map(({ item, away }) => {
        const { c, left, top, tilt } = item;
        const can = !away && (playable?.includes(c.id) ?? false);
        const value = /^\d$|^\+/.test(c.value) ? c.value : t(`play.value_${c.value}`);
        const at = last.fresh.indexOf(c.id);
        const lies = { x: left + card / 2, y: top + tall / 2 };
        return (
          <HandCard
            key={c.id}
            left={left}
            top={top}
            z={item.z}
            width={card}
            height={tall}
            can={can}
            raised={can || away || c.id === drew || c.id === picking}
            tilt={tilt}
            sideways={scrolls}
            away={away}
            to={to && !asks(c) ? { ...to, turn: tiltOf(c.id) } : undefined}
            shift={scrolls ? scrolled : undefined}
            onThrow={(p) => {
              if (to && !asks(c)) send(item);
              // One that waits is home by the time it is chosen, and sets off from there.
              onPlay(c, { at: p.at, x: left + card / 2 - (scrolls ? scrolled.value : 0), y: top - LIFT + tall / 2 });
            }}
          >
            {(play) => (
              <Arrive from={deck && at >= 0 && !scrolls ? { ...turned({ x: deck.x - lies.x, y: deck.y - lies.y }, -tilt), scale: deck.width / card } : undefined} delay={late + at * pace} faceDown={card}>
                <Pressable
                  onPress={play}
                  accessibilityRole="button"
                  accessibilityLabel={t('play.card_a11y', { value, color: c.color ? t(`play.force_${c.color}`) : '' }).trim()}
                  disabled={!can}
                >
                  <MakaCardView card={c} width={card} dim={playable !== null && !can && !away} />
                </Pressable>
              </Arrive>
            )}
          </HandCard>
        );
      })}
    </View>
  );
  return (
    <View style={[styles.hand, { height: tall + LIFT + Spacing.sm }]}>
      {list ? (
        <ScrollView
          horizontal
          scrollEnabled={scrolls}
          showsHorizontalScrollIndicator={false}
          style={styles.open}
          onScroll={(e) => { scrolled.value = e.nativeEvent.contentOffset.x; }}
          scrollEventThrottle={32}
        >
          {row}
        </ScrollView>
      ) : (
        row
      )}
    </View>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  at: { position: 'absolute' },
  /** A colour is being chosen over it. */
  away: { opacity: 0 },
  side: { width: SIDE, alignItems: 'center', gap: Spacing.sm },
  /** One taken out of it is over the table. */
  open: { overflow: 'visible' },
  sideText: { ...Typography.micro, color: c.soft, textAlign: 'center' },
  event: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 24, alignItems: 'center', justifyContent: 'center' },
  eventText: { ...Typography.callout, color: c.text },
  picker: { alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  pickTitle: { ...Typography.h3, color: c.text },
  fanned: { flexDirection: 'row' },
  setName: { ...Typography.caption, fontWeight: '700', color: c.text },
  pickRow: { flexDirection: 'row', gap: Spacing.xs },
  pick: { alignItems: 'center', gap: Spacing.xs, padding: Spacing.sm, borderRadius: Radii.lg },
  pickName: { ...Typography.micro, color: c.text },
  actions: { height: ACTIONS, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  status: { ...Typography.callout, color: c.soft, flex: 1 },
  statusMine: { ...Typography.bodyStrong, color: c.text },
  hand: { alignItems: 'center', justifyContent: 'flex-start' },
});
