import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';

import { TableButton } from '@/components/play/bits';
import { CardHand, handArea } from '@/components/play/card-hand';
import { Flights, TRICK, type Flight } from '@/components/play/card-motion';
import { FrenchCardView } from '@/components/play/french-card';
import type { Let } from '@/components/play/hand-card';
import { namesAt, useOneMove } from '@/components/play/table-moves';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { liesAt, MINE, RoundThem, STATUS, Trick, useTaken } from '@/components/play/trick-table';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { FrenchCard, PlayMove, PlayPerson, SuecaHand, SuecaView } from '@/data/api/play';
import { aroundMe, aroundTable, CARD_TALL, EDGE, sortCards, UNDER } from '@/data/play-cards';
import { pointsIn, suecaSides, suecaWorth } from '@/data/play-sueca';
import type { TableColors } from '@/data/play-theme';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

const HAND = 10;
/** What the count of a hand needs over the row it takes the place of. */
const COUNT = 44;

/** What my cards and the row over them take of a table, for what floats above them. The same for a whole match. */
export const suecaFoot = (width: number, height: number) => STATUS + handArea(width, height, HAND).tall;

/**
 * Sueca: my partner across, the other pair at the sides, the count of each
 * pair in its corner and the trump card near me. After a hand, its count takes
 * the place of my cards. The server sends the cards that may be played.
 */
