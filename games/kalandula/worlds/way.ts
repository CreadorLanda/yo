/**
 * Where the way up goes, in numbers that the gorge, the game and its tests share: seven ledges around the river, and between
 * each two of them a stretch of 22 m that climbs 8. It begins on one side of the falls and ends on the other, at their top.
 */
export const LONG = 22;
export const RISE = 8;
export const STRETCHES = 6;
/** How far a ledge goes from its middle, and how high the first one is. */
export const LEDGE = 2.4;
export const FIRST = 1.4;
const STEP = 40;
const RAD = Math.PI / 180;
/** From the middle of the gorge to a ledge. */
export const AROUND = (LONG / 2 + LEDGE) / Math.sin((STEP / 2) * RAD);

/** The middle of a ledge. The falls are in the north, and the first ledge is 60 degrees to the west of them. */
export function ledge(k: number): [x: number, y: number, z: number] {
  const a = (-60 - STEP * k) * RAD;
  return [Math.sin(a) * AROUND, FIRST + RISE * k, -Math.cos(a) * AROUND];
}
/** Where a stretch is laid, and which way it goes: 0 is towards +z, and 90 towards +x. */
export function place(k: number): { at: [number, number, number]; turn: number } {
  const [a, b] = [ledge(k), ledge(k + 1)];
  const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
  const far = Math.hypot(dx, dz);
  return { at: [a[0] + (dx / far) * LEDGE, a[1], a[2] + (dz / far) * LEDGE], turn: Math.atan2(dx, dz) / RAD };
}
