import { memo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Drawing } from '@/components/play/drawing';
import { donkey, frenchCard, suitMark } from '@/components/play/drawings/deck';
import { MakaCardView } from '@/components/play/maka-card';
import { useTable } from '@/components/play/table-theme';
import { PlayColors } from '@/constants/theme';
import type { FrenchCard, Suit } from '@/data/api/play';
import { CARD_TALL } from '@/data/play-cards';

/** The deck of fifty-two on a table. Its back is the one every deck here has. */
export const FrenchCardView = memo(function FrenchCardView({ card, width, dim }: { card: FrenchCard; width: number; dim?: boolean }) {
  const { ground } = useTable();
  return (
    <View style={{ width, height: width * CARD_TALL }}>
      <Drawing svg={frenchCard(card)} w={width} h={width * CARD_TALL} />
      {/* Darkened, not faded: a see-through card shows the one under it. */}
      {dim ? <View style={[StyleSheet.absoluteFill, { borderRadius: width * 0.1, backgroundColor: ground, opacity: 0.5 }]} /> : null}
    </View>
  );
});

export const CardBack = memo(function CardBack({ width }: { width: number }) {
  return <MakaCardView width={width} />;
});

/** A suit by itself, on a piece of card: black on a dark table is no suit. */
export function SuitMark({ suit, size }: { suit: Suit; size: number }) {
  return (
    <View style={[styles.mark, { width: size, height: size, borderRadius: size * 0.26 }]}>
      <Drawing svg={suitMark(suit)} w={size * 0.68} h={size * 0.68} />
    </View>
  );
}

const DONKEY = donkey();
/** Whoever is left with the cards. */
export function Donkey({ size }: { size: number }) {
  return <Drawing svg={DONKEY} w={size} h={size} />;
}

const styles = StyleSheet.create({
  mark: { alignItems: 'center', justifyContent: 'center', backgroundColor: PlayColors.cardPaper },
});
