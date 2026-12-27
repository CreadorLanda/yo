import type { FrenchCard, Suit } from '@/data/api/play';

/**
 * Where things lie at a table where people play tricks with a deck of
 * fifty-two: the hand, who sits where, the trick in the middle. Pure, and the
 * same for every such game.
 */

/** A red suit beside a black one, so that two never run together in a hand. */
export const SUITS: readonly Suit[] = ['h', 's', 'd', 'c'];
/** How tall a card is, to one of width. */
export const CARD_TALL = 364 / 240;

/** What beats what in Burro: the ace, then the seven, then the rest as they are. */
export const burroWorth = ({ rank }: Pick<FrenchCard, 'rank'>) => (rank === 14 ? 15 : rank === 7 ? 14 : rank);

/** The hand as people hold it: by suit, the strongest first. `worth` says how strong a card is, its rank unless told. */
export function sortCards(hand: readonly FrenchCard[], worth: (c: FrenchCard) => number = (c) => c.rank): FrenchCard[] {
  return [...hand].sort((a, b) => SUITS.indexOf(a.suit) - SUITS.indexOf(b.suit) || worth(b) - worth(a));
}

/** The least of a card that shows in a hand: its value and its suit, with room for a finger. */
const LEAST = 0.34;
/** What shows of each before a hand goes into two rows. */
const EASY = 0.42;
/** The most, when there is room for all. */
const ROOMY = 0.86;

const fitting = (room: number, card: number, least: number) => Math.max(1, Math.floor((room - card) / (card * least)) + 1);
/** How many cards lie easily in one row. */
export const oneRow = (room: number, card: number) => fitting(room, card, EASY);

export type HandRow = { cards: FrenchCard[]; step: number; total: number };

/**
 * How a sorted hand lies in the room there is: in one row while that is
 * easy, then in two (`rows`), the second over the lower half of the first, and
 * past that it scrolls. The break falls between two suits where it can.
 */
export function handRows(hand: readonly FrenchCard[], { room, card, rows }: { room: number; card: number; rows: number }): { rows: HandRow[]; scrolls: boolean } {
  const most = fitting(room, card, LEAST);
  const lay = (cards: FrenchCard[]): HandRow => {
    if (cards.length <= 1) return { cards, step: card, total: card };
    const step = Math.max(card * LEAST, Math.min(card * ROOMY, (room - card) / (cards.length - 1)));
    return { cards, step, total: card + step * (cards.length - 1) };
  };
  if (rows < 2 || hand.length <= oneRow(room, card)) return { rows: hand.length ? [lay([...hand])] : [], scrolls: hand.length > most };
  // Between two suits, as near the middle as that goes and with both halves fitting; or else in the middle.
  const middle = Math.ceil(hand.length / 2);
  const longest = Math.max(most, middle);
  const breaks = hand
    .flatMap((c, i) => (i > 0 && c.suit !== hand[i - 1].suit && i <= longest && hand.length - i <= longest ? [i] : []))
    .sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle));
  const at = breaks[0] ?? middle;
  return { rows: [lay(hand.slice(0, at)), lay(hand.slice(at))], scrolls: longest > most };
}

/** The others in playing order from the one after me, who sits to my right. Whoever only watches sees everyone. */
export function aroundMe<T extends { user_id: string }>(seats: readonly T[], me: string): T[] {
  const mine = seats.findIndex((s) => s.user_id === me);
  return mine < 0 ? [...seats] : [...seats.slice(mine + 1), ...seats.slice(0, mine)];
}

export type Box = { x: number; y: number; w: number; h: number };
export type RoundTable = {
  /** The faces of the others, from my right round to my left. */
  tiles: Box[];
  /** The top of the table, which the faces sit on the edge of. */
  top: Box;
  /** How wide a card in the trick is, and the middle of each: the others' in the order of the faces, then mine. */
  card: number;
  trick: { x: number; y: number }[];
  /** The pile to draw from, with the number under it. */
  stock: Box;
  /** The suit to follow, with its name under it. */
  suit: Box;
};

export const EDGE = 8;
const GAP = 8;
/** The line of text under the stock and under the suit. */
export const UNDER = 18;

const between = (least: number, v: number, most: number) => Math.max(least, Math.min(most, v));

/**
 * Everyone around a table `w` by `h`: one across; two to the sides; more, the
 * first and the last to the sides and the rest along the top. The stock and
 * the suit have the two corners nearest to me.
 */
export function aroundTable({ w, h, others, me }: { w: number; h: number; others: number; me: boolean }): RoundTable {
  const tops = others === 1 ? 1 : Math.max(0, others - 2);
  const sides = others > 1;
  const tw = Math.floor(between(48, Math.min(w * 0.19, h * 0.24, (w - EDGE * 2 - GAP * (tops - 1)) / Math.max(1, tops)), 132));
  const th = Math.floor(tw * 1.12);
  const pile = between(30, tw * 0.62, 64);
  const corner = { w: Math.ceil(pile + 6), h: Math.ceil(pile * CARD_TALL + 4 + UNDER) };

  const row = tops * tw + (tops - 1) * GAP;
  const fromLeft = (w - row) / 2;
  // On a narrow screen the row over the table reaches the two at the sides, who sit lower then.
  const meets = tops > 0 && fromLeft < EDGE + tw + GAP;
  const lowest = h - corner.h - GAP * 2 - th;
  const side = Math.max(meets ? th + GAP : 0, Math.min(lowest, h * (tops ? 0.42 : 0.34) - th / 2));
  const across = Array.from({ length: tops }, (_, i): Box => ({ x: fromLeft + (tops - 1 - i) * (tw + GAP), y: 0, w: tw, h: th }));
  const tiles: Box[] = sides
    ? [{ x: w - EDGE - tw, y: side, w: tw, h: th }, ...across, { x: EDGE, y: side, w: tw, h: th }]
    : across;

  const inset = EDGE + (sides ? tw * 0.22 : 0);
  const over = tops ? th * 0.5 : 6;
  const top = { x: inset, y: over, w: w - inset * 2, h: h - over };
  const stock = { x: inset + 8, y: h - corner.h - 8, ...corner };
  const suit = { ...stock, x: w - stock.x - corner.w };

  // The trick has what is left between them.
  const left = Math.max(sides ? EDGE + tw + GAP : 0, stock.x + stock.w + 4);
  const [iw, y0] = [w - left * 2, tops ? th + GAP : 8];
  const ih = h - y0 - 8;
  const count = others + (me ? 1 : 0);
  const many = count > 4;
  const card = Math.floor(between(40, Math.min(iw / (many ? 2.6 : 2.3), ih / (CARD_TALL * (many ? 1.95 : 1.8))), 92));
  const tall = card * CARD_TALL;
  const rx = Math.min((iw - card) / 2, card * (many ? 1 : 0.78));
  const ry = Math.min((ih - tall) / 2, tall * (many ? 0.52 : 0.46));
  const middle = { x: w / 2, y: y0 + ih / 2 };
  const around = (degrees: number) => {
    const a = (degrees * Math.PI) / 180;
    return { x: middle.x + Math.cos(a) * rx, y: middle.y + Math.sin(a) * ry };
  };
  // Mine is at the bottom and the rest follow to the right; with nobody there, the others share the whole round.
  const step = 360 / Math.max(2, count);
  const first = me ? 90 - step : 90 - step / 2;
  const trick = Array.from({ length: others }, (_, i) => around(first - i * step));
  if (me) trick.push(around(90));
  return { tiles, top, card, trick, stock, suit };
}
