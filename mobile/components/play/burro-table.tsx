import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';

import { TableButton } from '@/components/play/bits';
import { CardHand, cardName, handArea } from '@/components/play/card-hand';
import { Flights, Halo, TRICK, TrickCard, type Flight } from '@/components/play/card-motion';
import { CardBack, FrenchCardView, SuitMark } from '@/components/play/french-card';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { BurroView, FrenchCard, PlayMove, PlayPerson } from '@/data/api/play';
import { aroundMe, aroundTable, CARD_TALL, UNDER } from '@/data/play-cards';
import { firstName } from '@/data/play-model';
import { whoIs } from '@/data/play-people';
import type { TableColors } from '@/data/play-theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

/** The row between the table and my cards: me, what is going on, and what I can do. */
const STATUS = 64;
const MINE = 56;
/** How long a finished trick stays to be looked at. */
const SEEN = 1200;
/** More backs than this in the air say nothing more. */
const IN_THE_AIR = 5;

/** What my cards and the row over them take of a table, for what floats above them. */
export const burroFoot = (width: number, height: number) => STATUS + handArea(width, height, 52).tall;

/**
 * Burro: the others round the table, each with their card before them, the
 * stock and the suit at the two near corners, and my hand along the bottom.
 * The server sends the moves there are, so nothing here knows the rules.
 */
