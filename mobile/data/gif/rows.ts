/** The wall of GIFs: rows as wide as the page, each GIF whole and in its order. */

export type GifRow<T> = { height: number; items: { gif: T; width: number }[] };

/** One that is much wider or taller than this is cut to it, or it would take the page. */
const shape = ({ w, h }: { w: number; h: number }) => Math.min(3, Math.max(0.5, w / h));

/** Rows about `tall` high. One that is full never changes when more come after it. */
export function gifRows<T extends { w: number; h: number }>(gifs: readonly T[], width: number, tall: number, gap: number): GifRow<T>[] {
  const rows: GifRow<T>[] = [];
  let row: T[] = [];
  let sum = 0;
  const close = (height: number) => {
    rows.push({ height, items: row.map((gif) => ({ gif, width: shape(gif) * height })) });
    row = [];
    sum = 0;
  };
  for (const gif of gifs) {
    row.push(gif);
    sum += shape(gif);
    const height = (width - gap * (row.length - 1)) / sum;
    if (height <= tall) close(height);
  }
  if (row.length) close(tall);
  return rows;
}
