import { PlayColors } from '@/constants/theme';
import type { FrenchCard, Suit } from '@/data/api/play';

import { CARD_H, CARD_W } from './cards';

/**
 * The fifty-two cards, drawn like Maka's: SVG as text, 240 by 364, the same in
 * every theme. A large value and its suit in the corner, since a corner is all
 * that shows of a card in a hand, and one thing in the middle. The figures are
 * ours: a young man with a cap, a woman with a headscarf, and a soba.
 */

const D = PlayColors.deck;

export const isRed = (suit: Suit) => suit === 'h' || suit === 'd';
const inkOf = (suit: Suit) => (isRed(suit) ? D.red : D.black);

// Each about 100 across, round the middle.
const SHAPES: Record<Suit, string> = {
  h: 'M0 46 C-52 8 -50 -40 -23 -41 C-10 -41 -3 -33 0 -23 C3 -33 10 -41 23 -41 C50 -40 52 8 0 46 Z',
  d: 'M0 -50 C10 -28 24 -11 39 0 C24 11 10 28 0 50 C-10 28 -24 11 -39 0 C-24 -11 -10 -28 0 -50 Z',
  s: 'M0 -48 C10 -28 46 -10 46 15 C46 35 20 40 8 24 C9 36 13 43 20 48 H-20 C-13 43 -9 36 -8 24 C-20 40 -46 35 -46 15 C-46 -10 -10 -28 0 -48 Z',
  c: 'M0 -47 A22 22 0 0 1 18 -12 A22 22 0 1 1 8 20 C9 34 13 42 20 47 H-20 C-13 42 -9 34 -8 20 A22 22 0 1 1 -18 -12 A22 22 0 0 1 0 -47 Z',
};

const suitAt = (suit: Suit, x: number, y: number, size: number, fill: string) =>
  `<path d="${SHAPES[suit]}" transform="translate(${x} ${y}) scale(${size / 100})" fill="${fill}"/>`;

