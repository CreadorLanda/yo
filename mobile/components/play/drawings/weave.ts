import type { Cloth } from '@/data/play-theme';

/** How tall the woven band along the top of a cloth is. */
export const WOVEN = 13;
const MODULE = 12;
const n = (v: number) => Number(v.toFixed(2));

/**
 * The band, `w` wide: two rows of teeth and a line of diamonds between them,
 * one in the theme's thread and one in the cloth's. The teeth stretch a
 * little so that both ends are whole ones. One path to a colour: there can be
 * six of these on a screen, each as wide as it.
 */
export function woven(cloth: Pick<Cloth, 'dark' | 'a' | 'c' | 'stitch'>, w: number): string {
  const count = Math.max(2, Math.round(w / MODULE));
  const m = w / count;
  const [mid, gap, half, side] = [WOVEN / 2, WOVEN * 0.03, WOVEN * 0.2, m * 0.3];
  let teeth = '';
  const diamonds = ['', ''];
  for (let i = 0; i < count; i += 1) {
    const [x0, x1, xm] = [n(i * m), n((i + 1) * m), n((i + 0.5) * m)];
    teeth += `M${x0} ${n(WOVEN * 0.12)}H${x1}L${xm} ${n(mid - gap)}ZM${x0} ${n(WOVEN * 0.88)}H${x1}L${xm} ${n(mid + gap)}Z`;
  }
  for (let i = 0; i <= count; i += 1) {
    const x = i * m;
    diamonds[i % 2] += `M${n(x)} ${n(mid - half)}L${n(x + side)} ${mid}L${n(x)} ${n(mid + half)}L${n(x - side)} ${mid}Z`;
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(w)} ${WOVEN}"><rect width="${n(w)}" height="${WOVEN}" fill="${cloth.dark}"/>` +
    `<path d="${teeth}" fill="${cloth.a}"/><path d="${diamonds[0]}" fill="${cloth.c}"/><path d="${diamonds[1]}" fill="${cloth.stitch}"/></svg>`
  );
}
