import { PlayColors } from '@/constants/theme';
import type { MakaColor } from '@/data/api/play';
import { mix } from '@/data/color-math';
import { cellOf, cornerOf, HOME, homeSpots, LUDO_END, LUDO_LAP } from '@/data/play-ludo';

import { forceShape } from './cards';

/**
 * Ludo, drawn: SVG as text. The board is a thing of its own, like the one of a
 * real game: full colours in the corners of whoever plays, white squares with a
 * firm line between them, and arrows where the way turns. The pieces are four
 * animals, so nobody has to tell pink from yellow to play, and the square each
 * comes out on has the shape its colour has at Maka.
 */

const PAPER = PlayColors.cardPaper;
const INK = PlayColors.violetInk;
const { line: LINE, safe: SAFE } = PlayColors.ludo;

const n2 = (v: number) => +v.toFixed(2);
/** A rounded square as part of a path, so that many of them are one shape. */
const square = (x: number, y: number, s: number, r: number) =>
  `M${x + r} ${y}h${s - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${s - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - s}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - s}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const cells = (at: readonly { x: number; y: number }[]) => at.map((p) => `M${n2(p.x * 10 - 5)} ${n2(p.y * 10 - 5)}h10v10h-10Z`).join('');
/** Nobody is sent home from here. */
const star = ({ x, y }: { x: number; y: number }) =>
  Array.from({ length: 10 }, (_, i) => {
    const [a, r] = [(i / 10) * Math.PI * 2 - Math.PI / 2, i % 2 ? 1.55 : 3.5];
    return `${i ? 'L' : 'M'}${n2(x * 10 + r * Math.cos(a))} ${n2(y * 10 + 0.2 + r * Math.sin(a))}`;
  }).join('') + 'Z';

/** The theme's part: a corner nobody has, the mark on it, and whether the light is out. */
export type LudoLook = { empty: string; mark: string; dark: boolean };

/** The board from someone's corner. `sides` has the colour of each corner, mine first and on round the table, null where nobody sits. */
export function ludoBoard({ sides, pieces, look }: { sides: readonly (MakaColor | null)[]; pieces: number; look: LudoLook }): string {
  const faces = sides.map((f) => (f ? PlayColors.force[f].face : null));
  // Bright, and not a lamp in a dark room.
  const white = look.dark ? mix(PAPER, INK, 0.1) : PAPER;
  const plain: { x: number; y: number }[] = [];
  for (const side of [0, 1, 2, 3]) {
    for (let at = 0; at < 13; at++) if ((at > 0 || !faces[side]) && at !== 8) plain.push(cellOf(side, at));
    if (!faces[side]) for (let at = LUDO_LAP + 1; at < LUDO_END; at++) plain.push(cellOf(side, at));
  }
  const stars = [0, 1, 2, 3].map((side) => cellOf(side, 8));
  const corners = faces.map((face, side) => {
    const [x, y] = [cornerOf(side).x * 10, cornerOf(side).y * 10];
    const seats = face
      ? `<path d="${square(x + 2.6, y + 2.6, HOME.size * 10 - 5.2, 6)}" fill="${mix(face, INK, 0.26)}"/>` +
        homeSpots(side, pieces).map((p) => `<circle cx="${n2(p.x * 10)}" cy="${n2(p.y * 10)}" r="5.6" fill="${mix(face, INK, 0.5)}"/>`).join('')
      : '';
    return `<path d="M${x} ${y}h60v60h-60Z" fill="${face ?? look.empty}"/>${seats}`;
  });
  const own = faces.map((face, side) =>
    face ? `<path d="${cells([0, ...Array.from({ length: LUDO_END - LUDO_LAP - 1 }, (_, i) => LUDO_LAP + 1 + i)].map((at) => cellOf(side, at)))}" fill="${face}"/>` : '',
  );
  const middle = faces.map((face, side) => `<path transform="rotate(${side * 90} 75 75)" d="M75 75L60 90H90Z" fill="${face ?? white}"/>`).join('');
  const signs = [0, 1, 2, 3].map((side) => {
    const { x, y } = cellOf(side, 0);
    const force = sides[side];
    // Where the way goes round the end of an arm into the last stretch, and where it cuts the corner in the middle.
    const arrows =
      `<g transform="rotate(${side * 90} 75 75)" fill="none" stroke="${INK}" stroke-opacity="0.5" stroke-width="0.75" stroke-linecap="round" stroke-linejoin="round">` +
      `<path d="M85 137.5V141.5Q85 146 80 146Q75 146 75 141.5V138M73.2 140.2L75 137.8L76.8 140.2"/>` +
      `<path d="M63.6 93.6L56.4 86.4M59.6 86.2L56.2 86.2L56.2 89.6"/></g>`;
    return arrows + (force ? forceShape(force, x * 10, y * 10, 7, PlayColors.force[force].ink) : '');
  });
  const all = [0, 1, 2, 3].flatMap((side) => [...Array.from({ length: 13 }, (_, at) => cellOf(side, at)), ...Array.from({ length: LUDO_END - LUDO_LAP - 1 }, (_, i) => cellOf(side, LUDO_LAP + 1 + i))]);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150">${corners.join('')}<path d="${cells(plain)}" fill="${white}"/><path d="${cells(stars)}" fill="${look.dark ? mix(SAFE, INK, 0.1) : SAFE}"/>${own.join('')}` +
    `${middle}<path d="${cells(all)}M60 60L90 90M90 60L60 90M60 60h30v30h-30Z" fill="none" stroke="${LINE}" stroke-width="0.7" stroke-linejoin="round"/>` +
    `<path d="${stars.map(star).join('')}" fill="${look.mark}"/>${signs.join('')}</svg>`
  );
}

