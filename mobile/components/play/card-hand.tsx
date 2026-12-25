import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { Arrive } from '@/components/play/card-motion';
import { FrenchCardView } from '@/components/play/french-card';
import { HandCard, LIFT, useFlying, useScrolls, type Let, type Lies } from '@/components/play/hand-card';
import { Spacing } from '@/constants/theme';
import type { FrenchCard } from '@/data/api/play';
import { CARD_TALL, handRows, oneRow, sortCards } from '@/data/play-cards';
import { t } from '@/i18n';

/** "Rei de copas", for whoever listens instead of looking. */
export const cardName = ({ rank, suit }: Pick<FrenchCard, 'rank' | 'suit'>) =>
  t('play.french_card', { rank: rank > 10 ? t(`play.rank_${rank}`) : String(rank), suit: t(`play.suit_${suit}`) });

/** How much of the row behind shows over the one in front. */
const PEEK = 0.37;
/** Under this there is height for one row of cards only. */
const TWO_ROWS = 520;
/** The widest a hand is. */
export const HAND_WIDE = 760;

const roomIn = (width: number) => Math.min(width, HAND_WIDE) - Spacing.md * 2;

/** What a hand of `cards` takes at the bottom of a table `width` by `height`: one row or two. */
export function handArea(width: number, height: number, cards: number): { card: number; rows: number; tall: number } {
  const card = Math.max(58, Math.min(86, width * 0.185));
  const rows = height >= TWO_ROWS && cards > oneRow(roomIn(width), card) ? 2 : 1;
  return { card, rows, tall: Math.ceil(card * CARD_TALL * (1 + (rows - 1) * PEEK) + LIFT + Spacing.sm) };
}

/** Whether it has to scroll there: nothing can come flying into a hand that does. */
export const handScrolls = (hand: readonly FrenchCard[], width: number, { card, rows }: ReturnType<typeof handArea>) =>
  handRows(hand, { room: roomIn(width), card, rows }).scrolls;

/**
 * My cards, along the bottom: by suit, in two rows when there are many. Those
 * that can be played stand up and the others go into the shade; out of turn
 * all of them are just there. New ones come from the stock, one after the other,
 * or from the table when that is where they lay.
 * One is played with a tap, or taken to the table with the finger.
 */
export function CardHand({ hand, hidden, playable, width, area: { card, rows, tall }, dealt, stock, laid, worth, to, onPlay }: {
  hand: readonly FrenchCard[];
  /** Played and not yet confirmed: already out of the hand. */
  hidden?: number;
  /** Null when it is not my turn: nothing is in the shade then. */
  playable: readonly number[] | null;
  width: number;
  /** What `handArea` gave it. */
  area: ReturnType<typeof handArea>;
  /** They have just been dealt: every one of them is new. */
  dealt: boolean;
  /** Where the stock is, from the top left of the hand. Absent when nothing is to move. */
  stock?: { x: number; y: number; width: number };
  /** How one that was on the table lay there. Nothing for those that come from the stock. */
  laid?: (id: number) => Lies | undefined;
  worth?: (c: FrenchCard) => number;
  /** Where the one I play goes to lie. Absent when nothing is to move. */
  to?: Lies;
  onPlay: (card: FrenchCard, at: Let) => void;
}) {
  const room = roomIn(width);
  const shown = useMemo(() => sortCards(hand.filter((c) => c.id !== hidden), worth), [hand, hidden, worth]);
  const { rows: lines, scrolls } = useMemo(() => handRows(shown, { room, card, rows }), [shown, room, card, rows]);

  // Which came since the last time, in the order they arrive: one that can be
  // played is what ended the drawing, so it is the last.
  const ids = hand.map((c) => c.id);
  const [last, setLast] = useState(() => ({ key: ids.join(), ids, fresh: dealt ? ids : [] }));
  if (last.key !== ids.join()) {
    const fresh = ids.filter((id) => !last.ids.includes(id));
    setLast({ key: ids.join(), ids, fresh: [...fresh].sort((a, b) => Number(playable?.includes(a) ?? false) - Number(playable?.includes(b) ?? false)) });
  }
  const pace = Math.min(130, 900 / Math.max(1, last.fresh.length));

  const front = card * CARD_TALL * PEEK;
  const total = Math.max(card, ...lines.map((r) => r.total));
  // A row that scrolls opens on the first card that can be played.
  const list = useRef<ScrollView>(null);
  const scrolled = useSharedValue(0);
  const first = lines.map((r) => r.cards.findIndex((c) => playable?.includes(c.id)) * r.step).filter((x) => x >= 0);
  const goal = scrolls && first.length ? Math.max(0, Math.min(...first) - card * 0.6) : null;
  useEffect(() => {
    if (goal !== null) list.current?.scrollTo({ x: goal, animated: true });
  }, [goal]);

  /** The hand from side to side, and what is left there beside the cards. */
  const wide = Math.min(width, HAND_WIDE);
  const edge = scrolls ? Spacing.md : (wide - total) / 2;
  const places = lines.flatMap((row, r) =>
    // One row alone lies where the front one does.
    row.cards.map((c, i) => ({ id: c.id, c, z: r * 100 + i, left: edge + (total - row.total) / 2 + i * row.step, top: (lines.length === rows ? r : rows - 1) * front + LIFT })),
  );
  const { drawn, send } = useFlying<(typeof places)[number]>(places);
  const inList = useScrolls(scrolls, drawn.length > places.length, scrolled);
  const body = (
    <View style={{ width: scrolls ? total + Spacing.md * 2 : wide, height: tall }}>
      {drawn.map(({ item, away }) => {
        const { c, left, top } = item;
        const can = !away && (playable?.includes(c.id) ?? false);
        const at = last.fresh.indexOf(c.id);
        const lay = at >= 0 ? laid?.(c.id) : undefined;
        const source = lay ?? (stock && { ...stock, scale: stock.width / card });
        const from =
          source && at >= 0
            ? { x: source.x - (left + card / 2), y: source.y - (top + (card * CARD_TALL) / 2), scale: source.scale }
            : undefined;
        return (
          <HandCard
            key={c.id}
            left={left}
            top={top}
            z={item.z}
            width={card}
            height={card * CARD_TALL}
            can={can}
            raised={can || away}
            sideways={scrolls}
            away={away}
            to={to}
            shift={scrolls ? scrolled : undefined}
            onThrow={(p) => {
              if (to) send(item);
              onPlay(c, p);
            }}
          >
            {(play) => (
              <Arrive from={scrolls ? undefined : from} delay={at * pace} inSight={!!lay} spin={lay?.turn} faceDown={lay ? undefined : card}>
                <Pressable onPress={play} disabled={!can} accessibilityRole="button" aria-disabled={!can} accessibilityLabel={cardName(c)}>
                  <FrenchCardView card={c} width={card} dim={playable !== null && !can && !away} />
                </Pressable>
              </Arrive>
            )}
          </HandCard>
        );
      })}
    </View>
  );
  return (
    <View style={[styles.hand, { width: wide, height: tall }]}>
      {inList ? (
        <ScrollView ref={list} horizontal scrollEnabled={scrolls} showsHorizontalScrollIndicator={false} style={styles.open} onScroll={(e) => { scrolled.value = e.nativeEvent.contentOffset.x; }} scrollEventThrottle={32}>
          {body}
        </ScrollView>
      ) : (
        body
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hand: { alignItems: 'center', alignSelf: 'center' },
  /** One taken out of it is over the table. */
  open: { overflow: 'visible' },
});
