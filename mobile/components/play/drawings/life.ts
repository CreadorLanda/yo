import { PlayColors } from '@/constants/theme';

/** Kota's pieces, drawn flat like the others: SVG as text. */

/** How tall a van is for its width. */
export const VAN_TALL = 0.64;
/** Who fits in it besides the driver. */
export const VAN_SEATS = 5;

const BODY = 'M6 51 V17 C6 10 10 6 17 6 H68 C76 6 81 11 85 22 L93 30 C95 32 96 34 96 37 V51 C96 53 95 54 93 54 H9 C7 54 6 53 6 51 Z';

/** A mark for each car, on the door, so that none is told by colour alone. */
const MARKS = [
  'M47 36.5 a5.5 5.5 0 1 0 0.01 0 Z',
  'M47 35.5 L53 42 L47 48.5 L41 42 Z',
  'M42 37 H52 V47 H42 Z',
  'M47 36 L53.5 47.5 H40.5 Z',
  'M45 36 H49 V40 H53 V44 H49 V48 H45 V44 H41 V40 H45 Z',
  'M40 38 H54 V41 H40 Z M40 43 H54 V46 H40 Z',
];

/** The van of one side, with this many passengers at its windows. It drives to the right. */
export function van(side: number, people: number, id: string): string {
  const c = PlayColors.van;
  const at = side % c.sides.length;
  const heads = [74, 59, 49, 39, 29, 19]
    .slice(0, 1 + Math.min(VAN_SEATS, people))
    .map((x) => `M${x - 4} 21a4 4 0 1 1 8 0a4 4 0 1 1 -8 0Z M${x - 5} 29c0 -5 10 -5 10 0Z`)
    .join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 64"><defs><clipPath id="van${id}"><path d="${BODY}"/></clipPath></defs>` +
    `<path d="${BODY}" fill="${c.line}" stroke="${c.line}" stroke-width="4" stroke-linejoin="round"/><path d="${BODY}" fill="${c.roof}"/>` +
    `<g clip-path="url(#van${id})"><path d="M0 32 H100 V60 H0 Z" fill="${c.sides[at]}"/></g>` +
    `<path d="M13 14 H65 V29 H13 Z M69 14 H72 C76 14 78 18 81 25 L82 29 H69 Z" fill="${c.glass}"/><path d="${heads}" fill="${c.people}"/>` +
    `<path d="${MARKS[at]}" fill="${c.mark}"/><path d="M90 36 H95 V41 H90 Z" fill="${c.lamp}"/>` +
    `<path d="M16 54a9 9 0 1 1 18 0a9 9 0 1 1 -18 0Z M66 54a9 9 0 1 1 18 0a9 9 0 1 1 -18 0Z" fill="${c.tyre}"/>` +
    `<path d="M21.5 54a3.5 3.5 0 1 1 7 0a3.5 3.5 0 1 1 -7 0Z M71.5 54a3.5 3.5 0 1 1 7 0a3.5 3.5 0 1 1 -7 0Z" fill="${c.hub}"/></svg>`
  );
}

/** A zimbo: the small shell people paid with in the old Kongo. */
export function shell(id: string): string {
  const { body, shade, slit, line } = PlayColors.shell;
  const outline = 'M50 5 C73 5 88 28 88 54 C88 79 71 95 50 95 C29 95 12 79 12 54 C12 28 27 5 50 5 Z';
  const teeth = [24, 35, 46, 57, 68, 79].map((y) => `M39 ${y} H61`).join(' ');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="shell${id}"><path d="${outline}"/></clipPath></defs>` +
    `<path d="${outline}" fill="${body}"/><g clip-path="url(#shell${id})"><path d="M62 0 H100 V100 H50 C78 82 82 34 62 0 Z" fill="${shade}"/></g>` +
    `<path d="${teeth}" stroke="${slit}" stroke-width="4" stroke-linecap="round"/><path d="M50 14 C44 34 44 66 50 88 C56 66 56 34 50 14 Z" fill="${slit}"/>` +
    `<path d="${outline}" fill="none" stroke="${line}" stroke-width="5"/></svg>`
  );
}
