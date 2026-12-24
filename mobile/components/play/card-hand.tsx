import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { Arrive } from '@/components/play/card-motion';
import { FrenchCardView } from '@/components/play/french-card';
import { Spacing } from '@/constants/theme';
import type { FrenchCard } from '@/data/api/play';
import { CARD_TALL, handRows, oneRow, sortCards } from '@/data/play-cards';
import { t } from '@/i18n';

/** "Rei de copas", for whoever listens instead of looking. */
export const cardName = ({ rank, suit }: Pick<FrenchCard, 'rank' | 'suit'>) =>
  t('play.french_card', { rank: rank > 10 ? t(`play.rank_${rank}`) : String(rank), suit: t(`play.suit_${suit}`) });

/** How far a card that can be played stands over the rest. */
const LIFT = 14;
/** How much of the row behind shows over the one in front. */
const PEEK = 0.37;
/** Under this there is height for one row of cards only. */
const TWO_ROWS = 520;
const MOST = 760;

const roomIn = (width: number) => Math.min(width, MOST) - Spacing.md * 2;

/** What a hand of `cards` takes at the bottom of a table `width` by `height`: one row or two. */
export function handArea(width: number, height: number, cards: number): { card: number; rows: number; tall: number } {
  const card = Math.max(58, Math.min(86, width * 0.185));
  const rows = height >= TWO_ROWS && cards > oneRow(roomIn(width), card) ? 2 : 1;
  return { card, rows, tall: Math.ceil(card * CARD_TALL * (1 + (rows - 1) * PEEK) + LIFT + Spacing.sm) };
}

/**
 * My cards, along the bottom: by suit, in two rows when there are many. Those
 * that can be played stand up and the others go into the shade; out of turn
 * all of them are just there. New ones come from the stock, one after the other.
 */
export function CardHand({ hand, hidden, playable, width, area: { card, rows, tall }, dealt, stock, worth, onPlay }: {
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
  worth?: (c: FrenchCard) => number;
  onPlay: (card: FrenchCard) => void;
}) {
  const room = roomIn(width);
  const shown = useMemo(() => sortCards(hand.filter((c) => c.id !== hidden), worth), [hand, hidden, worth]);
  const { rows: laid, scrolls } = useMemo(() => handRows(shown, { room, card, rows }), [shown, room, card, rows]);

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
  const total = Math.max(card, ...laid.map((r) => r.total));
  // A row that scrolls opens on the first card that can be played.
  const list = useRef<ScrollView>(null);
  const first = laid.map((r) => r.cards.findIndex((c) => playable?.includes(c.id)) * r.step).filter((x) => x >= 0);
  const goal = scrolls && first.length ? Math.max(0, Math.min(...first) - card * 0.6) : null;
  useEffect(() => {
    if (goal !== null) list.current?.scrollTo({ x: goal, animated: true });
  }, [goal]);

  const body = (
    <View style={{ width: total, height: tall }}>
      {laid.flatMap((row, r) =>
        row.cards.map((c, i) => {
          const can = playable?.includes(c.id) ?? false;
          const left = (total - row.total) / 2 + i * row.step;
          // One row alone lies where the front one does.
          const top = (laid.length === rows ? r : rows - 1) * front + LIFT;
          const at = last.fresh.indexOf(c.id);
          const from =
            stock && at >= 0
              ? { x: stock.x - ((Math.min(width, MOST) - total) / 2 + left + card / 2), y: stock.y - (top + (card * CARD_TALL) / 2), scale: stock.width / card }
              : undefined;
          return (
            <Animated.View key={c.id} layout={LinearTransition.duration(200)} style={[styles.at, { left, top: can ? top - LIFT : top, zIndex: r * 100 + i }]}>
              <Arrive from={scrolls ? undefined : from} delay={at * pace} faceDown={card}>
                <Pressable onPress={() => onPlay(c)} disabled={!can} accessibilityRole="button" aria-disabled={!can} accessibilityLabel={cardName(c)}>
                  <FrenchCardView card={c} width={card} dim={playable !== null && !can} />
                </Pressable>
              </Arrive>
            </Animated.View>
          );
        }),
      )}
    </View>
  );
  return (
    <View style={[styles.hand, { width: Math.min(width, MOST), height: tall }]}>
      {scrolls ? (
        <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: Spacing.md }}>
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
  at: { position: 'absolute' },
});
