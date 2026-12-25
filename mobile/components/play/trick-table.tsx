import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { cardName, HAND_WIDE } from '@/components/play/card-hand';
import { Halo, TRICK, TrickCard } from '@/components/play/card-motion';
import { FrenchCardView } from '@/components/play/french-card';
import type { Lies } from '@/components/play/hand-card';
import { Radii } from '@/constants/theme';
import type { FrenchCard, PlayedCard } from '@/data/api/play';
import type { RoundTable } from '@/data/play-cards';
import { t } from '@/i18n';

/** What the tables where people play tricks have in common: the cards in the middle. */

/** The row between the table and my cards: me, what is going on, and what I can do. */
export const STATUS = 64;
/** My face in it. */
export const MINE = 56;
/** How long a finished trick stays to be looked at. */
const SEEN = 1200;

/** `taker` had to pick the cards up, and nobody won them. */
export type Taken = { cards: PlayedCard[]; winner: string; seq: number; taker?: string };
export type Spot = { x: number; y: number };

/** The trick that just ended stays for a moment, and then goes. One that was over before this screen opened does not come back. */
export function useTaken(last?: Taken): { taken: Taken | null; leaving: boolean; hurry: () => void } {
  const [seen, setSeen] = useState(last?.seq ?? 0);
  const [taken, setTaken] = useState<Taken | null>(null);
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

/** A card lies a little to the side it was played from. */
const tiltAt = (spot: Spot, width: number, card: number) => ((spot.x - width / 2) / card) * 5;

/** Where mine lies, for the hand to bring it there. */
export const liesAt = (spot: Spot, width: number, card: number, hand: { card: number; top: number }): Lies => ({
  x: spot.x - (width - Math.min(width, HAND_WIDE)) / 2,
  y: spot.y - hand.top,
  scale: card / hand.card,
  turn: tiltAt(spot, width, card),
});

/** The cards in the middle: those of the trick that is over, on their way out, and those of the one being played. */
export function Trick({ now, past, winner, leaving, me, nameOf, width, card, color, still, moves, spotOf, handOf, lands, to }: {
  now: readonly PlayedCard[];
  past: Taken | null;
  winner?: string;
  leaving: boolean;
  me: string;
  nameOf: (id?: string) => string;
  /** Of the table, and of a card. */
  width: number;
  card: number;
  /** Round the card that took it. */
  color: string;
  still: boolean;
  /** Whether this card arrives, or was there when the table opened. */
  moves: (card: FrenchCard) => boolean;
  spotOf: (id: string) => Spot;
  /** Where someone's cards leave from: their face, or my hand. */
  handOf: (id: string) => Spot & { scale: number };
  /** The card my hand is bringing, and when it lands. */
  lands?: { id: number; at: number };
  /** Where a trick goes when it is over. */
  to: Spot;
}) {
  const next = !past || leaving ? now : [];
  // Whoever took the table can already be playing one of its cards.
  const old = (past?.cards ?? []).filter((p) => !next.some((n) => n.card.id === p.card.id));
  const middle = [...old.map((p) => ({ ...p, old: true })), ...next.map((p) => ({ ...p, old: false }))];
  return middle.map(({ by, card: c, old }) => {
    const spot = spotOf(by);
    const from = handOf(by);
    return (
      <TrickCard
        // The same card again, from someone else, is not the one that lay there.
        key={`${c.id} ${by}`}
        at={spot}
        width={card}
        from={!still && moves(c) ? { x: from.x - spot.x, y: from.y - spot.y, scale: from.scale } : undefined}
        lands={lands?.id === c.id ? lands.at : undefined}
        to={still ? spot : to}
        leaving={old && leaving}
        ring={(old || !past) && by === winner ? color : undefined}
        tilt={tiltAt(spot, width, card)}
      >
        <View accessible accessibilityLabel={by === me ? t('play.trick_a11y_you', { card: cardName(c) }) : t('play.trick_a11y', { card: cardName(c), name: nameOf(by) })}>
          <FrenchCardView card={c} width={card} />
        </View>
      </TrickCard>
    );
  });
}

/** A ring round one of the others, over their face. */
export function RoundThem({ id, others, at, color, children }: {
  id?: string;
  others: readonly { user_id: string }[];
  at: RoundTable;
  color: string;
  children?: (box: RoundTable['tiles'][number]) => React.ReactNode;
}) {
  const box = at.tiles[others.findIndex((s) => s.user_id === id)];
  if (!box) return null;
  return (
    <Animated.View entering={FadeIn.duration(160)} pointerEvents="none" style={styles.over}>
      <Halo box={box} color={color} radius={Radii.lg} />
      {children?.(box)}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ over: { ...StyleSheet.absoluteFillObject, zIndex: 1500 } });
