import { clamp } from './zoom';

/** How much of a sheet, from its top edge down, always goes with the finger. */
const EDGE = 64;

/** What a sheet lets the finger take it by: anywhere, or only its top edge. */
export type Grip = 'all' | 'top';

/**
 * Whether a finger that has just come down at `y` may take the sheet with it.
 * A list on it that is not at its own top wants "down" for itself.
 */
export function mayPull({ y, top, scrolled, grip }: { y: number; top: number; scrolled: number; grip: Grip }): boolean {
  'worklet';
  if (y <= top + EDGE) return true;
  return grip === 'all' && scrolled <= 1;
}

/**
 * What a finger that is moving wants. Decided in fewer points than a list needs
 * to start scrolling (8 on Android, 10 on an iPhone), or the list would have it.
 */
export function pullWay(dx: number, dy: number): 'go' | 'stop' | 'wait' {
  'worklet';
  if (dy > 6 && dy > Math.abs(dx)) return 'go';
  if (dy < -6 || Math.abs(dx) > 6) return 'stop';
  return 'wait';
}

/** Where a sheet pulled down by `y` is, and how dark the page behind it stays. */
export function sheetAt(y: number, tall: number): { y: number; shade: number } {
  'worklet';
  const down = Math.max(0, y);
  return { y: down, shade: clamp(1 - down / Math.max(1, tall), 0, 1) };
}
