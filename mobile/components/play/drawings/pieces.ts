import { PlayColors } from '@/constants/theme';
import { mix } from '@/data/color-math';

/**
 * The pieces, drawn: SVG as text, 100 by 100. The chess set is flat and cut
 * out like the cards; the king is a soba and the knight a palanca negra. The
 * checkers are bottle caps, as played in the street, and 4 in a row is played
 * with buttons.
 */

const piece = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${body}</svg>`;

export type ChessKind = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';
type Side = Record<keyof (typeof PlayColors.chessmen)['white'], string>;

const FOOT = 'M26 92 C24 92 22.5 90.5 22.5 88.5 V85 C22.5 82 25 80 28 80 H72 C75 80 77.5 82 77.5 85 V88.5 C77.5 90.5 76 92 74 92 Z';
const band = (x: number, y: number, w: number, fill: string, h = 6.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h === 6.5 ? 3.2 : h / 2}" fill="${fill}"/>`;
const teeth = (x: number, step: number, y: number, dx: number, dy: number, fill: string) =>
  [0, 1, 2, 3].map((i) => `<path d="M${x + i * step} ${y} l${dx} ${-dy} l${dx} ${dy} Z" fill="${fill}"/>`).join('');

/** `body` takes the outline and the shaded half; `over` goes on top, `behind` under. */
const CHESSMEN: Record<ChessKind, { body: string; over: (c: Side) => string; behind?: (c: Side) => string }> = {
  p: {
    body: `${FOOT} M36 80 C41 72 43 65 43.5 57 H56.5 C57 65 59 72 64 80 Z M50 26 A15.5 15.5 0 1 1 49.9 26 Z`,
    over: (c) => band(37, 55, 26, c.trim),
  },
  r: {
    body: `${FOOT} M30 80 C34 72 35 62 35 47 H65 C65 62 66 72 70 80 Z M27 24 H38 L43 33 H45.5 L45.5 24 H54.5 V33 H57 L62 24 H73 V38 L67 48 H33 L27 38 Z`,
    over: (c) => band(31.5, 45, 37, c.trim) + teeth(36.5, 6.75, 70, 3.4, 10, c.thread),
  },
  b: {
    body: `${FOOT} M34 80 C40 73 42.5 67 43.5 60 H56.5 C57.5 67 60 73 66 80 Z M50 17 C60 25 67 34 67 43 C67 52 60 59 50 59 C40 59 33 52 33 43 C33 34 40 25 50 17 Z`,
    over: (c) =>
      `<path d="M58 28 L50 43" stroke="${c.notch}" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="15" r="5.5" fill="${c.trim}"/>${band(36.5, 57, 27, c.trim)}`,
  },
  n: {
    body: `${FOOT} M34 80 C35 71 40 66 43 59 C39 58 35 58 31 60.5 C27 63 22 61.5 20.5 58 C19 54.5 20.5 51.5 24 48.5 L37 36.5 C40 31.5 46 27.5 53 28.5 C64 30 70 41 70 54 C70 65 68 72 70 80 Z`,
    // The long horns of the palanca, swept back.
    behind: (c) =>
      [
        ['M49 33 C51 15 66 6 86 13', 6.5],
        ['M55 33 C58 21 69 14 84 21', 5],
      ]
        .map(
          ([d, w]) =>
            `<path d="${d}" stroke="${c.line}" stroke-width="${Number(w) + 5}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${c.trim}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`,
        )
        .join(''),
    over: (c) =>
      `<path d="M58.5 31 C67 36 71 45 70.5 56 C70 63 69 68 69 73 C64 66 66 58 64 50 C62.5 43 60 37 58.5 31 Z" fill="${c.thread}"/>` +
      `<path d="M40.5 39 L27.5 52" stroke="${c.blaze}" stroke-width="4" stroke-linecap="round"/><circle cx="45" cy="42" r="2.7" fill="${c.eye}"/>` +
      `<path d="M50 30 C53 24 60 23 64 26 C62 32 57 35 52 35 Z" fill="${c.body}" stroke="${c.line}" stroke-width="2.5" stroke-linejoin="round"/>`,
  },
  q: {
    body: `${FOOT} M31 80 C38 73 41.5 69 43 64 H57 C58.5 69 62 73 69 80 Z M50 13 C66 13 75 23 75 35 C75 45 67 51 58 52.5 H42 C33 51 25 45 25 35 C25 23 34 13 50 13 Z M42.5 48 H57.5 V66 H42.5 Z`,
    over: (c) =>
      [-3, -2, -1, 0, 1, 2, 3]
        .map((i) => `<circle cx="${(50 + Math.sin(i * 0.46) * 25.5).toFixed(2)}" cy="${(35.5 - Math.cos(i * 0.46) * 22.5).toFixed(2)}" r="4" fill="${c.trim}"/>`)
        .join('') +
      `<path d="M39 42 C39 35 61 35 61 42 V45 C61 53 57 57 50 57 C43 57 39 53 39 45 Z" fill="${c.skin}"/><path d="M38 44 C39 34 61 34 62 44 C56 39.5 44 39.5 38 44 Z" fill="${c.trim}"/>` +
      band(40.5, 57, 19, c.thread, 4.2) +
      band(39.5, 62, 21, c.trim, 4.2) +
      band(38.5, 67, 23, c.thread, 4.2),
  },
  k: {
    body: `${FOOT} M29 80 C36 74 40 70 41 65 H59 C60 70 64 74 71 80 Z M29.5 15 C37 12 63 12 70.5 15 L64.5 39 H35.5 Z M38 38 H62 V52 C62 60 57 65 50 65 C43 65 38 60 38 52 Z`,
    over: (c) =>
      `<path d="M39 40 H61 V50 C55 45.5 45 45.5 39 50 Z" fill="${c.skin}"/><path d="M34.3 34 H65.7 L64.5 40.5 H35.5 Z" fill="${c.trim}"/>` +
      `<path d="M29.5 15 C37 12 63 12 70.5 15 L69.3 19.5 C61 16.5 39 16.5 30.7 19.5 Z" fill="${c.trim}"/>` +
      teeth(34.5, 7.75, 32.5, 3.9, 11.5, c.thread) +
      `<path d="M50 2.5 L55.5 9 L50 15 L44.5 9 Z" fill="${c.trim}" stroke="${c.line}" stroke-width="2.2" stroke-linejoin="round"/>${band(36, 65, 28, c.trim)}`,
  },
};