export function SuecaTable({ view, me, people, turn, over, width, height, face, onMove }: {
  view: SuecaView;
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
  const { personOf, nameOf } = namesAt(people);
  const { seated, mine, pairs } = suecaSides(view, me);
  const { waiting, send } = useOneMove(view.ply, onMove);
  const my = turn === me && !over;
  const free = my && !waiting;
  // Someone who only watches sits where the first of them does, so partners are across for them too.
  const from = seated ? me : view.seats[0].user_id;

  const { taken, leaving, hurry } = useTaken(view.last_trick);
  /** The card I played last, and when it lands. */
  const [lands, setLands] = useState<{ id: number; at: number }>();
  const play = (card: FrenchCard, { at: when }: Let) => {
    if (!free || !view.playable.includes(card.id)) return;
    if (!still) setLands({ id: card.id, at: when + TRICK.flies });
    hurry();
    void send({ type: 'play', card: card.id }, card);
  };

  // ── where things are ──
  const others = aroundMe(view.seats, from);
  const area = handArea(width, height, HAND);
  // Whoever watches has no hand under the table, and the count of one needs the room.
  const foot = over ? 0 : STATUS + (seated ? area.tall : view.phase === 'count' ? COUNT : 0);
  const h = Math.max(0, height - foot);
  const at = aroundTable({ w: width, h, others: others.length, me: true });
  const small = at.tiles[0].w < 72;
  const boxOf = (id: string) => at.tiles[others.findIndex((s) => s.user_id === id)];
  const spotOf = (id: string) => at.trick[id === from ? others.length : others.findIndex((s) => s.user_id === id)] ?? { x: width / 2, y: h / 2 };
  const handOf = (id: string) => {
    const box = boxOf(id);
    return box ? { x: box.x + box.w / 2, y: box.y + box.h / 2, scale: 0.55 }  : { x: width / 2, y: h + STATUS + area.tall / 2, scale: 1 };
  };
  const pile = at.stock.w - 6;
  const dealer = handOf(view.dealer);

  // ── what is in the middle ──
  const [opened] = useState(view.event.seq);
  const ended = over && !view.trick.length ? view.last_trick : undefined;
  const past = taken && !ended ? taken : null;
  const table = ended?.cards ?? view.trick;
  const now = waiting?.card && !table.some((p) => p.card.id === waiting.card?.id) ? [...table, { by: me, card: waiting.card }] : table;
  const winner = past?.winner ?? ended?.winner;
  /** The count waits for the trick that ended the hand. */
  const counted = view.phase === 'count' && !past ? view.result : undefined;

  // ── the deal ──
  const [flights, setFlights] = useState<Flight[]>([]);
  const e = view.event;
  useEffect(() => {
    if (still || e.kind !== 'deal') return;
    setFlights(others.flatMap((s, i) => (s.user_id === view.dealer ? [] : Array.from({ length: 3 }, (_, n) => ({ key: `${e.seq} ${s.user_id} ${n}`, to: at.tiles[i], delay: i * 60 + n * 190 })))));
    const id = setTimeout(() => setFlights([]), 1400);
    return () => clearTimeout(id);
    // Once for each hand, wherever people sit by then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e.seq, e.kind]);

  // ── what is said ──
  const suitOf = (suit: string) => t(`play.suit_${suit}`);
  const lead = view.trick[0]?.card.suit;
  const follows = lead ? view.hand.some((x) => x.suit === lead) : false;
  const title = view.can_back ? t('play.away_you') : my ? t('play.your_turn') : turn ? t('play.turn_of', { name: nameOf(turn) }) : '';
  const line =
    view.can_back ? t('play.away_you_hint')
    : past && !leaving ? took(past, me, nameOf)
    : my ? (!lead ? t('play.lead_any') : follows ? t('play.follow_suit', { suit: suitOf(lead) }) : t('play.any_card', { suit: suitOf(lead) }))
    : said(view, me, nameOf);

  const sideName = (pair: 0 | 1) => (seated ? t(pair === mine ? 'play.us' : 'play.them') : pairs[pair].map(nameOf).join(' + '));
  const theirs = mine === 0 ? 1 : 0;
  // Between the edge and whoever sits at the top.
  const free0 = Math.min(...at.tiles.filter((b) => b.y === 0).map((b) => b.x)) - EDGE * 2;

  return (
    <View style={{ width, height }}>
      <View style={{ width, height: h }}>
        <View style={[styles.top, { left: at.top.x, top: at.top.y, width: at.top.w, height: at.top.h }]} />
        {([mine, theirs] as const).map((pair, i) => (
          <Count key={pair} name={sideName(pair)} points={view.points?.[pair]} games={view.games[pair]} target={view.target} small={small} end={i === 1} style={[styles.at, { top: 0, width: free0 }, i ? { right: EDGE } : { left: EDGE }]} />
        ))}

        {others.map((s, i) => (
          <Animated.View key={s.user_id} layout={LinearTransition.duration(220)} style={[styles.at, { left: at.tiles[i].x, top: at.tiles[i].y }, s.away && styles.away]}>
            {face(personOf(s.user_id), at.tiles[i].w, at.tiles[i].h)}
          </Animated.View>
        ))}

        <Animated.View
          key={`${view.trump_card.id} ${view.played.length}`}
          entering={FadeIn.delay(still ? 0 : 500).duration(260)}
          accessible
          accessibilityLabel={t('play.trump_a11y', { suit: suitOf(view.trump) })}
          style={[styles.trump, { left: at.stock.x - 8, top: at.stock.y, width: at.stock.w + 10, height: at.stock.h }]}
        >
          <FrenchCardView card={view.trump_card} width={pile} />
          <Text style={styles.under} numberOfLines={1} maxFontSizeMultiplier={1.2}>{t('play.trump')}</Text>
        </Animated.View>
        {view.stake > 1 && !over ? (
          <View accessible accessibilityLabel={t('play.stake_a11y', { count: view.stake - 1 })} style={[styles.trump, { left: at.suit.x - 8, top: at.suit.y, width: at.suit.w + 16, height: at.suit.h }]}>
            <Text style={styles.stake} maxFontSizeMultiplier={1.2}>+{view.stake - 1}</Text>
            <Text style={styles.under} numberOfLines={1} maxFontSizeMultiplier={1.2}>{t('play.stake')}</Text>
          </View>
        ) : null}

        {/* With no row of my own under the table, my face takes the free corner. */}
        {over ? <View style={[styles.at, { right: width - at.suit.x - at.suit.w, bottom: h - at.suit.y - at.suit.h }]}>{face(personOf(from), MINE, MINE)}</View> : null}

        <Trick
          now={now} past={past} winner={winner} leaving={leaving} me={me} nameOf={nameOf} width={width} card={at.card} color={c.gold} still={still}
          moves={(card) => view.event.seq !== opened || card.id === waiting?.card?.id}
          spotOf={spotOf} handOf={handOf} lands={lands} to={handOf(winner ?? me)}
        />
        {counted?.shown ? <Shown cards={counted.shown.cards} width={width} card={at.card} middle={h / 2 + at.tiles[0].h / 4} /> : null}
        {past && !leaving && winner !== me ? <RoundThem id={winner} others={others} at={at} color={c.gold} /> : null}
        <Flights list={flights} from={dealer} width={pile} />
      </View>

      {over ? null : counted ? (
        <Animated.View entering={FadeInDown.duration(220)} style={[styles.counted, { height: foot }]}>
          <HandCount hand={counted} mine={mine} seated={seated} names={sideName} shown={counted.shown ? (counted.shown.by === me ? t('play.shown_you') : t('play.shown', { name: nameOf(counted.shown.by) })) : undefined} />
          {view.can_next ? (
            <TableButton tone="main" icon="play-forward" label={t('play.next_hand')} disabled={!!waiting} onPress={() => void send({ type: 'next' })} />
          ) : null}
        </Animated.View>
      ) : (
        <>
          <View style={styles.status}>
            {face(personOf(from), MINE, MINE)}
            <View style={styles.words}>
              <Text style={[styles.title, (my || view.can_back) && styles.titleMine]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} accessibilityLiveRegion="polite">{title}</Text>
              {line ? (
                <Animated.View key={line} entering={FadeInDown.duration(180)}>
                  <Text style={styles.line} numberOfLines={2}>{line}</Text>
                </Animated.View>
              ) : null}
            </View>
            {view.can_back ? <TableButton tone="call" icon="hand-left-outline" label={t('play.back_in')} onPress={() => void onMove({ type: 'back' })} /> : null}
          </View>
          {seated ? (
            view.phase === 'play' ? (
              <CardHand
                key={view.played.length}
                hand={view.hand}
                hidden={waiting?.card?.id}
                playable={my ? (free ? view.playable : []) : null}
                width={width}
                area={area}
                dealt={view.event.kind === 'deal'}
                stock={still ? undefined : { x: dealer.x, y: dealer.y - h - STATUS, width: pile }}
                worth={suecaWorth}
                to={still ? undefined : liesAt(spotOf(me), width, at.card, { card: area.card, top: h + STATUS })}
                onPlay={play}
              />
            ) : (
              <View style={{ height: area.tall }} />
            )
          ) : null}
        </>
      )}
    </View>
  );
}

/** A pair in its corner: the points of this hand, and a dot for each game that ends the match. */
function Count({ name, points, games, target, small, end, style }: { name: string; points?: number; games: number; target: number; small: boolean; end: boolean; style: object }) {
  const styles = useTableStyles(make);
  const sum = points === undefined ? null : <Text style={small ? styles.side : styles.points} maxFontSizeMultiplier={1.2}>{points}</Text>;
  return (
    <View
      accessible
      accessibilityLabel={[name, t('play.games_of', { count: games, of: target }), points === undefined ? '' : t('play.points_n', { count: points })].filter(Boolean).join(', ')}
      style={[style, styles.count, end && styles.countEnd, small && styles.countSmall, small && end && styles.countSmallEnd]}
    >
      <Text style={styles.side} numberOfLines={1} maxFontSizeMultiplier={1.2}>{name}</Text>
      <View style={styles.dots}>
        {Array.from({ length: target }, (_, i) => <View key={i} style={[styles.dot, i < games && styles.dotOn]} />)}
      </View>
      {sum}
    </View>
  );
}

/** The cards nobody could beat, on the table for everyone to see. */
function Shown({ cards: shown, width, card, middle }: { cards: readonly FrenchCard[]; width: number; card: number; middle: number }) {
  const styles = useTableStyles(make);
  const cards = sortCards(shown, suecaWorth);
  const step = Math.min(card * 0.6, (width * 0.55 - card) / Math.max(1, cards.length - 1));
  const total = card + step * (cards.length - 1);
  return (
    <Animated.View entering={FadeIn.duration(220)} style={[styles.shown, { top: middle - (card * CARD_TALL) / 2 }]}>
      <View style={{ width: total, height: card * CARD_TALL }}>
        {cards.map((x, i) => (
          <View key={x.id} style={[styles.at, { left: i * step }]}>
            <FrenchCardView card={x} width={card} />
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

/** What a hand gave: the points of each pair, and the games it is worth. */
function HandCount({ hand, mine, seated, names, shown }: { hand: SuecaHand; mine: 0 | 1; seated: boolean; names: (pair: 0 | 1) => string; shown?: string }) {
  const styles = useTableStyles(make);
  const tie = hand.pair === -1;
  const theirs = mine === 0 ? 1 : 0;
  const title = tie ? t('play.hand_tie') : !seated ? t('play.hand_theirs', { names: names(hand.pair as 0 | 1) }) : hand.pair === mine ? t('play.hand_won') : t('play.hand_lost');
  const line = tie ? t('play.hand_tie_hint') : `${shown ? `${shown}. ` : ''}${hand.pair !== -1 && hand.tricks[hand.pair] === 10 ? `${t('play.all_tricks')} ` : ''}${t(`play.hand_worth_${hand.games === 1 ? 'one' : 'other'}`, { count: hand.games })}`;
  return (
    <View style={styles.result}>
      <View style={styles.words}>
        <Text style={styles.titleMine} accessibilityLiveRegion="polite">{title}</Text>
        <Text style={styles.line} numberOfLines={3}>{line}</Text>
      </View>
      {([mine, theirs] as const).map((pair) => (
        <View key={pair} style={styles.sum} accessible accessibilityLabel={`${names(pair)}: ${t('play.points_n', { count: hand.points[pair] })}`}>
          <Text style={[styles.sumPoints, hand.pair === pair && styles.sumWon]}>{hand.points[pair]}</Text>
          <Text style={styles.sumName} numberOfLines={1}>{names(pair)}</Text>
        </View>
      ))}
    </View>
  );
}

function took(trick: { cards: { card: FrenchCard }[]; winner: string }, me: string, nameOf: (id?: string) => string): string {
  const count = pointsIn(trick.cards);
  const who = trick.winner === me ? t('play.trick_won_you') : t('play.trick_won', { name: nameOf(trick.winner) });
  return count ? `${who}: ${t('play.points_n', { count })}` : who;
}

/** What someone else just did, in a few words. */
function said(view: SuecaView, me: string, nameOf: (id?: string) => string): string {
  const e = view.event;
  const name = nameOf(e.by);
  const mine = e.by === me;
  switch (e.kind) {
    case 'deal':
      return `${mine ? t('play.dealt_you') : t('play.dealt', { name })} ${t('play.trump_is', { suit: t(`play.suit_${view.trump}`) })}`;
    case 'left':
      return t('play.away_of', { name });
    case 'back':
      return mine ? '' : t('play.back_of', { name });
    case 'play':
      return e.auto && !view.seats.find((s) => s.user_id === e.by)?.away ? (mine ? t('play.ev_late_play_you') : t('play.ev_late_play', { name })) : '';
    default:
      return '';
  }
}

const make = (c: TableColors) => StyleSheet.create({
  at: { position: 'absolute' },
  top: { position: 'absolute', borderRadius: 44, backgroundColor: c.quiet },
  away: { opacity: 0.45 },
  trump: { position: 'absolute', alignItems: 'center', justifyContent: 'flex-end' },
  under: { ...Typography.micro, height: UNDER, lineHeight: UNDER, marginTop: 2, textAlign: 'center', color: c.text, fontWeight: '700' },
  stake: { ...Typography.h2, color: c.text, fontVariant: ['tabular-nums'] },
  count: { gap: 3 },
  countEnd: { alignItems: 'flex-end' },
  countSmall: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  countSmallEnd: { flexDirection: 'row-reverse' },
  side: { ...Typography.label, color: c.text },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: c.soft },
  dotOn: { backgroundColor: c.gold, borderColor: c.gold },
  points: { ...Typography.h3, color: c.text, fontVariant: ['tabular-nums'] },
  status: { height: STATUS, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.md },
  words: { flex: 1 },
  title: { ...Typography.callout, color: c.soft },
  titleMine: { ...Typography.bodyStrong, color: c.text },
  line: { ...Typography.caption, color: c.soft },
  shown: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  counted: { paddingHorizontal: Spacing.md, justifyContent: 'center', gap: Spacing.md },
  result: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, borderRadius: Radii.xl, backgroundColor: c.pane },
  sum: { alignItems: 'center', minWidth: 48, maxWidth: 96 },
  sumPoints: { ...Typography.h2, color: c.soft, fontVariant: ['tabular-nums'] },
  sumWon: { color: c.text },
  sumName: { ...Typography.micro, color: c.soft },
});
