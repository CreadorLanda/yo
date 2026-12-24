/**
 * How the app moves, in one place, so that a photo, a sheet and a story settle
 * the same way (docs/tech/design-system.md, 5.7).
 *
 * Whatever follows the finger is sprung, so it can be caught halfway and leaves
 * at the speed it was thrown. Whatever only appears is timed, and short.
 * Reanimated already jumps to the end of both when the phone asks for reduced
 * motion.
 */
export const Springs = {
  /** A page, a sheet or a photo reaching its place: quick, no bounce. */
  settle: { damping: 36, stiffness: 340, mass: 1 },
  /** Something small coming up under the finger: a slight give at the end. */
  pop: { damping: 16, stiffness: 360, mass: 0.7 },
} as const;

export const Times = {
  /** Leaving: shorter than arriving, since nobody is waiting to see it go. */
  leave: 180,
  fade: 120,
  /** Between one and the next of a row that comes in one by one. */
  step: 26,
} as const;
