/**
 * What is drawn on the cards that introduce the app: each a small SVG in the
 * colours it is given, so it follows the card and the theme. `id` keeps the
 * parts of one drawing apart from another's (see `useDrawingId`).
 */
const svg = (w: number, h: number, inside: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${inside}</svg>`;
const fade = (id: string, from: string, to: string, turn = 'x1="0" y1="0" x2="1" y2="1"') =>
  `<defs><linearGradient id="${id}" ${turn}><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>`;

export type Hue = { from: string; to: string; ink: string };
export type Paper = { sheet: string; edge: string; line: string };

/** A speech bubble 150 by 78 with `lines` of writing on it. Its tail is on the left unless it is `mine`. */
export function bubble(id: string, ground: string | Hue, line: string, { mine = false, lines = [84, 56] }: { mine?: boolean; lines?: readonly number[] } = {}): string {
  const body = 'M20 4h110a16 16 0 0 1 16 16v34a16 16 0 0 1-16 16H28L6 76c4-5 6-10 6-16V20A16 16 0 0 1 20 4Z';
  const fill = typeof ground === 'string' ? ground : `url(#${id}b)`;
  const top = 37 - (lines.length - 1) * 9;
  return svg(
    150,
    80,
    (typeof ground === 'string' ? '' : fade(`${id}b`, ground.to, ground.from)) +
      `<g${mine ? ' transform="translate(150 0) scale(-1 1)"' : ''}><path d="${body}" fill="${fill}"/></g>` +
      lines.map((w, i) => `<rect x="${mine ? 22 : 30}" y="${top + i * 18 - 4}" width="${w}" height="8" rx="4" fill="${line}"/>`).join(''),
  );
}

/** Three dots in a bubble: somebody is writing. */
export const writing = (ground: string, dot: string): string =>
  svg(
    96,
    64,
    `<path d="M20 4h56a16 16 0 0 1 16 16v20a16 16 0 0 1-16 16H26L6 62c3-4 5-8 5-13V20A16 16 0 0 1 20 4Z" fill="${ground}"/>` +
      [34, 51, 68].map((x, i) => `<circle cx="${x}" cy="30" r="5.4" fill="${dot}" opacity="${1 - i * 0.26}"/>`).join(''),
  );

/** A closed padlock, 110 by 132. */
export const padlock = (id: string, { from, to, ink }: Hue): string =>
  svg(
    110,
    132,
    fade(`${id}p`, to, from) +
      `<path d="M29 62V41a26 26 0 0 1 52 0v21" fill="none" stroke="${from}" stroke-width="13" stroke-linecap="round"/>` +
      `<path d="M29 62V41a26 26 0 0 1 52 0v21" fill="none" stroke="${to}" stroke-width="5" stroke-linecap="round" opacity="0.7"/>` +
      `<rect x="7" y="54" width="96" height="74" rx="24" fill="url(#${id}p)"/>` +
      `<path d="M55 78a10 10 0 0 1 5.4 18.4l2.4 12.2a2.6 2.6 0 0 1-2.6 3.1H49.8a2.6 2.6 0 0 1-2.6-3.1l2.4-12.2A10 10 0 0 1 55 78Z" fill="${ink}"/>`,
  );

/** A shield with a check on it, 120 by 140. */
export const shield = (id: string, { from, to, ink }: Hue): string =>
  svg(
    120,
    140,
    fade(`${id}s`, to, from) +
      `<path d="M60 6c14 10 30 15 48 16v44c0 32-19 54-48 68C31 120 12 98 12 66V22C30 21 46 16 60 6Z" fill="url(#${id}s)" stroke="${to}" stroke-width="4" stroke-linejoin="round"/>` +
      `<path d="M60 6c14 10 30 15 48 16v44c0 32-19 54-48 68Z" fill="${from}" opacity="0.28"/>` +
      `<path d="M39 70l15 15 28-31" fill="none" stroke="${ink}" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`,
  );

/** The numbers of a PIN on a pill 176 by 48: `known` of them are in. */
export const pinRow = ({ sheet, edge, line }: Paper, dot: string, known = 4): string =>
  svg(
    176,
    48,
    `<rect x="1.5" y="1.5" width="173" height="45" rx="22.5" fill="${sheet}" stroke="${edge}" stroke-width="1.5"/>` +
      [0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${28 + i * 24}" cy="24" r="6.5" fill="${i < known ? dot : line}"/>`).join(''),
  );

/** A key lying down, 110 by 52. */
export const key = (id: string, { from, to }: Hue): string =>
  svg(
    110,
    52,
    fade(`${id}k`, to, from) +
      `<path fill-rule="evenodd" d="M26 4a22 22 0 0 1 20.6 14.4H98a7.6 7.6 0 0 1 0 15.2h-5v8a6 6 0 0 1-12 0v-8h-8v5a6 6 0 0 1-12 0v-5H46.6A22 22 0 1 1 26 4Zm0 14a8 8 0 1 0 0 16 8 8 0 0 0 0-16Z" fill="url(#${id}k)"/>`,
  );

export type Land = { sky: string; glow: string; sun: string; far: string; near: string };
export type Someone = { sky: string; glow: string; skin: string; hair: string; cloth: string };

/** A picture, `w` by `h`, with round corners and a paper edge: a landscape, or somebody. */
export function picture(id: string, w: number, h: number, what: Land | Someone, edge: string): string {
  const inside =
    'skin' in what
      ? `<circle cx="${w * 0.5}" cy="${h * 0.42}" r="${w * 0.27}" fill="${what.hair}"/><ellipse cx="${w * 0.5}" cy="${h * 1.02}" rx="${w * 0.44}" ry="${h * 0.32}" fill="${what.cloth}"/>` +
        `<rect x="${w * 0.42}" y="${h * 0.54}" width="${w * 0.16}" height="${h * 0.2}" rx="${w * 0.08}" fill="${what.skin}"/><circle cx="${w * 0.5}" cy="${h * 0.46}" r="${w * 0.19}" fill="${what.skin}"/>`
      : `<circle cx="${w * 0.68}" cy="${h * 0.36}" r="${w * 0.15}" fill="${what.sun}"/><path d="M0 ${h * 0.66}Q${w * 0.3} ${h * 0.44} ${w * 0.62} ${h * 0.64}T${w} ${h * 0.6}V${h}H0Z" fill="${what.far}"/>` +
        `<path d="M0 ${h * 0.84}Q${w * 0.4} ${h * 0.62} ${w} ${h * 0.86}V${h}H0Z" fill="${what.near}"/>`;
  const r = Math.min(w, h) * 0.15;
  const box = `x="2.5" y="2.5" width="${w - 5}" height="${h - 5}" rx="${r}"`;
  return svg(
    w,
    h,
    fade(`${id}l`, what.sky, what.glow, 'x1="0" y1="0" x2="0" y2="1"') +
      `<defs><clipPath id="${id}c"><rect ${box}/></clipPath></defs><g clip-path="url(#${id}c)"><rect width="${w}" height="${h}" fill="url(#${id}l)"/>${inside}</g><rect ${box} fill="none" stroke="${edge}" stroke-width="5"/>`,
  );
}

/** The bars at the top of a story, and who it is from, over a picture 108 wide. */
export const storyTop = (id: string, { from, to }: Hue, bar: string): string =>
  svg(
    108,
    44,
    fade(`${id}t`, to, from) +
      [0, 1, 2].map((i) => `<rect x="${12 + i * 28.6}" y="11" width="25" height="3.6" rx="1.8" fill="${bar}" opacity="${i ? 0.5 : 1}"/>`).join('') +
      `<circle cx="22" cy="31" r="9.5" fill="none" stroke="url(#${id}t)" stroke-width="3"/><circle cx="22" cy="31" r="6" fill="${bar}"/><rect x="38" y="28" width="34" height="5.6" rx="2.8" fill="${bar}" opacity="0.92"/>`,
  );

/** Three steps, the middle one the highest, 236 by 88. */
export function podium(id: string, { from, to, ink }: Hue): string {
  const step = (x: number, y: number, n: string, o: number) =>
    `<path d="M${x} ${y + 12}a12 12 0 0 1 12-12h52a12 12 0 0 1 12 12V88H${x}Z" fill="url(#${id}o)"/><path d="M${x} ${y + 12}a12 12 0 0 1 12-12h52a12 12 0 0 1 12 12V88H${x}Z" fill="${from}" opacity="${o}"/>` +
    `<g transform="translate(${x + 38} ${(y + 88) / 2})" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity="0.86">${n}</g>`;
  return svg(
    236,
    88,
    fade(`${id}o`, to, from, 'x1="0" y1="0" x2="0" y2="1"') +
      step(2, 34, '<path d="M-6-6a6.5 6.5 0 0 1 13 1c0 5-13 9-13 15H8"/>', 0.35) +
      step(158, 46, '<path d="M-6-10H6L-1-3a7 7 0 1 1-6 11"/>', 0.5) +
      step(80, 8, '<path d="M-6-8 1-13V13M-6 13H8"/>', 0),
  );
}