export function chessPiece(kind: ChessKind, white: boolean, id: string): string {
  const c = PlayColors.chessmen[white ? 'white' : 'black'];
  const { body, over, behind } = CHESSMEN[kind];
  return piece(
    `<defs><clipPath id="${id}"><path d="${body}"/></clipPath></defs>${behind?.(c) ?? ''}` +
      `<path d="${body}" fill="${c.line}" stroke="${c.line}" stroke-width="5.5" stroke-linejoin="round"/><path d="${body}" fill="${c.body}"/>` +
      `<g clip-path="url(#${id})"><path d="M56 0 H100 V100 H56 C61 70 61 30 56 0 Z" fill="${c.shade}"/></g>${over(c)}`,
  );
}

// A crown cap has twenty-one teeth; each is two faces, the ones to the light
// paler, in a few tones: a board of caps drawn face by face is too much to draw.
const TEETH = 21;
const TONES = 5;
const LIGHT = -Math.PI / 4;
const polar = (a: number, r: number) => `${(50 + Math.sin(a) * r).toFixed(2)} ${(50 - Math.cos(a) * r).toFixed(2)}`;
function skirt({ lit, dim }: { lit: string; dim: string }) {
  const step = (Math.PI * 2) / TEETH;
  const faces = Array<string>(TONES + 1).fill('');
  for (let i = 0; i < TEETH; i += 1) {
    const a = i * step;
    for (const [m, turned] of [[-0.5, -0.62], [0.5, 0.62]]) {
      const light = (1 + Math.cos(a + turned - LIGHT)) / 2;
      faces[Math.round(light * TONES)] += `M${polar(a, 48.5)}L${polar(a + m * step, 42)}L${polar(a + m * step, 34)}L${polar(a, 34)}Z`;
    }
  }
  return faces.map((d, i) => (d ? `<path d="${d}" fill="${mix(dim, lit, i / TONES)}"/>` : '')).join('');
}
const RIM = Array.from({ length: TEETH * 2 }, (_, i) => `${i ? 'L' : 'M'}${polar((i / (TEETH * 2)) * Math.PI * 2, i % 2 ? 42 : 48.5)}`).join('') + 'Z';
const CROWN = 'M31 62 V41 L41 50 L50 34 L59 50 L69 41 V62 Z';
const PITS = [[41, 44, 2.4], [57, 41, 1.8], [62, 55, 2.6], [48, 58, 2], [38, 57, 1.6], [53, 67, 2.2], [50, 49, 1.5]];