/** A suit by itself, 100 by 100: the one to follow. */
export const suitMark = (suit: Suit, fill: string = inkOf(suit)): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${suitAt(suit, 50, 50, 92, fill)}</svg>`;

// Drawn rather than written: at the size of a corner the games' face has an A,
// a K and a 3 that nobody reads. Sixty tall; most numbers are lines, the letters and the four are shapes.
const LETTERS: Record<number, readonly [width: number, d: string]> = {
  4: [47, 'M22 0 H39 V35 H47 V48 H39 V60 H24 V48 H0 V36 Z M24 35 V19 L13 35 Z'],
  11: [44, 'M18 0 H44 V38 C44 52 36 60 21 60 C8 60 0 53 0 40 H15 C15 44 17 46 21 46 C26 46 28 43 28 37 V14 H18 Z'],
  12: [54, 'M27 0 C45 0 54 12 54 30 C54 37 52 43 49 48 L57 56 L47 66 L38 57 C35 59 31 60 27 60 C9 60 0 47 0 30 C0 12 9 0 27 0 Z M27 15 C19 15 16 21 16 30 C16 38 19 45 27 45 C35 45 38 38 38 30 C38 21 35 15 27 15 Z'],
  13: [53, 'M0 0 H16 V22 L32 0 H51 L30 28 L53 60 H33 L19 40 L16 44 V60 H0 Z'],
  14: [56, 'M18 0 H38 L56 60 H39.5 L37 50 H19 L16.5 60 H0 Z M22.5 37 H33.5 L28 16 Z'],
};
const SIX = 'M34 7 C17 11 7 24 7 38.5 a14.5 14.5 0 1 0 29 0 a14.5 14.5 0 1 0 -29 0';
const NUMBERS: Record<number, readonly [width: number, d: string]> = {
  2: [42, 'M7 19 C7 3 35 3 35 18.5 C35 30 9 40 7.5 53 H41'],
  3: [42, 'M4 7 H33 L18 25 C40 23 41 53 19 53 C12 53 7 50 4 44'],
  5: [42, 'M37 7 H12 L10 30 C18 21 35 25 35 39 C35 56 11 57 4 46'],
  6: [43, SIX],
  7: [41, 'M1 7 H33 L14 61'],
  8: [42, 'M21 7 a10 10 0 1 0 .01 0 Z M21 27 a13 13 0 1 0 .01 0 Z'],
  10: [60, 'M1 15 L13 8 V60 M41 7 C27 7 27 53 41 53 C55 53 55 7 41 7 Z'],
};
/** A value in the corner, `x` its middle. */
function valueAt(rank: number, x: number, ink: string): string {
  const letter = LETTERS[rank];
  if (letter) return `<path d="${letter[1]}" transform="translate(${x - letter[0] / 2} 21)" fill-rule="evenodd" fill="${ink}"/>`;
  // A nine is a six on its head.
  const [w, d] = NUMBERS[rank === 9 ? 6 : rank];
  const place = rank === 9 ? `translate(${x + w / 2} 81) rotate(180)` : `translate(${x - w / 2} 21)`;
  return `<path d="${d}" transform="${place}" stroke="${ink}" stroke-width="${rank === 10 ? 12.5 : 14}" fill="none"/>`;
}

/** A line of diamonds, the one of the games' cloth, cut out of an ace. */
const diamonds = (x: number, y: number, size: number, fill: string) =>
  `<path d="${[-2, -1, 0, 1, 2].map((i) => `M${x + i * size * 2} ${y - size} l${size * 0.8} ${size} l${-size * 0.8} ${size} l${-size * 0.8} ${-size} Z`).join('')}" fill="${fill}"/>`;

const FACE = (skin: string) =>
  `<path d="M138 236 H170 V284 H138 Z M154 156 C182 156 188 182 186 206 C184 232 170 250 154 250 C138 250 124 232 122 206 C120 182 126 156 154 156 Z" fill="${skin}"/>`;
const eyes = (y: number) => `<path d="M136 ${y} h9 M163 ${y} h9 M147 ${y + 26} q7 5 14 0" stroke="${D.pale}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
/** From one shoulder to the other, and down to the round corners of the ground behind. */
const BODY = 'M84 330 C84 290 110 270 138 268 C142 284 166 284 170 268 C198 270 224 290 224 330 V332 A16 16 0 0 1 208 348 H100 A16 16 0 0 1 84 332 Z';

/** Who is on the card: cap, headscarf, or the soba's own cap and his beard. */
function figure(rank: number, suit: Suit): string {
  const ink = inkOf(suit);
  const ground = `<rect x="84" y="104" width="140" height="244" rx="16" fill="${isRed(suit) ? D.redGround : D.blackGround}"/>`;
  const body = `<path d="${BODY}" fill="${ink}"/>`;
  const chest = suitAt(suit, 154, 318, 38, D.pale);
  if (rank === 11) {
    return (
      ground +
      FACE(D.skin.J) +
      `<path d="M120 196 C114 156 132 142 158 142 C184 142 194 160 188 196 C184 186 180 180 176 176 H132 C126 180 122 188 120 196 Z" fill="${D.hair}"/>` +
      `<path d="M116 172 C112 142 132 126 160 128 C186 130 198 148 194 172 Z" fill="${ink}"/><path d="M112 166 H196 C206 166 212 172 212 180 H112 Z" fill="${D.gold}"/>` +
      eyes(206) + body + `<path d="M136 266 L154 290 L172 266" stroke="${D.gold}" stroke-width="8" fill="none" stroke-linejoin="round"/>` + chest
    );
  }
  if (rank === 12) {
    return (
      ground +
      FACE(D.skin.Q) +
      `<path d="M112 192 C104 148 126 122 156 120 C164 100 190 104 188 122 C208 118 212 142 194 148 C198 162 198 178 196 192 C184 172 170 166 154 166 C138 166 124 172 112 192 Z" fill="${ink}"/>` +
      `<path d="M115 178 C126 158 140 152 154 152 C170 152 184 158 195 178" stroke="${D.gold}" stroke-width="8" fill="none"/>` +
      `<circle cx="119" cy="224" r="8" fill="${D.gold}"/><circle cx="189" cy="224" r="8" fill="${D.gold}"/>` +
      eyes(204) + body + `<path d="M130 270 C134 302 174 302 178 270" stroke="${D.gold}" stroke-width="8" fill="none"/>` + chest
    );
  }
  return (
    ground +
    FACE(D.skin.K) +
    `<path d="M122 206 C126 214 132 220 138 220 C146 214 162 214 170 220 C176 220 182 214 186 206 C188 244 172 262 154 262 C136 262 120 244 122 206 Z" fill="${D.hair}"/>` +
    `<path d="M116 178 L122 128 C140 116 168 116 186 128 L192 178 Z" fill="${ink}"/><path d="M114 170 H194 V184 H114 Z" fill="${D.gold}"/>` +
    diamonds(154, 150, 7, D.gold) +
    `<path d="M136 198 h9 M163 198 h9 M147 230 h14" stroke="${D.pale}" stroke-width="4" stroke-linecap="round" fill="none"/>` +
    body + `<path d="M108 276 L118 348 M200 276 L190 348" stroke="${D.gold}" stroke-width="8" fill="none"/>` + chest
  );
}

