import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Drawing, useDrawingId } from '@/components/play/drawing';
import { CARD_RATIO, cardBack, FORCES, forceMark, makaCard } from '@/components/play/drawings/cards';
import { useTable } from '@/components/play/table-theme';
import type { MakaCard as Card, MakaColor } from '@/data/api/play';

/**
 * The cards of Maka on a table. Each force has a shape of its own (a flower, a
 * sun, a leaf, a moon) as well as a colour: about one man in twelve cannot
 * tell the red card from the green one, and nobody should have to.
 */

export const cardHeight = (width: number) => width * CARD_RATIO;

/** A force on its own: the picker, the one in play. */
export function ForceMark({ force, size }: { force: MakaColor; size: number }) {
  return <Drawing svg={forceMark(force)} w={size} h={size} />;
}

function Face({ card, width }: { card: Card; width: number }) {
  const id = useDrawingId();
  const any = card.value === 'wild' || card.value === '+4';
  return <Drawing svg={makaCard(any ? null : (card.color ?? 'r'), card.value, id)} w={width} h={cardHeight(width)} />;
}

/** A card nobody may see. */
function Back({ width }: { width: number }) {
  const id = useDrawingId();
  const c = useTable();
  return <Drawing svg={cardBack(c.backFrom, c.backTo, id)} w={width} h={cardHeight(width)} />;
}

export const MakaCardView = memo(function MakaCardView({
  card,
  width,
  dim,
}: {
  /** Absent for a card face down. */
  card?: Card;
  width: number;
  dim?: boolean;
}) {
  const { ground } = useTable();
  return (
    <View style={{ width, height: cardHeight(width) }}>
      {card ? <Face card={card} width={width} /> : <Back width={width} />}
      {/* Darkened, not faded: a see-through card shows the one under it. */}
      {dim ? <View style={[StyleSheet.absoluteFill, { borderRadius: width * 0.1, backgroundColor: ground, opacity: 0.5 }]} /> : null}
    </View>
  );
});

export const MAKA_FORCES = FORCES;