/** White plays with the metal up, black with the cork up. A king is two caps and a crown. */
export function bottleCap(white: boolean, king: boolean, id: string): string {
  const { metal, cork } = PlayColors.cap;
  const line = PlayColors.violetInk;
  const top = white
    ? `<circle cx="50" cy="50" r="37" fill="${metal.rim}"/><circle cx="50" cy="50" r="35.5" fill="${metal.face}"/><g clip-path="url(#${id})"><rect x="15" y="15" width="70" height="72" fill="${metal.steel}"/>` +
      `<path d="M10 52L62 0H84L10 74Z" fill="${metal.glint}"/><path d="M10 82L92 0V10L20 82Z" fill="${metal.glint2}"/><path d="M44 92L92 44V62L62 92Z" fill="${metal.shade}"/></g>`
    : `<circle cx="50" cy="50" r="36.5" fill="${cork.rim}"/><circle cx="50" cy="51" r="29.5" fill="${cork.face}"/>` +
      `<path d="M50 21.5a29.5 29.5 0 0 1 29.5 29.5h-4a25.5 25.5 0 0 0 -25.5 -25.5a25.5 25.5 0 0 0 -25.5 25.5h-4a29.5 29.5 0 0 1 29.5 -29.5Z" fill="${cork.shade}"/>` +
      (king ? '' : PITS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${cork.pit}"/>`).join(''));
  const edge = skirt(white ? metal : cork);
  const cap = (dy: number, face: string) =>
    `<g transform="translate(0 ${dy})"><path d="${RIM}" fill="${line}" stroke="${line}" stroke-width="3" stroke-linejoin="round"/>${edge}${face}</g>`;
  const body = king
    ? `<g transform="translate(5 5.5) scale(0.9)">${cap(5, '')}${cap(-5, top)}<g transform="translate(0 -4)">` +
      `<path d="${CROWN}" fill="${line}" stroke="${line}" stroke-width="4.5" stroke-linejoin="round"/><path d="${CROWN}" fill="${PlayColors.gold}"/></g></g>`
    : cap(0, top);
  const defs = white ? `<defs><clipPath id="${id}"><circle cx="50" cy="51" r="31.5"/></clipPath></defs>` : '';
  return piece(`${defs}<ellipse cx="51" cy="${king ? 57 : 55}" rx="46" ry="45" fill="${line}" opacity="0.28"/>${body}`);
}

/** Pink with four holes, or mother-of-pearl with two: told apart without the colour. */
export function button4(pink: boolean): string {
  const { pearl } = PlayColors.sewn;
  const c = pink ? PlayColors.sewn.pink : pearl;
  const holes = pink ? [[41, 41], [59, 41], [41, 59], [59, 59]] : [[39, 50], [61, 50]];
  const nacre = pink
    ? ''
    : `<path d="M12 62A40 40 0 0 0 70 83L63 74A31 31 0 0 1 22 58Z" fill="${pearl.mint}"/><path d="M88 34A40 40 0 0 0 58 8.5L56 18A31 31 0 0 1 78 38Z" fill="${pearl.blush}"/>`;
  return piece(
    `<circle cx="50" cy="50" r="47" fill="${c.edge}"/><circle cx="50" cy="48" r="46" fill="${c.body}"/>${nacre}` +
      `<circle cx="50" cy="48.5" r="33.5" fill="none" stroke="${c.ring}" stroke-width="4"/><path d="M15.5 40 A36.5 36.5 0 0 1 40 14.5" fill="none" stroke="${c.light}" stroke-width="5" stroke-linecap="round"/>` +
      holes.map(([x, y]) => `<circle cx="${x}" cy="${y - 1.5}" r="6.2" fill="${c.hole}"/>`).join(''),
  );
}
