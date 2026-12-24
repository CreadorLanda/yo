import { MAKA } from '@/data/play-model';
import type { GameKind } from '@/data/play-theme';

import { CARD_RATIO, makaCard, slip } from './cards';
import { shell, van, VAN_TALL } from './life';
import { bottleCap, button4, chessPiece } from './pieces';
import { bowlingBall, bowlingPin, PIN_WIDE } from './pins';

/**
 * A game shown by its own pieces: few, large, and alone in the middle of what
 * holds them. Only where each piece goes; whoever draws them can also make
 * them arrive one by one.
 */

export type Placed = {
  svg: string;
  w: number;
  h: number;
  /** Where the piece's middle is across, and its `foot` down; it turns `r` degrees about that point. */
  x: number;
  y: number;
  r: number;
  foot: number;
};

/** The pieces of a game in the middle of a box `w` by `h`. `letters` are those of true and of lie in the language of the app. */
export function pose(game: GameKind, w: number, h: number, id: string, letters: readonly [string, string]): Placed[] {
  // How wide they lie for one of height, so that the narrower side decides.
  const fit = (wide: number) => Math.min(h, w / wide);
  const [cx, cy] = [w / 2, h / 2];
  const at = (svg: string, size: number, x: number, y: number, r = 0): Placed => ({ svg, w: size, h: size, x, y, r, foot: 0.5 });
  switch (game) {
    case MAKA: {
      const u = fit(1.12);
      const card = u * 0.54;
      const reach = card * 2;
      return [makaCard('r', '7', `${id}0`), makaCard('g', 'reverse', `${id}1`), makaCard('b', '2', `${id}2`)].map((svg, i) => {
        const r = (i - 1) * 11;
        const a = (r * Math.PI) / 180;
        return { svg, w: card, h: card * CARD_RATIO, x: cx + Math.sin(a) * reach, y: cy - u * 0.02 + reach - Math.cos(a) * reach, r, foot: 0.5 };
      });
    }
    case 'chess': {
      // The soba and his palanca.
      const u = fit(1.5);
      const man = (kind: 'k' | 'n', x: number): Placed => ({ svg: chessPiece(kind, true, `${id}${kind}`), w: u, h: u, x: cx + u * x, y: cy + u * 0.44, r: 0, foot: 0.94 });
      return [man('k', -0.25), man('n', 0.25)];
    }
    case 'checkers': {
      const u = fit(1.42);
      return [at(bottleCap(false, false), u * 0.78, cx + u * 0.31, cy + u * 0.09, 10), at(bottleCap(true, true), u * 0.78, cx - u * 0.31, cy - u * 0.09, -8)];
    }
    case 'connect4': {
      // Four in a line, going up.
      const u = fit(1.72);
      return [0, 1, 2, 3].map((i) => at(button4(true), u * 0.46, cx + u * (i - 1.5) * 0.42, cy - u * (i - 1.5) * 0.16, i * 24));
    }
    case 'life': {
      // A family on the road, and a shell of money.
      const u = fit(1.42);
      const w = u * 1.36;
      return [{ svg: van(0, 3, `${id}0`), w, h: w * VAN_TALL, x: cx, y: cy - u * 0.05, r: 0, foot: 0.5 }, at(shell(`${id}1`), u * 0.4, cx + u * 0.48, cy + u * 0.28, 14)];
    }
    case 'bowling': {
      const u = fit(1.02);
      return [
        { svg: bowlingPin(), w: u * 0.96 * PIN_WIDE, h: u * 0.96, x: cx + u * 0.24, y: cy + u * 0.48, r: 0, foot: 1 },
        at(bowlingBall(`${id}0`), u * 0.56, cx - u * 0.13, cy + u * 0.2, -18),
      ];
    }
    case 'truths': {
      const u = fit(1.3);
      const [yes, no] = letters;
      const lie = (letter: string, truth: boolean, x: number, r: number): Placed => ({ svg: slip(letter, truth), w: u * 0.6, h: u * 0.78, x: cx + u * x, y: cy, r, foot: 0.5 });
      return [lie(yes, true, -0.25, -9), lie(no, false, 0.25, 9)];
    }
  }
}
