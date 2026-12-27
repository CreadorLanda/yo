/** Something that stands on the table: how wide and how tall it really is. */
export type Size = { w: number; h: number };
export type Place = { x: number; y: number; w: number; h: number; row: number };
export type Arranged = { scale: number; places: Place[]; rows: number };

/** Around each phone, in points of the page, whatever its scale. */
export type Around = {
  /** Between two of them. */
  gap: number;
  /** Under each row, for the thread and the names. */
  under: number;
  /** Between one row and the next. */
  between: number;
};

/** One after the other, as even as they can be: seven in two rows are four and three. */
function rowsOf(n: number, rows: number): number[] {
  const least = Math.floor(n / rows);
  return Array.from({ length: rows }, (_, i) => least + (i < n % rows ? 1 : 0));
}

/**
 * Stands the phones in as many rows as leave them largest, all at the same scale
 * so that a tablet is larger than a phone. In a row they stand on the same line,
 * which is where the thread runs.
 */
export function arrange(phones: readonly Size[], room: Size, { gap, under, between }: Around, most = 1): Arranged {
  let best: { scale: number; counts: number[] } = { scale: 0, counts: [phones.length] };
  for (let rows = 1; rows <= phones.length; rows++) {
    const counts = rowsOf(phones.length, rows);
    let at = 0;
    let across = Infinity;
    let tall = 0;
    for (const n of counts) {
      const row = phones.slice(at, (at += n));
      across = Math.min(across, (room.w - gap * (n + 1)) / row.reduce((sum, p) => sum + p.w, 0));
      tall += Math.max(...row.map((p) => p.h));
    }
    const down = (room.h - rows * under - (rows + 1) * between) / tall;
    const scale = Math.min(most, across, down);
    // A second row has to be worth it: it makes the eye travel.
    if (scale > best.scale * 1.02) best = { scale, counts };
  }
  const scale = Math.max(0.05, best.scale);
  const places: Place[] = [];
  const heights: number[] = [];
  let at = 0;
  for (const n of best.counts) heights.push(Math.max(...phones.slice(at, (at += n)).map((p) => p.h * scale)));
  const whole = heights.reduce((sum, h) => sum + h + under, 0) + between * (heights.length - 1);
  let y = Math.max(between, (room.h - whole) / 2);
  at = 0;
  best.counts.forEach((n, row) => {
    const those = phones.slice(at, (at += n));
    const wide = those.reduce((sum, p) => sum + p.w * scale, 0);
    // Few phones stay together in the middle and do not drift to the edges.
    const space = Math.min(gap * 2.2, (room.w - wide) / (n + 1));
    let x = (room.w - wide - space * (n - 1)) / 2;
    for (const p of those) {
      places.push({ x: Math.round(x), y: Math.round(y + heights[row] - p.h * scale), w: p.w * scale, h: p.h * scale, row });
      x += p.w * scale + space;
    }
    y += heights[row] + under + between;
  });
  return { scale, places, rows: best.counts.length };
}
