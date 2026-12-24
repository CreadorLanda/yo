import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { Drawing, useDrawingId } from '@/components/play/drawing';
import { CARD_RATIO, FORCES, forceMark, makaCard } from '@/components/play/drawings/cards';
import { useTable } from '@/components/play/table-theme';
import { PlayColors } from '@/constants/theme';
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

const W = 100;
const H = W * CARD_RATIO;

/**
 * The Z of the logo on the theme's two inks, for a card nobody may see. The id
 * carries the colours: on the web every card shares one page.
 */
function Back({ width }: { width: number }) {
  const c = useTable();
  const id = `back${c.backFrom}${c.backTo}`.replace(/[^a-z0-9]/gi, '');
  return (
    <Svg width={width} height={cardHeight(width)} viewBox={`0 0 ${W} ${H}`}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0.1" stopColor={c.backFrom} />
          <Stop offset="0.95" stopColor={c.backTo} />
        </LinearGradient>
      </Defs>
      <Rect x={1.9} y={1.9} width={W - 3.8} height={H - 3.8} rx={8.3} fill={`url(#${id})`} stroke={PlayColors.cardPaper} strokeWidth={3.8} />
      <Path d={`M33 ${H / 2 - 19} H67 L35 ${H / 2 + 19} H67`} fill="none" stroke={PlayColors.cardPaper} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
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
