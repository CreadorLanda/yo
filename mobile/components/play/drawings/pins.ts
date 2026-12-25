import { PlayColors } from '@/constants/theme';

/** A bowling pin and a ball, drawn flat like the other games' pieces: SVG as text. */

/** How wide a pin is for its height. */
export const PIN_WIDE = 0.34;

const BODY = 'M17 2 C22 2 25 6 24.6 12 C24.2 18 22.4 23 23 30 C24 42 31.5 50 31.5 65 C31.5 78 27 90 24.5 98 H9.5 C7 90 2.5 78 2.5 65 C2.5 50 10 42 11 30 C11.6 23 9.8 18 9.4 12 C9 6 12 2 17 2 Z';

export function bowlingPin(): string {
  const { body, shade, band, line } = PlayColors.pin;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 100"><path d="${BODY}" fill="${body}"/>` +
    `<path d="M21 3.2 C24 5 25 8 24.6 12 C24.2 18 22.4 23 23 30 C24 42 31.5 50 31.5 65 C31.5 78 27 90 24.5 98 H18 C22 88 25 78 25 66 C25 52 18.5 43 18 31 C17.7 23 20 18 21 12 C21.6 8 21.8 5 21 3.2 Z" fill="${shade}"/>` +
    `<path d="M10.9 23.4 H23.1 L22.8 27 H11.2 Z M11 30 H23 L23.4 33.6 H10.6 Z" fill="${band}"/><path d="${BODY}" fill="none" stroke="${line}" stroke-width="2.4" stroke-linejoin="round"/></svg>`
  );
}

/** Its band is the one the lane's own ball wears. `id` keeps the clip of each drawing apart. */
export function bowlingBall(id: string): string {
  const { body, shade, band, mark, line } = PlayColors.ball;
  const marks = [-36, -18, 0, 18, 36].map((y) => `<path d="M50 ${42 + y} L57 ${50 + y} L50 ${58 + y} L43 ${50 + y} Z" fill="${mark}"/>`).join('');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><clipPath id="ball${id}"><circle cx="50" cy="50" r="47"/></clipPath></defs>` +
    `<circle cx="50" cy="50" r="47" fill="${body}"/><g clip-path="url(#ball${id})"><g transform="rotate(24 50 50)"><rect x="39" y="0" width="22" height="100" fill="${band}"/>${marks}</g>` +
    `<path d="M88 22 A47 47 0 0 1 22 88 A54 54 0 0 0 88 22 Z" fill="${shade}" opacity="0.55"/></g><circle cx="50" cy="50" r="47" fill="none" stroke="${line}" stroke-width="4.1"/></svg>`
  );
}
