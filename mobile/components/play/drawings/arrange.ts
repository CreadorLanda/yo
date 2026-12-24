import { PlayColors } from '@/constants/theme';
import { MAKA } from '@/data/play-model';
import type { ClothId } from '@/data/play-theme';

import { CARD_RATIO, makaCard, slip } from './cards';
import { bottleCap, button4, chessPiece } from './pieces';
import { bowlingBall, bowlingPin, PIN_WIDE } from './pins';

/**
 * A game shown by its own pieces: the art of its fold in the list, of its
 * poster and of its card in a chat. Only where each piece goes; whoever draws
 * them can also make them arrive one by one.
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
export type Square = { x: number; y: number; size: number; fill: string };
export type Arrangement = { items: Placed[]; squares: Square[] };

/** The width the words of a fold take, on the left of its art. */
export const FOLD_WORDS = 172;

/**
 * The art of a fold `w` by `h`, at its bottom right. The cards of Maka run
 * over the edges on purpose. `letters` are those of true and lie in the
 * language of the app; `words` is the room the text needs, which grows with
 * the size of the type.
 */
export function arrange(
  game: ClothId,
  w: number,
  h: number,
  id: string,
  letters: readonly [string, string],
  words = FOLD_WORDS,
): Arrangement {
  const at = (svg: string, size: number, x: number, y: number, r = 0): Placed => ({ svg, w: size, h: size, x, y, r, foot: 0.5 });
  switch (game) {
    case MAKA: {
      const card = Math.min(h * 0.55, (w - words) * 0.48);
      const reach = card * 2.7;
      const hand = [
        makaCard('r', '7', `${id}0`),
        makaCard('g', 'reverse', `${id}1`),
        makaCard('b', '2', `${id}2`),
        makaCard(null, '+4', `${id}3`),
      ];
      return {
        squares: [],
        items: hand.map((svg, i) => {
          const r = (i - (hand.length - 1) / 2) * 9.5;
          const a = (r * Math.PI) / 180;
          return {
            svg,
            w: card,
            h: card * CARD_RATIO,
            x: w - card * 0.98 + Math.sin(a) * reach,
            y: h * 0.72 + reach - Math.cos(a) * reach,
            r,
            foot: 0.5,
          };
        }),
      };
    }
    case 'chess': {
      const u = Math.min(h * 0.4, (w - words - 14) / 3);
      const men = [
        ['k', true],
        ['n', false],
        ['p', true],
      ] as const;
      return {
        squares: men.map((_, i) => ({ x: w - u * (3 - i), y: h - u, size: u, fill: PlayColors.boardPatch[i % 2] })),
        items: men.map(([kind, white], i) => {
          const size = u * (kind === 'p' ? 1.3 : 1.78);
          return { svg: chessPiece(kind, white, `${id}${i}`), w: size, h: size, x: w - u * (2.5 - i), y: h - u * 0.14, r: 0, foot: 0.92 };
        }),
      };
    }
    case 'checkers': {
      const t = Math.min(h * (h < 130 ? 0.37 : 0.48), w * 0.35);
      return {
        squares: [],
        items: [
          at(bottleCap(false, false, `${id}0`), t, w - t * 1.42, h - t * 0.3, -14),
          at(bottleCap(true, false, `${id}1`), t, w - t * 0.5, h - t * 0.42, 8),
          at(bottleCap(true, true, `${id}2`), t * 1.02, w - t * 0.78, h - t * 1.06, -6),
        ],
      };
    }
    case 'connect4': {
      const t = Math.min(h * 0.3, w * 0.245);
      const row = [[2.45, 0.3], [1.42, 0.92], [0.76, 1.82], [0.4, 2.76]];
      return { squares: [], items: row.map(([x, y], i) => at(button4(i !== 1), t, w - t * x, h - t * y, i * 24)) };
    }
    case 'bowling': {
      const u = Math.min(h * 0.74, (w - words - 14) / 1.55);
      const pin = (x: number, s: number): Placed => ({ svg: bowlingPin(), w: u * s * PIN_WIDE, h: u * s, x: w - u * x, y: h - u * 0.1 * s, r: 0, foot: 0.98 });
      // The two behind first: the one in front and the ball lie over them.
      return {
        squares: [],
        items: [pin(0.98, 0.84), pin(0.3, 0.84), pin(0.64, 1), at(bowlingBall(`${id}0`), u * 0.5, w - u * 1.18, h - u * 0.33, -18)],
      };
    }
    case 'truths': {
      const g = Math.min(h * 0.56, w * 0.118);
      const [yes, no] = letters;
      const slips = [[yes, -9], [yes, 2], [no, 12]] as const;
      return {
        squares: [],
        items: slips.map(([letter, r], i) => ({
          svg: slip(letter, i < 2),
          w: g,
          h: g * 1.3,
          x: w - g * 2.1 + i * g * 0.72,
          y: h * 0.56 + (i === 1 ? -5 : 3),
          r,
          foot: 0.5,
        })),
      };
    }
  }
}
