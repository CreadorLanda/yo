import { PlayColors } from '@/constants/theme';

/**
 * Hélio, a founder of Zwo who plays chess: a bust covered in squares, in the
 * violet of Zwo, with the sun he is named after behind his head. SVG as text,
 * 100 by 100.
 */

type Point = readonly [number, number];
const n = (v: number) => v.toFixed(2);
const quad = (p: readonly Point[]) => `M${p.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;

/** The squares of one colour, on a surface that says where each corner is. One shape: on a phone each shape is a view. */
function squares(columns: number, rows: number, at: (u: number, v: number) => Point, odd: number): string {
  let out = '';
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < columns; c++)
      if ((r + c) % 2 === odd) {
        const [l, t, w, h] = [c / columns, r / rows, 1 / columns, 1 / rows];
        out += quad([at(l, t), at(l + w / 2, t), at(l + w, t), at(l + w, t + h / 2), at(l + w, t + h), at(l + w / 2, t + h), at(l, t + h), at(l, t + h / 2)]);
      }
  return out;
}

/** A head is a ball that is taller than wide and narrows at the chin. */
const head = (u: number, v: number): Point => {
  const [lon, lat] = [(u - 0.5) * Math.PI, (v - 0.5) * Math.PI];
  const chin = v > 0.5 ? 1 - 0.3 * ((v - 0.5) * 2) ** 2 : 1;
  return [50 + 19.5 * Math.cos(lat) * Math.sin(lon) * chin, 37 + 25 * Math.sin(lat)];
};
/** The shoulders, seen from a little above. */
const chest = (u: number, v: number): Point => {
  const x = (u - 0.5) * 2;
  return [50 + x * (24 + 20 * v), 60 + 42 * v + 13 * x * x * (1 - 0.4 * v)];
};

const HEAD = 'M50 12C62 12 69.5 22 69.5 36C69.5 50 61 62 50 62C39 62 30.5 50 30.5 36C30.5 22 38 12 50 12Z';
const BODY = 'M41 54H59V65C61 70 70 71 79 74.5C89 78.5 94 86 94 100H6C6 86 11 78.5 21 74.5C30 71 39 70 41 65Z';
/** The sun: long and short rays, one after the other. */
const RAYS = Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
  const [near, far, half] = [27, i % 2 ? 33.5 : 37, 0.075];
  const p = (r: number, d: number): Point => [50 + r * Math.cos(a + d), 37 + r * Math.sin(a + d)];
  return quad([p(near, -half), p(far, 0), p(near, half)]);
}).join('');

export function helioBust(id: string): string {
  const c = PlayColors.helio;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs>` +
    `<clipPath id="${id}h"><path d="${HEAD}"/></clipPath><clipPath id="${id}b"><path d="${BODY}"/></clipPath>` +
    `<linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c.shade}" stop-opacity="0.45"/><stop offset="0.34" stop-color="${c.shade}" stop-opacity="0"/><stop offset="0.6" stop-color="${c.shade}" stop-opacity="0.06"/><stop offset="1" stop-color="${c.shade}" stop-opacity="0.72"/></linearGradient>` +
    `<linearGradient id="${id}n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.shade}" stop-opacity="0.75"/><stop offset="0.35" stop-color="${c.shade}" stop-opacity="0.08"/><stop offset="1" stop-color="${c.shade}" stop-opacity="0.3"/></linearGradient></defs>` +
    `<path d="${RAYS}" fill="${c.sun}"/><path d="M50 12.5a24.5 24.5 0 1 0 0.01 0Z" fill="none" stroke="${c.sun}" stroke-width="2.6"/>` +
    `<g clip-path="url(#${id}b)"><path d="${BODY}" fill="${c.light}"/><path d="${squares(12, 6, chest, 0)}" fill="${c.dark}"/><path d="${BODY}" fill="url(#${id}n)"/></g>` +
    `<g clip-path="url(#${id}h)"><path d="${HEAD}" fill="${c.light}"/><path d="${squares(8, 8, head, 1)}" fill="${c.dark}"/>` +
    // The face is only what the light does: two hollows, a nose, and the hint of a smile.
    `<path d="M34 33C37 29.5 45 29.5 47.5 33.5C45 37.5 37.5 38 34 33ZM52.5 33.5C55 29.5 63 29.5 66 33C62.5 38 55 37.5 52.5 33.5Z" fill="${c.shade}" fill-opacity="0.62"/>` +
    `<path d="M50 31L46.2 43.5C48 45.6 52 45.6 53.8 43.5Z" fill="${c.shade}" fill-opacity="0.24"/>` +
    `<path d="M42.5 50.5C46.5 53.6 53.5 53.4 58.5 48.6" fill="none" stroke="${c.shade}" stroke-opacity="0.7" stroke-width="1.7" stroke-linecap="round"/>` +
    `<path d="${HEAD}" fill="url(#${id}s)"/></g></svg>`
  );
}

/** Where he is from: the flag of Zwo, 30 by 20. */
export function zwoFlag(): string {
  const c = PlayColors.helio;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 20"><rect width="30" height="20" rx="3" fill="${c.dark}"/>` +
    `<path d="M10.8 5.8H19.2L11 14.2H19.2" fill="none" stroke="${c.light}" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  );
}
