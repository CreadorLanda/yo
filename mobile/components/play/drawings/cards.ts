import { PlayColors } from '@/constants/theme';
import type { MakaColor } from '@/data/api/play';
import { GAME_FONT } from '@/data/play-font-name';
import type { TableColors } from '@/data/play-theme';

/**
 * The cards, drawn: SVG as text, 240 by 364, sharp at any size. They are the
 * game's own and look the same in every theme; only the back takes the
 * theme's colour.
 *
 * `id` makes the ids inside a drawing its own. In a browser they are shared by
 * the whole page, and two cards with one id cut each other's corners.
 */

export const CARD_W = 240;
export const CARD_H = 364;
/** How tall a card is, to one of width. */
export const CARD_RATIO = CARD_H / CARD_W;

export type Force = MakaColor;
export const FORCES: readonly Force[] = ['r', 'y', 'g', 'b'];
export const MAKA_VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', '+2'] as const;

const PAPER = PlayColors.cardPaper;
const INK = PlayColors.violetInk;

const card = (defs: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CARD_W} ${CARD_H}"><defs>${defs}</defs>${body}</svg>`;
const rounded = (id: string, inset: number, r: number) =>
  `<clipPath id="${id}"><rect x="${inset}" y="${inset}" width="${CARD_W - 2 * inset}" height="${CARD_H - 2 * inset}" rx="${r}"/></clipPath>`;
const sheet = (fill: string) => `<rect width="${CARD_W}" height="${CARD_H}" fill="${fill}"/>`;

const PETALS = [0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="-27" rx="19.5" ry="24" transform="rotate(${a})"/>`).join('');
const RAYS = [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M-8.5 -35 L0 -51 L8.5 -35 Z" transform="rotate(${a})"/>`).join('');
/** A flower, a sun, a leaf and a moon: a force is known by its shape as well as its colour. */
const SHAPES: Record<Force, string> = {
  r: `${PETALS}<circle cx="0" cy="0" r="14"/>`,
  y: `<circle cx="0" cy="0" r="29"/>${RAYS}`,
  g: '<path d="M-44 44 C-58 -12 -14 -50 46 -46 C50 14 12 58 -44 44 Z"/>',
  b: '<path d="M8 -48 A48 48 0 1 0 47 17 A38 38 0 1 1 8 -48 Z"/>',
};
/** The shape of a force, centred on x, y and `size` across. */
export const forceShape = (force: Force, x: number, y: number, size: number, fill: string) =>
  `<g transform="translate(${x} ${force === 'r' ? y + size * 0.03 : y}) scale(${size / 100})" fill="${fill}">${SHAPES[force]}</g>`;

const plus = (x: number, y: number, s: number, fill: string) => {
  const [a, b] = [s / 2, s * 0.19];
  return `<path d="M${x - a} ${y - b} H${x - b} V${y - a} H${x + b} V${y - b} H${x + a} V${y + b} H${x + b} V${y + a} H${x - b} V${y + b} H${x - a} Z" fill="${fill}"/>`;
};
const skip = (x: number, y: number, s: number, fill: string) =>
  `<g transform="translate(${x} ${y}) scale(${s / 100})"><path d="M-40 36 V6 A33 33 0 0 1 26 6 V8" stroke="${fill}" stroke-width="25" fill="none"/><path d="M-6 2 H58 L26 42 Z" fill="${fill}"/></g>`;
const turn = (fill: string) =>
  `<path d="M-42 10 V0 A20 20 0 0 1 -22 -20 H8" stroke="${fill}" stroke-width="22" fill="none"/><path d="M2 -50 V10 L46 -20 Z" fill="${fill}"/>`;
const reverse = (x: number, y: number, s: number, fill: string) =>
  `<g transform="translate(${x} ${y}) scale(${s / 100})">${turn(fill)}<g transform="rotate(180)">${turn(fill)}</g></g>`;

// The face's own zero reads as a letter in the corner of a card, so this one is drawn.
const ZERO =
  'M17 0C28.5 0 34 7.5 34 20S28.5 40 17 40 0 32.5 0 20 5.5 0 17 0Zm0 10.5c-3.4 0-4.6 3.6-4.6 9.5s1.2 9.5 4.6 9.5 4.6-3.6 4.6-9.5-1.2-9.5-4.6-9.5Z';
function numeral(v: string, x: number, y: number, s: number, fill: string, anchor: 'middle' | 'start' = 'middle') {
  if (v === '0') {
    const k = s * 0.0175;
    return `<path transform="translate(${x - (anchor === 'middle' ? 17 * k : 0)} ${y - s * 0.7}) scale(${k})" fill-rule="evenodd" d="${ZERO}" fill="${fill}"/>`;
  }
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${GAME_FONT}" font-size="${s}" fill="${fill}">${v}</text>`;
}

function symbol(v: string, x: number, y: number, s: number, fill: string) {
  if (v === 'skip') return skip(x, y, s * 0.62, fill);
  if (v === 'reverse') return reverse(x, y, s * 0.72, fill);
  if (v === '+2') return plus(x - s * 0.3, y + s * 0.02, s * 0.26, fill) + numeral('2', x + s * 0.15, y + s * 0.295, s * 0.84, fill);
  return numeral(v, x, y + s * 0.352, s, fill);
}

