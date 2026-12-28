import { PlayColors } from '@/constants/theme';
import type { MakaColor } from '@/data/api/play';
import { mix } from '@/data/color-math';
import { cellOf, cornerOf, homeSpots, LUDO_END, LUDO_LAP, type Point } from '@/data/play-ludo';

/**
 * The table of Não te irrites, drawn: SVG as text. A cloth spread on the
 * ground, and on it the squares in charcoal, each with its number. The count
 * goes on from square to square, and begins again where a colour comes out.
 *
 * The hand that drew it is made of numbers that are always the same, so the
 * cloth does not change each time it is drawn. All the lines of a kind are one
 * shape: on a phone each shape is a view.
 */

const { cloth: CLOTH, thread: THREAD, fold: FOLD, coal: COAL } = PlayColors.sack;
/** What hangs over the edge of the board, in its units: 150 across. */
export const CLOTH_EDGE = 3;
const QUARTER = 13;
const STAR = 8;

const n2 = (v: number) => +v.toFixed(2);
/** From -1 to 1, the same for the same number. */
const shake = (i: number) => {
  const v = Math.sin(i * 127.1 + 11.7) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

/** A line by hand: it bends a little, and goes past where it should have stopped. */
function stroke(ax: number, ay: number, bx: number, by: number, seed: number, loose: number): string {
  const s = (k: number) => shake(seed * 7 + k) * loose;
  const long = Math.hypot(bx - ax, by - ay) || 1;
  const [ux, uy] = [((bx - ax) / long) * loose, ((by - ay) / long) * loose];
  return `M${n2(ax - ux + s(1) * 0.6)} ${n2(ay - uy + s(2) * 0.6)}Q${n2((ax + bx) / 2 + s(3))} ${n2((ay + by) / 2 + s(4))} ${n2(bx + ux + s(5) * 0.6)} ${n2(by + uy + s(6) * 0.6)}`;
}
const around = (x: number, y: number, w: number, h: number, seed: number, loose: number) =>
  stroke(x, y, x + w, y, seed, loose) + stroke(x + w, y, x + w, y + h, seed + 1, loose) + stroke(x + w, y + h, x, y + h, seed + 2, loose) + stroke(x, y + h, x, y, seed + 3, loose);

/** The ten numbers as a hand writes them, 6 across and 10 tall. */
const DIGITS = [
  'M3 .4C.2 .4 .2 9.7 3 9.7C5.8 9.7 5.8 .4 3 .4',
  'M1.4 2.6L3.8 .5L3.7 9.8',
  'M.8 2.6C1 -.2 5.4 -.2 5.2 2.8C5 5 2 7 .6 9.5L5.7 9.3',
  'M.9 1.4C2.4 -.4 5.2 .4 4.9 2.6C4.7 4.2 3.2 4.6 2.2 4.6C4 4.5 5.6 5.4 5.4 7.3C5.1 9.9 1.8 10 .6 8.2',
  'M3.9 .4L.5 6.6L5.9 6.4M4.3 4L4.1 9.8',
  'M5.2 .5L1.4 .6L1 4.4C3 3.2 5.6 4.2 5.4 6.9C5.2 9.6 2 10.1 .6 8.4',
  'M4.8 .4C2 1.8 .6 4.4 .7 7C.9 10.2 5.2 10.2 5.3 7.2C5.3 4.4 1.9 4.2 .8 6.8',
  'M.6 .7L5.5 .6C4 3.4 2.8 6.4 2.4 9.8M1.6 5.1L4.7 4.9',
  'M3 4.6C.2 3.4 .9 .4 3 .4C5.2 .4 5.8 3.3 3 4.6C-.3 6.2 .4 9.7 3 9.7C5.8 9.7 6.2 6.1 3 4.6',
  'M5.2 3.2C5 6 .9 6 .8 3.2C.7 -.4 5.3 -.4 5.2 3.2C5.2 6 4.6 8.2 2.6 9.8',
];
/** A number, `tall`, its middle at x and y, a little crooked. */
export function handNumber(n: number, x: number, y: number, tall: number, seed = 0): string {
  const k = tall / 10;
  const digits = [...String(n)].map(Number);
  // A 1 is narrow, and the next one comes closer to it.
  const wide = digits.map((d) => (d === 1 ? 4.6 : 7));
  const lean = shake(seed) * 0.09;
  let left = -(wide.reduce((a, b) => a + b, 0) - 1) / 2;
  return digits
    .map((d, i) => {
      const from = left;
      left += wide[i];
      return DIGITS[d].replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a: string, b: string) => {
        const [px, py] = [from + Number(a) - (d === 1 ? 0.8 : 0), Number(b) - 5];
        return `${n2(x + (px - py * lean) * k)} ${n2(y + (py + px * lean) * k)}`;
      });
    })
    .join('');
}

