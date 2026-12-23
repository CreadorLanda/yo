/**
 * Where the small window of a live rests. Pure, so it can be tested: the window
 * itself calls these while a finger moves it.
 */
export type Box = { width: number; height: number };
export type Edges = { top: number; bottom: number; left: number; right: number };

const GAP = 12;

/** The corners it can move between, inside what the system and the bars leave. */
export function miniBounds(screen: Box, size: Box, edges: Edges) {
  'worklet';
  const minX = edges.left + GAP;
  const minY = edges.top + GAP;
  return {
    minX,
    minY,
    maxX: Math.max(minX, screen.width - edges.right - size.width - GAP),
    maxY: Math.max(minY, screen.height - edges.bottom - size.height - GAP),
  };
}

export function clampTo(v: number, min: number, max: number): number {
  'worklet';
  return Math.min(Math.max(v, min), max);
}

/**
 * Where it goes when let go: to the side it was heading for, at the height it was
 * left. A throw counts as well as a drag, so a flick crosses the screen.
 */
export function restAt(
  at: { x: number; y: number },
  speed: { x: number; y: number },
  b: ReturnType<typeof miniBounds>,
): { x: number; y: number } {
  'worklet';
  const x = at.x + speed.x * 0.15;
  const y = at.y + speed.y * 0.1;
  return { x: x < (b.minX + b.maxX) / 2 ? b.minX : b.maxX, y: clampTo(y, b.minY, b.maxY) };
}