/** The light in the corner of whoever is up: a bright line round it, over a board `size` across, that comes and goes without the board being drawn again. */
export function litCorner(side: number, size: number) {
  const k = size / 150;
  const { x, y } = cornerOf(side);
  return { left: (x * 10 + 1) * k, top: (y * 10 + 1) * k, width: 58 * k, height: 58 * k, borderRadius: 7.6 * k, borderWidth: Math.max(2.5, 1.6 * k), borderColor: PAPER };
}

/** Who each colour is, from the shoulders up. The line round them keeps them sharp on any square. */
const edge = (width = 4.2) => `stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
const eyes = (x: number, y: number, r = 5) =>
  [50 - x, 50 + x].map((cx) => `<circle cx="${cx}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${cx + r * 0.35}" cy="${y - r * 0.4}" r="${n2(r * 0.36)}" fill="${PAPER}"/>`).join('');
const shine = (x: number, y: number) => `<ellipse cx="${x}" cy="${y}" rx="8.5" ry="4.4" transform="rotate(-32 ${x} ${y})" fill="${PAPER}" fill-opacity="0.6"/>`;
/** The mane is the sun, and has its rays. */
const MANE = `${Array.from({ length: 22 }, (_, i) => {
  const [a, r] = [(i / 22) * Math.PI * 2 - Math.PI / 2, i % 2 ? 32 : 41];
  return `${i ? 'L' : 'M'}${n2(50 + r * Math.cos(a))} ${n2(43 + r * Math.sin(a))}`;
}).join('')}Z`;
const BEASTS: Record<MakaColor, (face: string, deep: string, pale: string) => string> = {
  // A rooster.
  r: (face, deep, pale) =>
    `<path d="M36 22C30 8 42 4 45 13C45 2 57 2 57 13C62 5 72 10 65 23Z" fill="${deep}" ${edge()}/><circle cx="50" cy="45" r="29" fill="${face}" ${edge()}/>` +
    `<path d="M44 60C41 72 49 74 50 66C51 74 59 72 56 60Z" fill="${deep}" ${edge(3)}/><path d="M39 49L50 43L61 49L50 60Z" fill="${PlayColors.gold}" ${edge(3.2)}/>${eyes(13.5, 38, 5.2)}${shine(35, 27)}` +
    `<path d="M26 56Q30 62 36 62M74 56Q70 62 64 62" fill="none" stroke="${pale}" stroke-width="3.4" stroke-linecap="round"/>`,
  // A lion.
  y: (face, deep, pale) =>
    `<path d="${MANE}" fill="${mix(deep, PlayColors.force.r.face, 0.28)}" ${edge()}/><circle cx="50" cy="44" r="25" fill="${face}" ${edge(3.4)}/>` +
    `<ellipse cx="50" cy="55" rx="12.5" ry="9.5" fill="${pale}"/><path d="M44.5 48.5H55.5L50 54.5Z" fill="${INK}"/><path d="M50 54V57.5M42.5 57Q46.5 62.5 50 57.5Q53.5 62.5 57.5 57" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>${eyes(11, 40, 4.6)}${shine(37, 29)}`,
  // An elephant.
  b: (face, deep, pale) =>
    [-1, 1].map((s) => `<g transform="translate(50 0) scale(${s} 1)"><path d="M18 22C34 8 50 20 47 42C45 58 30 64 20 56Z" fill="${face}" ${edge()}/><path d="M25 29C34 21 42 28 40.5 41C39 51 31 54 25 50Z" fill="${pale}"/></g>`).join('') +
    `<path d="M50 14C68 14 74 28 72 42C70.5 54 61 57 59 63C57.5 69 60 72 65 70.5C68 77 60 81 53 79C43 76 45 64 41 57C32 54 28.5 50 28 42C26 28 32 14 50 14Z" fill="${mix(face, PAPER, 0.2)}" ${edge()}/>` +
    `<path d="M45 61H56M46.5 67H55.5" stroke="${deep}" stroke-width="2.6" stroke-linecap="round"/>${eyes(12, 39, 4.8)}${shine(39, 25)}`,
  // A frog.
  g: (face, deep, pale) =>
    `<circle cx="32" cy="24" r="14" fill="${face}" ${edge()}/><circle cx="68" cy="24" r="14" fill="${face}" ${edge()}/><path d="M50 21C71 21 82 34 82 48C82 64 68 74 50 74C32 74 18 64 18 48C18 34 29 21 50 21Z" fill="${face}" ${edge()}/>` +
    `<path d="M26 26Q32 34 40 27L60 27Q68 34 74 26L72 40H28Z" fill="${face}"/><circle cx="32" cy="23" r="8.6" fill="${PAPER}"/><circle cx="68" cy="23" r="8.6" fill="${PAPER}"/><circle cx="33.5" cy="24" r="4.9" fill="${INK}"/><circle cx="66.5" cy="24" r="4.9" fill="${INK}"/>` +
    `<path d="M28 58Q50 72 72 58Q66 70 50 70Q34 70 28 58Z" fill="${pale}"/><path d="M27 50Q50 66 73 50" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/><path d="M46 41V42.5M54 41V42.5" stroke="${deep}" stroke-width="3" stroke-linecap="round"/>${shine(34, 41)}`,
};

/** A piece, 100 by 100: an animal of its colour on a stand, thick enough to pick up. */
export function ludoPiece(force: MakaColor): string {
  const { face } = PlayColors.force[force];
  const [deep, pale] = [mix(face, INK, 0.38), mix(face, PAPER, 0.62)];
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><ellipse cx="50" cy="85" rx="36" ry="13" fill="${INK}" fill-opacity="0.28"/>` +
    `<path d="M18 76V82C18 90 32 95.5 50 95.5S82 90 82 82V76Z" fill="${deep}" ${edge()}/><ellipse cx="50" cy="76" rx="32" ry="12.5" fill="${face}" ${edge()}/><ellipse cx="50" cy="75.4" rx="25" ry="8.6" fill="${pale}" fill-opacity="0.75"/>` +
    `${BEASTS[force](face, deep, pale)}</svg>`
  );
}
/** How far down in its drawing a piece stands, for it to be in the middle of a square. */
export const LUDO_STANDS = 0.74;

const PIPS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};
/** One face of the die, 100 by 100. */
export function dieFace(n: number): string {
  const r = n === 1 ? 11 : 8.2;
  const pips = PIPS[n].map(([x, y]) => `<circle cx="${50 + x * 21}" cy="${46 + y * 21}" r="${r}" fill="${INK}"/>`).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="6" y="10" width="88" height="86" rx="23" fill="${PlayColors.pin.shade}"/>` +
    `<rect x="6" y="3" width="88" height="86" rx="23" fill="${PAPER}"/>${pips}</svg>`
  );
}
