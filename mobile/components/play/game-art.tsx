import { useMemo } from 'react';
import { View } from 'react-native';

import { Drawing, useDrawingId } from '@/components/play/drawing';
import { fitted, type Placed } from '@/components/play/drawings/arrange';
import { CARD_RATIO, makaCard, slip } from '@/components/play/drawings/cards';
import { bottleCap, button4, chessPiece } from '@/components/play/drawings/pieces';
import type { ClothId } from '@/data/play-theme';
import { t } from '@/i18n';

/**
 * What a game looks like: its own pieces, arranged. The same drawings as in
 * the games, so what someone taps is what they get.
 */

/** The first letters of what is so and what is not, for the slips of two truths and a lie. */
export function useSlipLetters(): readonly [string, string] {
  const [yes, no] = [t('game.tt_truth')[0], t('game.tt_lie')[0]];
  return useMemo(() => [yes, no] as const, [yes, no]);
}

/** Where a piece of an arrangement goes, inside what holds it. */
export const placeOf = (p: Placed) =>
  ({
    position: 'absolute',
    left: p.x - p.w / 2,
    top: p.y - p.h * p.foot,
    transformOrigin: `50% ${p.foot * 100}%`,
    transform: [{ rotate: `${p.r}deg` }],
  }) as const;

export function GameArt({ game, size }: { game: ClothId; size: number }) {
  const id = useDrawingId();
  const letters = useSlipLetters();
  const w = game === 'maka' || game === 'truths' ? size * 1.3 : size;
  const { items, squares } = useMemo(() => fitted(game, w, size, id, letters), [game, w, size, id, letters]);
  return (
    <View pointerEvents="none" style={{ width: w, height: size }}>
      {squares.map((s) => (
        <View key={s.x} style={{ position: 'absolute', left: s.x, top: s.y, width: s.size, height: s.size, backgroundColor: s.fill }} />
      ))}
      {items.map((p, i) => (
        <Drawing key={i} svg={p.svg} w={p.w} h={p.h} style={placeOf(p)} />
      ))}
    </View>
  );
}

/** The one piece that stands for a game where there is no room for more. */
export function GameMark({ game, size }: { game: ClothId; size: number }) {
  const id = useDrawingId();
  const [yes] = useSlipLetters();
  switch (game) {
    case 'maka':
      return <Drawing svg={makaCard('r', '7', id)} w={size / CARD_RATIO} h={size} />;
    case 'chess':
      return <Drawing svg={chessPiece('n', true, id)} w={size} h={size} />;
    case 'checkers':
      return <Drawing svg={bottleCap(true, true, id)} w={size} h={size} />;
    case 'connect4':
      return <Drawing svg={button4(true)} w={size} h={size} />;
    case 'truths':
      return <Drawing svg={slip(yes, true)} w={size / 1.3} h={size} />;
  }
}