export function BurroTable({ view, me, people, turn, over, width, height, face, onMove }: {
  view: BurroView;
  me: string;
  people: readonly PlayPerson[];
  turn?: string;
  over: boolean;
  width: number;
  height: number;
  /** Someone's face, at a size. */
  face: (person: PlayPerson, w: number, h: number) => ReactNode;
  /** Resolves false when the server refused it. */
  onMove: (move: PlayMove) => Promise<boolean>;
}) {
  const styles = useTableStyles(make);
  const c = useTable();
  const still = useReduceMotion();
  const mine = turn === me && !over;
  const seat = view.seats.find((s) => s.user_id === me);

  // Whoever leaves keeps their place at the table until the end.
  const personOf = (id: string): PlayPerson => whoIs(id, people);
  const nameOf = (id?: string) => (id ? firstName(personOf(id)) || t('play.someone') : '');

  // One move for each turn: what was sent, until the table answers or moves on.
  const [asked, setAsked] = useState<{ ply: number; card?: FrenchCard } | null>(null);
  // Forgotten once the turn is over: the next game counts its turns from the start again.
  if (asked && asked.ply !== view.ply) setAsked(null);
  const waiting = asked?.ply === view.ply ? asked : null;
  const free = mine && !waiting;
  const send = async (move: PlayMove, card?: FrenchCard) => {
    setAsked({ ply: view.ply, card });
    if (!(await onMove({ ...move, ply: view.ply }))) setAsked(null);
  };

  const { taken, leaving, hurry } = useTaken(view.last_trick);
  const play = (card: FrenchCard) => {
    if (!free || !view.playable.includes(card.id)) return;
    hurry();
    void send({ type: 'play', card: card.id }, card);
  };
  const give = (to: 'left' | 'right') => {
    if (free && view.can_give) void send({ type: 'give', to });
  };

  // ── where things are ──
  const others = aroundMe(view.seats, me);
  // The second row stays once it came, so the table does not go up and down with every card.
  const [most, setMost] = useState(view.hand.length);
  if (view.event.kind === 'deal' ? view.hand.length !== most : view.hand.length > most) setMost(view.hand.length);
  const area = handArea(width, height, most);
  const foot = over ? 0 : STATUS + (seat ? area.tall : 0);
  const h = Math.max(0, height - foot);
  const at = aroundTable({ w: width, h, others: others.length, me: !!seat });
  const spotOf = (id: string) => at.trick[id === me ? others.length : others.findIndex((s) => s.user_id === id)] ?? { x: width / 2, y: h / 2 };
  const pile = at.stock.w - 6;
  const stock = { x: at.stock.x + pile / 2, y: at.stock.y + (pile * CARD_TALL) / 2 };
  /** Where someone's cards leave from: their face, or my hand. */
  const handOf = (id: string) => {
    const box = at.tiles[others.findIndex((s) => s.user_id === id)];
    return box ? { x: box.x + box.w / 2, y: box.y + box.h / 2, scale: 0.55 } : { x: width / 2, y: h + STATUS + area.tall / 2, scale: 1 };
  };

  // ── what is in the middle ──
  const [opened] = useState(view.event.seq);
  // At the end the last trick stays where it is.
  const ended = over && !view.trick.length ? view.last_trick : undefined;
  const now = ended?.cards ?? view.trick;
  const played = waiting?.card && !now.some((p) => p.card.id === waiting.card?.id) ? [...now, { by: me, card: waiting.card }] : now;
  const past = taken && !ended ? taken : null;
  const middle = [...(past?.cards ?? []).map((p) => ({ ...p, old: true })), ...(!past || leaving ? played : []).map((p) => ({ ...p, old: false }))];
  const winner = past?.winner ?? ended?.winner;

  // ── what flies to the others ──
  const [flights, setFlights] = useState<Flight[]>([]);
  const e = view.event;
  useEffect(() => {
    if (still || (e.seq === opened && e.kind !== 'deal')) return;
    const box = (id: string) => at.tiles[others.findIndex((s) => s.user_id === id)];
    const to = (id: string, count: number, from: number, pace: number): Flight[] => {
      const there = box(id);
      return there ? Array.from({ length: Math.min(count, IN_THE_AIR) }, (_, i) => ({ key: `${e.seq} ${id} ${i}`, to: there, delay: from + i * pace })) : [];
    };
    const list = e.kind === 'deal' ? others.flatMap((s, i) => to(s.user_id, 3, i * 60, 190)) : e.count && e.by && e.by !== me ? to(e.by, e.count, 0, 120) : [];
    if (!list.length) return;
    setFlights(list);
    const id = setTimeout(() => setFlights([]), 1400);
    return () => clearTimeout(id);
    // Once for each event, wherever people sit by then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e.seq, e.kind]);

  // ── what is said ──
  const giving = view.phase === 'give' && !over;
  const place = (n: number) => t('play.place_n', { n });
  const title =
    giving && mine ? t('play.give_title')
    : giving ? t('play.give_wait', { name: nameOf(turn) })
    : mine ? t('play.your_turn')
    : t('play.turn_of', { name: nameOf(turn) });
  const suit = view.suit ? t(`play.suit_${view.suit}`) : '';
  const line =
    past && !leaving ? (past.winner === me ? t('play.trick_won_you') : t('play.trick_won', { name: nameOf(past.winner) }))
    : giving && mine ? t('play.give_hint')
    : mine && view.can_draw ? t('play.must_draw', { suit })
    : mine ? (suit ? t('play.follow_suit', { suit }) : t('play.lead_any'))
    : said(view, me, nameOf);

  const draws = free && view.can_draw;
  const seen = people.find((p) => p.user_id === me);
  const drawIt = () => void send({ type: 'draw' });

  return (
    <View style={{ width, height }}>
      <View style={{ width, height: h }}>
        <View style={[styles.top, { left: at.top.x, top: at.top.y, width: at.top.w, height: at.top.h }]} />

        {others.map((s, i) => (
          <Animated.View key={s.user_id} layout={LinearTransition.duration(220)} style={[styles.at, { left: at.tiles[i].x, top: at.tiles[i].y }, s.gone && styles.gone]}>
            {face(personOf(s.user_id), at.tiles[i].w, at.tiles[i].h)}
          </Animated.View>
        ))}

        <Pressable
          onPress={drawIt}
          disabled={!draws}
          hitSlop={8}
          accessibilityRole="button"
          aria-disabled={!draws}
          accessibilityLabel={`${t('play.stock', { count: view.stock })}${draws ? `. ${t('play.draw_card')}` : ''}`}
          style={({ pressed }) => [styles.at, { left: at.stock.x, top: at.stock.y, width: at.stock.w, height: at.stock.h }, pressed && styles.pressed]}
        >
          {view.stock > 0 ? (
            <>
              {view.stock > 1 ? (
                <View style={[styles.at, { left: 4, top: 4 }]}>
                  <CardBack width={pile} />
                </View>
              ) : null}
              <CardBack width={pile} />
            </>
          ) : (
            <View style={[styles.none, { width: pile, height: pile * CARD_TALL }]} />
          )}
          {draws ? <View style={[styles.call, { width: pile + 8, height: pile * CARD_TALL + 8, borderRadius: pile * 0.1 + 4 }]} /> : null}
          <Text style={[styles.under, { width: pile + 6 }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{view.stock}</Text>
        </Pressable>

        {view.suit && !over ? (
          <Animated.View
            key={view.suit}
            entering={FadeIn.duration(180)}
            accessible
            accessibilityLabel={t('play.suit_now', { suit })}
            style={[styles.suit, { left: at.suit.x - 10, top: at.suit.y, width: at.suit.w + 20, height: at.suit.h }]}
          >
            <SuitMark suit={view.suit} size={pile} />
            <Text style={styles.suitName} numberOfLines={1} maxFontSizeMultiplier={1.2}>{suit}</Text>
          </Animated.View>
        ) : null}

        {/* With no row of my own under the table, my face takes the corner the suit left. */}
        {over && seen ? <View style={[styles.at, { right: width - at.suit.x - at.suit.w, bottom: h - at.suit.y - at.suit.h }]}>{face(seen, MINE, MINE)}</View> : null}

        {middle.map(({ by, card, old }) => {
          const spot = spotOf(by);
          const from = handOf(by);
          // What was there when the table opened is only there.
          const moves = !still && (view.event.seq !== opened || card.id === waiting?.card?.id);
          return (
            <TrickCard
              key={card.id}
              at={spot}
              width={at.card}
              from={moves ? { x: from.x - spot.x, y: from.y - spot.y, scale: from.scale } : undefined}
              to={still ? spot : stock}
              leaving={old && leaving}
              ring={(old || !!ended) && by === winner ? c.gold : undefined}
              tilt={((spot.x - width / 2) / at.card) * 5}
            >
              <View accessible accessibilityLabel={by === me ? t('play.trick_a11y_you', { card: cardName(card) }) : t('play.trick_a11y', { card: cardName(card), name: nameOf(by) })}>
                <FrenchCardView card={card} width={at.card} />
              </View>
            </TrickCard>
          );
        })}

        {past && !leaving && winner !== me ? <Around id={past.winner} others={others} at={at} color={c.gold} /> : null}
        {giving && mine
          ? (['left', 'right'] as const).map((side) => <Around key={side} id={view[side]} others={others} at={at} color={c.gold} arrow={side} ink={c.goldInk} />)
          : null}
        <Flights list={flights} from={stock} width={pile} />
      </View>

      {over ? null : (
        <View style={styles.status}>
          {seen ? face(seen, MINE, MINE) : null}
          <View style={styles.words}>
            <Text style={[styles.title, mine && styles.titleMine]} numberOfLines={giving ? 2 : 1} adjustsFontSizeToFit minimumFontScale={0.8} accessibilityLiveRegion="polite">{title}</Text>
            {line ? (
              <Animated.View key={line} entering={FadeInDown.duration(180)}>
                <Text style={styles.line} numberOfLines={2}>{line}</Text>
              </Animated.View>
            ) : null}
          </View>
          {draws ? <TableButton tone="call" icon="add" label={t('play.draw_go')} onPress={drawIt} /> : null}
        </View>
      )}

      {over || !seat ? null : giving && mine ? (
        <Animated.View entering={FadeInDown.duration(220)} style={{ height: area.tall }}>
          <View style={styles.sides}>
            <Side side="left" person={personOf(view.left ?? '')} name={nameOf(view.left)} disabled={!free} onPress={() => give('left')} />
            <Side side="right" person={personOf(view.right ?? '')} name={nameOf(view.right)} disabled={!free} onPress={() => give('right')} />
          </View>
        </Animated.View>
      ) : seat.place ? (
        <View style={[styles.done, { height: area.tall }]}>
          <Ionicons name="trophy" size={26} color={c.win} />
          <Text style={styles.titleMine}>{t('play.out_you', { place: place(seat.place) })}</Text>
          <Text style={styles.line}>{t('play.out_hint')}</Text>
        </View>
      ) : seat.gone ? (
        <View style={[styles.done, { height: area.tall }]}>
          <Ionicons name="time-outline" size={28} color={c.soft} />
          <Text style={styles.titleMine}>{t('play.late_out')}</Text>
          <Text style={styles.line}>{t('play.late_out_hint')}</Text>
        </View>
      ) : (
        <CardHand
          hand={view.hand}
          hidden={waiting?.card?.id}
          playable={mine ? (free ? view.playable : []) : null}
          width={width}
          area={area}
          dealt={view.event.kind === 'deal'}
          stock={still ? undefined : { x: stock.x, y: stock.y - h - STATUS, width: pile }}
          onPlay={play}
        />
      )}
    </View>
  );
}

/** The trick that just ended stays for a moment, and then goes. One that was over before this screen opened does not come back. */
function useTaken(last: BurroView['last_trick']): { taken: NonNullable<BurroView['last_trick']> | null; leaving: boolean; hurry: () => void } {
  const [seen, setSeen] = useState(last?.seq ?? 0);
  const [taken, setTaken] = useState<NonNullable<BurroView['last_trick']> | null>(null);
  const [leaving, setLeaving] = useState(false);
  if ((last?.seq ?? 0) !== seen) {
    setSeen(last?.seq ?? 0);
    setTaken(last ?? null);
    setLeaving(false);
  }
  const seq = taken?.seq;
  useEffect(() => {
    if (seq === undefined) return;
    const go = setTimeout(() => setLeaving(true), SEEN);
    const gone = setTimeout(() => setTaken(null), SEEN + TRICK.leaves);
    return () => {
      clearTimeout(go);
      clearTimeout(gone);
    };
  }, [seq]);
  return { taken, leaving, hurry: () => setLeaving(true) };
}

/** What someone else just did, in a few words. */
function said(view: BurroView, me: string, nameOf: (id?: string) => string): string {
  const e = view.event;
  const by = e.by === me;
  const name = nameOf(e.by);
  switch (e.kind) {
    case 'deal':
      return t('play.ev_deal', { count: view.seats[0]?.cards ?? 0 });
    case 'draw':
      if (e.shuffled) return t('play.ev_shuffled');
      return by ? t('play.ev_draw_you', { count: e.count }) : t('play.ev_draw', { name, count: e.count });
    case 'give':
      if (e.target === me) return t('play.ev_give_you', { name });
      return by ? t('play.ev_give_me', { to: nameOf(e.target) }) : t('play.ev_give', { name, to: nameOf(e.target) });
    case 'left':
      return by ? '' : t('play.ev_left', { name });
    case 'play': {
      const place = view.seats.find((s) => s.user_id === e.by)?.place;
      if (place) return by ? '' : t('play.ev_out', { name, place: t('play.place_n', { n: place }) });
      if (e.auto) return by ? t('play.ev_late_play_you') : t('play.ev_late_play', { name });
      return '';
    }
  }
}

/** A mark round one of the others: who took the trick, or who could be given the lead, with the way to them. */
function Around({ id, others, at, color, arrow, ink }: { id?: string; others: readonly { user_id: string }[]; at: ReturnType<typeof aroundTable>; color: string; arrow?: 'left' | 'right'; ink?: string }) {
  const styles = useTableStyles(make);
  const box = at.tiles[others.findIndex((s) => s.user_id === id)];
  if (!box) return null;
  return (
    <Animated.View entering={FadeIn.duration(160)} pointerEvents="none" style={styles.around}>
      <Halo box={box} color={color} radius={Radii.lg} />
      {arrow ? (
        <View style={[styles.arrow, { left: box.x + box.w / 2 - 15, top: box.y + box.h - 11, backgroundColor: color }]}>
          <Ionicons name={arrow === 'left' ? 'arrow-back' : 'arrow-forward'} size={18} color={ink} />
        </View>
      ) : null}
    </Animated.View>
  );
}

/** One of the two who can be given the lead. */
function Side({ side, person, name, disabled, onPress }: { side: 'left' | 'right'; person: PlayPerson; name: string; disabled: boolean; onPress: () => void }) {
  const styles = useTableStyles(make);
  const c = useTable();
  const arrow = <Ionicons name={side === 'left' ? 'arrow-back' : 'arrow-forward'} size={22} color={c.goldInk} />;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      aria-disabled={disabled}
      accessibilityLabel={t('play.give_a11y', { name, side: t(`play.${side}_side`) })}
      style={({ pressed }) => [styles.side, pressed && styles.pressed]}
    >
      {side === 'left' ? arrow : null}
      <View style={styles.who}>
        <Avatar uri={person.avatar} id={person.user_id} username={person.username} size={36} />
        <Text style={styles.sideName} numberOfLines={1}>{name}</Text>
        <Text style={styles.sideWord} numberOfLines={1}>{t(`play.give_${side}`)}</Text>
      </View>
      {side === 'right' ? arrow : null}
    </Pressable>
  );
}

const make = (c: TableColors) => StyleSheet.create({
  at: { position: 'absolute' },
  top: { position: 'absolute', borderRadius: 44, backgroundColor: c.quiet },
  gone: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  none: { borderRadius: Radii.sm, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.line },
  call: { position: 'absolute', left: -4, top: -4, borderWidth: 4, borderColor: c.gold },
  under: { ...Typography.micro, position: 'absolute', bottom: 0, height: UNDER, lineHeight: UNDER, textAlign: 'center', color: c.soft, fontVariant: ['tabular-nums'] },
  suit: { position: 'absolute', alignItems: 'center', justifyContent: 'flex-end' },
  suitName: { ...Typography.micro, height: UNDER, lineHeight: UNDER, marginTop: 4, textAlign: 'center', color: c.text, fontWeight: '700' },
  around: { ...StyleSheet.absoluteFillObject, zIndex: 1500 },
  arrow: { position: 'absolute', width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  status: { height: STATUS, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.md },
  words: { flex: 1 },
  title: { ...Typography.callout, color: c.soft },
  titleMine: { ...Typography.bodyStrong, color: c.text },
  line: { ...Typography.caption, color: c.soft },
  sides: { flexDirection: 'row', gap: Spacing.md, paddingHorizontal: Spacing.md, paddingTop: Spacing.sm, justifyContent: 'center' },
  side: { flex: 1, maxWidth: 320, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radii.xl, backgroundColor: c.gold },
  who: { flex: 1, alignItems: 'center' },
  sideName: { ...Typography.bodyStrong, color: c.goldInk },
  sideWord: { ...Typography.caption, color: c.goldInk },
  done: { alignItems: 'center', justifyContent: 'center', gap: Spacing.xs },
});
