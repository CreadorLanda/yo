import { useMemo } from 'react';
import { View } from 'react-native';

import { Drawing, useDrawingId } from '@/components/play/drawing';
import { CARD_RATIO, makaCard, slip } from '@/components/play/drawings/cards';
import { donkey, frenchCard } from '@/components/play/drawings/deck';
import { drawnCap } from '@/components/play/drawings/irrites';
import { dieFace } from '@/components/play/drawings/ludo';
import { bowlingBall } from '@/components/play/drawings/pins';
import { bottleCap, button4, chessPiece } from '@/components/play/drawings/pieces';
import { van, VAN_TALL } from '@/components/play/drawings/life';
import { pose, type Placed } from '@/components/play/drawings/pose';
import { PlayColors } from '@/constants/theme';
import { CARD_TALL } from '@/data/play-cards';
import { MAKA } from '@/data/play-model';
import type { GameKind } from '@/data/play-theme';
import { withAlpha } from '@/data/theme-model';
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

/** Cards lie flat and throw a little shadow; the other pieces have theirs in the drawing. */
export const lying = (p: Placed) =>
  p.flat ? { borderRadius: p.w * 0.092, boxShadow: CARD_SHADOW } : null;
const CARD_SHADOW = `0 1px 1px ${withAlpha(PlayColors.clothShade, 0.25)}, 0 5px 10px ${withAlpha(PlayColors.clothShade, 0.28)}`;

/** The pieces of a game, lying still, in the middle of a box `w` by `h`. */
export function StillArt({ game, w, h }: { game: GameKind; w: number; h: number }) {
  const id = useDrawingId();
  const letters = useSlipLetters();
  const items = useMemo(() => pose(game, w, h, id, letters), [game, w, h, id, letters]);
  return (
    <View pointerEvents="none" style={{ width: w, height: h }}>
      {items.map((p, i) => (
        <View key={i} style={[placeOf(p), { width: p.w, height: p.h }, lying(p)]}>
          <Drawing svg={p.svg} w={p.w} h={p.h} />
        </View>
      ))}
    </View>
  );
}

/** The one piece that stands for a game where there is no room for more. */
export function GameMark({ game, size }: { game: GameKind; size: number }) {
  const id = useDrawingId();
  const [yes] = useSlipLetters();
  switch (game) {
    case MAKA:
      return <Drawing svg={makaCard('r', '7', id)} w={size / CARD_RATIO} h={size} />;
    case 'burro':
      return <Drawing svg={donkey()} w={size} h={size} />;
    case 'sueca':
      return <Drawing svg={frenchCard({ suit: 'h', rank: 14 })} w={size / CARD_TALL} h={size} />;
    case 'ludo':
      return <Drawing svg={dieFace(5)} w={size} h={size} />;
    case 'irrites':
      return <Drawing svg={drawnCap('r')} w={size} h={size} />;
    case 'chess':
      return <Drawing svg={chessPiece('n', true, id)} w={size} h={size} />;
    case 'checkers':
      return <Drawing svg={bottleCap(true, true)} w={size} h={size} />;
    case 'connect4':
      return <Drawing svg={button4(true)} w={size} h={size} />;
    case 'life':
      return <Drawing svg={van(0, 2, id)} w={size} h={size * VAN_TALL} />;
    case 'bowling':
      return <Drawing svg={bowlingBall(id)} w={size} h={size} />;
    case 'truths':
      return <Drawing svg={slip(yes, true)} w={size / 1.3} h={size} />;
  }
}
