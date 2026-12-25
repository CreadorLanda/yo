import { PlayColors } from '@/constants/theme';
import type { MakaColor } from '@/data/api/play';
import { mix } from '@/data/color-math';
import { cellOf, cornerOf, HOME, homeSpots, LUDO_END, LUDO_LAP } from '@/data/play-ludo';
import { withAlpha } from '@/data/theme-model';

import { forceShape } from './cards';

/**
 * Ludo, drawn: SVG as text. The board takes the theme's colours, with those of
 * whoever plays only where they mean something: their corner, the square they
 * come out on, their last stretch, and their side of the roof in the middle,
 * which is that of a cubata seen from above. Each colour has the shape it has
 * at Maka, so nobody has to tell pink from yellow to play.
 */

const PAPER = PlayColors.cardPaper;
const INK = PlayColors.violetInk;

/** A rounded square as part of a path, so that many of them are one shape. */
const square = (x: number, y: number, s: number, r: number) =>
  `M${x + r} ${y}h${s - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${s - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - s}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - s}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const GAP = 0.55;
const cells = (at: readonly { x: number; y: number }[]) => at.map((p) => square(+(p.x * 10 - 5 + GAP).toFixed(2), +(p.y * 10 - 5 + GAP).toFixed(2), 10 - 2 * GAP, 2.4)).join('');
/** A small house: nobody is sent home from here. */
const hut = ({ x, y }: { x: number; y: number }) => {
  const [cx, cy] = [x * 10, y * 10];
  return `M${cx - 3.2} ${cy + 0.1}L${cx} ${cy - 3}L${cx + 3.2} ${cy + 0.1}ZM${cx - 2.1} ${cy + 0.7}h4.2v2.3h-1.4v-1.3h-1.4v1.3h-1.4Z`;
};

/** The theme's part: the squares, a corner nobody has, and what is drawn on them. */
export type LudoLook = { cell: string; empty: string; mark: string; dark: boolean };

/** The board from someone's corner. `sides` has the colour of each corner, mine first and on round the table, null where nobody sits. */
export function ludoBoard({ sides, pieces, look }: { sides: readonly (MakaColor | null)[]; pieces: number; look: LudoLook }): string {
  const faces = sides.map((f) => (f ? PlayColors.force[f].face : null));
  const plain: { x: number; y: number }[] = [];
  for (const side of [0, 1, 2, 3]) {
    for (let at = 0; at < 13; at++) if (at > 0 || !faces[side]) plain.push(cellOf(side, at));
    if (!faces[side]) for (let at = LUDO_LAP + 1; at < LUDO_END; at++) plain.push(cellOf(side, at));
  }
  const corners = faces.map((face, side) => {
    const { x, y } = cornerOf(side);
    const fill = face ? withAlpha(face, look.dark ? 0.2 : 0.15) : look.empty;
    const seats = face ? homeSpots(side, pieces).map((p) => `<circle cx="${p.x * 10}" cy="${p.y * 10}" r="5.4" fill="${withAlpha(face, look.dark ? 0.3 : 0.2)}"/>`).join('') : '';
    return `<path d="${square(x * 10 + GAP, y * 10 + GAP, HOME.size * 10 - 2 * GAP, 9)}" fill="${fill}"/>${seats}`;
  });
  const own = faces.map((face, side) =>
    face ? `<path d="${cells([0, ...Array.from({ length: LUDO_END - LUDO_LAP - 1 }, (_, i) => LUDO_LAP + 1 + i)].map((at) => cellOf(side, at)))}" fill="${face}"/>` : '',
  );
  const roof = faces.map((face, side) => {
    const straw = face ? mix(face, INK, 0.3) : look.cell;
    return (
      `<g transform="rotate(${side * 90} 75 75)"><path d="M75 75L61.6 88.4Q60.6 89.4 62.4 89.4H87.6Q89.4 89.4 88.4 88.4Z" fill="${face ?? look.cell}"/>` +
      `<path d="M75 80V88.4M72.4 79.6L68.6 88.4M77.6 79.6L81.4 88.4" stroke="${straw}" stroke-width="0.7" stroke-linecap="round" fill="none"/></g>`
    );
  });
  const huts = [0, 1, 2, 3].map((side) => `<path d="${hut(cellOf(side, 0))}" fill="${sides[side] ? PlayColors.force[sides[side]!].ink : look.mark}"/>`).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 150">${corners.join('')}<path d="${cells(plain)}" fill="${look.cell}"/>${own.join('')}` +
    `${huts}<path d="${[0, 1, 2, 3].map((side) => hut(cellOf(side, 8))).join('')}" fill="${look.mark}"/>` +
    `${roof.join('')}<circle cx="75" cy="75" r="4.2" fill="${INK}"/><circle cx="75" cy="75" r="2.9" fill="${PlayColors.gold}"/></svg>`
  );
}

/**
 * The light in the corner of whoever is up, for a board `size` across. It goes
 * under the board, which lets it through: the turn passes without the whole of
 * it being drawn again.
 */
export function litCorner(side: number, force: MakaColor, size: number, dark: boolean) {
  const k = size / 150;
  const { x, y } = cornerOf(side);
  return {
    left: (x * 10 + GAP) * k,
    top: (y * 10 + GAP) * k,
    width: (HOME.size * 10 - 2 * GAP) * k,
    height: (HOME.size * 10 - 2 * GAP) * k,
    borderRadius: 9 * k,
    backgroundColor: withAlpha(PlayColors.force[force].face, dark ? 0.28 : 0.22),
  };
}

/** A piece, 100 by 100: a round token with its shape on it, thick enough to pick up. */
export function ludoPiece(force: MakaColor): string {
  const { face, ink } = PlayColors.force[force];
  const edge = mix(face, INK, 0.5);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M5 46a45 45 0 0 1 90 0v7a45 45 0 0 1 -90 0Z" fill="${edge}"/>` +
    `<circle cx="50" cy="46" r="41" fill="${PAPER}"/><circle cx="50" cy="46" r="34" fill="${face}"/>${forceShape(force, 50, 46, 46, ink)}</svg>`
  );
}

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