/** All that shows of a card held in a hand. */
function corner(v: string, fill: string) {
  if (v === 'skip') return skip(46, 52, 46, fill);
  if (v === 'reverse') return reverse(46, 52, 48, fill);
  if (v === '+2') return plus(34, 53, 24, fill) + numeral('2', 49, 78, 72, fill, 'start');
  return numeral(v, 46, 79, 80, fill);
}

/** The four forces, a quarter each: whoever plays it names one. */
const choose = () =>
  FORCES.map((f, i) => {
    const [x, y] = [i % 2, i >> 1];
    const { face, ink } = PlayColors.force[f];
    return `<rect x="${x * 120}" y="${y * 182}" width="120" height="182" fill="${face}"/>${forceShape(f, 64 + x * 112, 76 + y * 212, 84, ink)}`;
  }).join('') +
  `<path d="M120 104 L180 182 L120 260 L60 182 Z" fill="${INK}"/><path d="M100 158 H140 L100 206 H140" stroke="${PAPER}" stroke-width="15" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

const STRANDS: readonly [Force, string][] = [
  ['r', 'M-10 118 C66 112 92 128 98 176 C104 232 164 240 176 192 C184 156 138 136 116 170'],
  ['y', 'M250 128 C184 124 170 156 152 202 C134 252 74 244 72 200 C72 160 124 152 136 188'],
  ['g', 'M-10 290 C58 292 94 262 106 222 C118 174 170 150 186 188 C198 224 152 248 130 218'],
  ['b', 'M250 278 C194 280 164 256 138 230 C100 198 74 160 108 142 C140 130 154 166 132 192'],
];
/** The four forces in one knot: the strongest card there is. */
const knot = () =>
  sheet(INK) +
  STRANDS.map(
    ([f, d]) =>
      `<path d="${d}" stroke="${INK}" stroke-width="40" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${PlayColors.force[f].face}" stroke-width="27" fill="none" stroke-linecap="round"/>`,
  ).join('') +
  plus(37, 53, 27, PAPER) +
  numeral('4', 56, 79, 76, PAPER, 'start');

/** A card of Maka. `force` is null for the two that belong to none, `wild` and `+4`. */
export function makaCard(force: Force | null, value: string, id: string): string {
  let face: string;
  if (value === 'wild') face = choose();
  else if (value === '+4') face = knot();
  else {
    const f = force ?? 'r';
    const { face: ground, shape, ink } = PlayColors.force[f];
    face = sheet(ground) + forceShape(f, 152, 224, 292, shape) + symbol(value, 136, 214, 230, ink) + corner(value, ink) + forceShape(f, 46, 110, 34, ink);
  }
  return card(
    rounded(`${id}r`, 0, 24) + rounded(`${id}i`, 9, 16),
    `<g clip-path="url(#${id}r)">${sheet(PAPER)}<g clip-path="url(#${id}i)">${face}</g></g>`,
  );
}

/** The back of every card: Zwo's own cloth, in the theme's colour. */
export function cardBack(c: Pick<TableColors, 'backFrom' | 'backTo' | 'backInk'>, id: string): string {
  const [T, half] = [40, 20];
  const around = [0, 9, 15.5];
  const diamonds = around.map(() => '');
  let corners = '';
  // One path to a colour, not a repeated tile: Android draws a tile once, small, and stretches it.
  for (let y = 0; y < CARD_H; y += T) {
    for (let x = 0; x < CARD_W; x += T) {
      around.forEach((q, i) => {
        diamonds[i] += `M${x + half} ${y + q}L${x + T - q} ${y + half}L${x + half} ${y + T - q}L${x + q} ${y + half}Z`;
      });
      corners += `M${x} ${y}h10l-10 10ZM${x + T} ${y}h-10l10 10ZM${x} ${y + T}h10l-10 -10ZM${x + T} ${y + T}h-10l10 -10Z`;
    }
  }
  const weave =
    sheet(c.backFrom) +
    `<path d="${diamonds[0]}" fill="${c.backTo}"/><path d="${diamonds[1]}" fill="${c.backFrom}"/><path d="${diamonds[2]}${corners}" fill="${c.backInk}"/>`;
  return card(
    rounded(`${id}r`, 0, 22) + rounded(`${id}i`, 13, 12),
    `<g clip-path="url(#${id}r)">${sheet(PAPER)}<g clip-path="url(#${id}i)">${weave}</g>` +
      `<path d="M120 98 L176 182 L120 266 L64 182 Z" fill="${PAPER}"/><path d="M120 116 L164 182 L120 248 L76 182 Z" fill="${INK}"/>` +
      `<path d="M102 162 H138 L102 202 H138" stroke="${PAPER}" stroke-width="13" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`,
  );
}

/** The face's V reads as a U, so where a V matters it is drawn: 60 by 60, as tall as a capital. */
export const LETTER_V = 'M0 0 H23 L30.5 33 L38 0 H60 L42 60 H18 Z';

/** A slip of paper, 60 by 78, with the first letter of what it says is so, or is not. */
export function slip(letter: string, truth: boolean): string {
  const [ground, ink] = truth ? [PAPER, PlayColors.cloth.truths.ground] : [PlayColors.force.r.face, PAPER];
  const mark =
    letter === 'V'
      ? `<path d="${LETTER_V}" transform="translate(12 21) scale(0.6)" fill="${ink}"/>`
      : `<text x="30" y="55" text-anchor="middle" font-family="${GAME_FONT}" font-size="46" fill="${ink}">${letter}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 78"><rect width="60" height="78" rx="6" fill="${ground}"/>${mark}</svg>`;
}