/** What is written on each square: where it is in its count. */
export const countOf = (at: number) => (at > LUDO_LAP ? at - LUDO_LAP : (at % QUARTER) + 1);

const star = ({ x, y }: Point) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (((i * 2) % 5) / 5) * Math.PI * 2 - Math.PI / 2;
    return `${i ? 'L' : 'M'}${n2(x * 10 + 4.3 * Math.cos(a) + shake(i + x) * 0.2)} ${n2(y * 10 + 0.3 + 4.3 * Math.sin(a) + shake(i + y) * 0.2)}`;
  }).join('');

/** A side of the cloth, where the threads have come loose. */
const fringe = Array.from({ length: 4 }, (_, side) =>
  Array.from({ length: 167 }, (_, i) => {
    const [a, out] = [n2(i * 0.9), CLOTH_EDGE * (0.5 + 0.34 * shake(i + side * 170))];
    const b = a + shake(i * 3 + side) * 0.7;
    return side === 0 ? `M${a} 0L${n2(b)} ${n2(-out)}` : side === 1 ? `M${a} 150L${n2(b)} ${n2(150 + out)}` : side === 2 ? `M0 ${a}L${n2(-out)} ${n2(b)}` : `M150 ${a}L${n2(150 + out)} ${n2(b)}`;
  }).join(''),
).join('');
const lines = (gap: number, off: number) => Array.from({ length: Math.floor(150 / gap) }, (_, i) => i * gap + off);
const WEAVE = lines(1.5, 0.7).map((v) => `M0 ${n2(v)}h150M${n2(v)} 0v150`).join('');
/** A thicker thread here and there, as in cotton spun by hand. */
const SLUBS = lines(6, 2.3).map((v, i) => `M${n2(65 + shake(i) * 60)} ${n2(v)}h${n2(9 + 7 * shake(i + 40))}M${n2(v)} ${n2(65 + shake(i + 90) * 60)}v${n2(9 + 7 * shake(i + 130))}`).join('');

const EVERY: { side: number; at: number }[] = [0, 1, 2, 3].flatMap((side) => [
  ...Array.from({ length: QUARTER }, (_, at) => ({ side, at })),
  ...Array.from({ length: LUDO_END - LUDO_LAP - 1 }, (_, i) => ({ side, at: LUDO_LAP + 1 + i })),
]);
const SQUARES = (loose: number, seed: number) => EVERY.map(({ side, at }, i) => {
  const p = cellOf(side, at);
  return around(p.x * 10 - 5, p.y * 10 - 5, 10, 10, i * 4 + seed, loose);
}).join('');
const NUMBERS = EVERY.map(({ side, at }, i) => {
  const p = cellOf(side, at);
  return handNumber(countOf(at), p.x * 10, p.y * 10, at === STAR ? 4 : 5.2, i);
}).join('');
const STARS = [0, 1, 2, 3].map((side) => star(cellOf(side, STAR))).join('');
const CROSS = stroke(60, 60, 90, 90, 901, 0.7) + stroke(90, 60, 60, 90, 902, 0.7) + around(60, 60, 30, 30, 903, 0.5);

