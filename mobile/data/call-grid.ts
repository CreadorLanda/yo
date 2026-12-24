/**
 * How the people in a group call share the stage.
 *
 * Pure so the awkward counts can be tested: two people stack, an odd person out
 * takes the whole last row, and past what fits the tiles keep a usable size and
 * the stage scrolls, rather than shrinking everyone into stamps.
 */

export type CallGrid = {
  columns: number;
  tileWidth: number;
  tileHeight: number;
  /** The last tile takes the whole row, because it has no neighbour. */
  spanLast: boolean;
  scrolls: boolean;
};

const MIN_TILE_HEIGHT = 150;

export function callGrid(count: number, width: number, height: number, gap: number): CallGrid {
  const landscape = width > height;
  const columns = count <= 1 ? 1 : landscape ? (count <= 4 ? 2 : 3) : count <= 2 ? 1 : 2;
  const rows = Math.max(1, Math.ceil(count / columns));
  const fit = (height - gap * (rows - 1)) / rows;
  const tileHeight = Math.max(fit, MIN_TILE_HEIGHT);
  return {
    columns,
    tileWidth: (width - gap * (columns - 1)) / columns,
    tileHeight,
    spanLast: columns === 2 && count % 2 === 1,
    scrolls: fit < MIN_TILE_HEIGHT,
  };
}

const between = (least: number, v: number, most: number) => Math.min(most, Math.max(least, v));

/**
 * The buttons below a call, six of them at most, on a screen this wide. The
 * games' is a little wider than the round ones. On a small phone they all give
 * way, instead of leaving the screen, down to what is still easy to hit.
 */
export function dockSizes(width: number): { round: number; games: number } {
  return { round: between(46, width * 0.143, 56), games: between(54, width * 0.154, 62) };
}