/** One of the fifty-two. */
export function frenchCard({ suit, rank }: Pick<FrenchCard, 'suit' | 'rank'>): string {
  const ink = inkOf(suit);
  const middle =
    rank > 10 && rank < 14
      ? figure(rank, suit)
      : rank === 14
        ? suitAt(suit, 142, 226, 184, ink) + diamonds(142, suit === 'h' ? 212 : suit === 'd' ? 226 : 236, 11, D.pale)
        : suitAt(suit, 146, 232, 142, ink);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_W} ${CARD_H}"><rect x="1.5" y="1.5" width="${CARD_W - 3}" height="${CARD_H - 3}" rx="23" fill="${PlayColors.cardPaper}" stroke="${D.edge}" stroke-width="3"/>` +
    valueAt(rank, 44, ink) + suitAt(suit, 44, 122, 50, ink) + middle + '</svg>'
  );
}

const N = PlayColors.donkey;
/** The donkey, 100 by 100, for whoever is left with the cards. */
export const donkey = (): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">` +
  `<path d="M34 38 C18 34 10 16 14 3 C28 6 40 18 42 34 Z M66 38 C82 34 90 16 86 3 C72 6 60 18 58 34 Z" fill="${N.coat}"/>` +
  `<path d="M33 31 C24 27 19 17 20 10 C28 13 35 21 37 30 Z M67 31 C76 27 81 17 80 10 C72 13 65 21 63 30 Z" fill="${N.inner}"/>` +
  `<path d="M50 24 C70 24 77 38 74 54 C72 66 72 72 70 80 C68 92 60 97 50 97 C40 97 32 92 30 80 C28 72 28 66 26 54 C23 38 30 24 50 24 Z" fill="${N.coat}"/>` +
  `<path d="M42 28 C42 18 47 13 52 11 C51 16 58 17 58 28 C58 36 54 42 50 46 C46 42 42 36 42 28 Z" fill="${N.shade}"/>` +
  `<path d="M50 63 C64 63 71 70 70 81 C69 92 60 97 50 97 C40 97 31 92 30 81 C29 70 36 63 50 63 Z" fill="${N.muzzle}"/>` +
  `<circle cx="37" cy="52" r="4.6" fill="${N.line}"/><circle cx="63" cy="52" r="4.6" fill="${N.line}"/>` +
  `<path d="M42 74 v5 M58 74 v5 M42 87 q8 5 16 0" stroke="${N.line}" stroke-width="3.4" stroke-linecap="round" fill="none"/></svg>`;