/** The cloth from someone's corner. `sides` has the colour of each corner, mine first and on round the table, null where nobody sits. */
export function clothBoard({ sides, pieces, dark }: { sides: readonly (MakaColor | null)[]; pieces: number; dark: boolean }): string {
  // Bright, and not a lamp in a dark room.
  const dim = (c: string) => (dark ? mix(c, COAL, 0.16) : c);
  const [cloth, thread, fold] = [dim(CLOTH), dim(THREAD), dim(FOLD)];
  const dyed = sides.map((f, side) => {
    if (!f) return '';
    // Dye goes into the cloth: it is never as bright as paint.
    const dye = mix(PlayColors.force[f].face, cloth, 0.14);
    const { x, y } = cornerOf(side);
    const own = [0, ...Array.from({ length: LUDO_END - LUDO_LAP - 1 }, (_, i) => LUDO_LAP + 1 + i)].map((at) => cellOf(side, at));
    return (
      `<path d="M${x * 10 + 1.5} ${y * 10 + 1.8}L${x * 10 + 58.4} ${y * 10 + 1.4}L${x * 10 + 58.7} ${y * 10 + 58.5}L${x * 10 + 1.3} ${y * 10 + 58.2}Z" fill="${dye}"/>` +
      `<path d="${own.map((p) => `M${n2(p.x * 10 - 4.6)} ${n2(p.y * 10 - 4.4)}h9.1v8.9h-9.1Z`).join('')}" fill="${mix(dye, cloth, 0.3)}"/>` +
      `<path transform="rotate(${side * 90} 75 75)" d="M75 76.2L61.6 89.3H88.4Z" fill="${dye}"/>`
    );
  });
  const corners = [0, 1, 2, 3].map((side) => around(cornerOf(side).x * 10 + 0.8, cornerOf(side).y * 10 + 0.8, 58.4, 58.4, 700 + side * 4, 0.7)).join('');
  // Where each cap waits, as a hand goes round it: twice, and never closing in the same place.
  const waits = sides
    .flatMap((f, side) => (f ? homeSpots(side, pieces) : []))
    .map((p, i) => {
      const [x, y, r] = [p.x * 10, p.y * 10, 5.9];
      const [from, to] = [3 + shake(i) * 0.5, 2.7 + shake(i) * 0.5];
      return `M${n2(x + r * Math.cos(from))} ${n2(y + r * Math.sin(from))}A${r} ${r} 0 1 0 ${n2(x + r * Math.cos(to + 0.6))} ${n2(y + r * Math.sin(to + 0.6))}`;
    })
    .join('');
  const coal = (d: string, width: number, strong: number) => `<path d="${d}" fill="none" stroke="${COAL}" stroke-opacity="${strong}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const drawn = SQUARES(0.42, 0);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-CLOTH_EDGE} ${-CLOTH_EDGE} ${150 + CLOTH_EDGE * 2} ${150 + CLOTH_EDGE * 2}">` +
    `<path d="${fringe}" fill="none" stroke="${thread}" stroke-width="0.42" stroke-opacity="0.8" stroke-linecap="round"/><path d="M0 0L38 -0.3L75 0.2L118 -0.2L150 0L150.3 42L149.8 90L150 150L104 150.3L60 149.8L0 150L-0.3 96L0.2 50Z" fill="${cloth}"/>${dyed.join('')}` +
    `<path d="${WEAVE}" fill="none" stroke="${thread}" stroke-opacity="0.3" stroke-width="0.32"/><path d="${SLUBS}" fill="none" stroke="${thread}" stroke-opacity="0.3" stroke-width="0.5" stroke-linecap="round"/>` +
    // It was folded in four before it was spread here.
    `<path d="M49.6 0V150M99.6 0V150M0 49.6H150M0 99.6H150" fill="none" stroke="${fold}" stroke-opacity="0.34" stroke-width="0.9"/><path d="M50.7 0V150M100.7 0V150M0 50.7H150M0 100.7H150" fill="none" stroke="${PlayColors.cardPaper}" stroke-opacity="${dark ? 0.1 : 0.26}" stroke-width="0.9"/>` +
    `${coal(corners + CROSS + drawn, 1.5, 0.16)}${coal(corners + CROSS, 0.95, 0.66)}${coal(waits, 0.9, 0.6)}${coal(drawn, 0.72, 0.66)}${coal(SQUARES(0.8, 400), 0.36, 0.42)}` +
    // The cloth shows through the lines, where the charcoal did not reach the bottom of the weave.
    `<path d="${SQUARES(0.6, 800)}" fill="none" stroke="${cloth}" stroke-opacity="0.5" stroke-width="0.26" stroke-dasharray="0.05 1.1 0.3 0.7 0.05 1.9" stroke-linecap="round"/>` +
    `${coal(STARS, 0.5, 0.42)}${coal(NUMBERS, 0.82, 0.86)}</svg>`
  );
}
