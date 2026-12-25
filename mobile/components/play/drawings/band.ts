/**
 * The one African touch of our games' own chrome: a thin line of diamonds, as
 * on the edge of a woven cloth and on the bowling ball. One colour, one row,
 * and never two of them on one thing.
 */

export const BAND = 7;
const MODULE = 9;
const n = (v: number) => Number(v.toFixed(2));

/** The band, `w` wide: whole diamonds only, as far from one end as from the other. */
export function band(w: number, color: string): string {
  const count = Math.max(1, Math.floor(w / MODULE) - 1);
  const m = w / (count + 1);
  let d = '';
  for (let i = 1; i <= count; i += 1) d += `M${n(i * m)} 0.5L${n(i * m + 2.6)} ${BAND / 2}L${n(i * m)} ${BAND - 0.5}L${n(i * m - 2.6)} ${BAND / 2}Z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(w)} ${BAND}"><path d="${d}" fill="${color}"/></svg>`;
}
