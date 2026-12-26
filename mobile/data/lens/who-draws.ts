/**
 * Whose camera is on the screen: ours, which draws filters, or the plain one of
 * the phone. With nothing worn a phone must never be worse off for having
 * filters, so one with a weak card has the plain one until a filter is wanted.
 * Pure.
 */
export type Eyes = 'nobody' | 'plain' | 'ours';

/** How long the camera waits to know which it is. It is known at once from the second time on. */
export const WAIT_MS = 400;

export type Asked = {
  /** `asking`: it is still being found out whether this phone draws filters. */
  engine: 'asking' | 'none' | 'able';
  /** It does, and is better off without us while nothing is worn. */
  weak: boolean;
  /** One is worn, or whoever has the phone is choosing. */
  wanted: boolean;
  /** Something is being filmed, and another camera would end it. */
  busy: boolean;
  /** `WAIT_MS` went by. */
  waited: boolean;
};

export function whoDraws(now: Eyes, { engine, weak, wanted, busy, waited }: Asked): Eyes {
  if (engine === 'none') return 'plain';
  if (busy && now !== 'nobody') return now;
  if (engine === 'asking') return now !== 'nobody' ? now : waited ? 'plain' : 'nobody';
  if (wanted) return 'ours';
  // From one to the other the screen is dark for a moment, and that is not done for nothing.
  return weak || now === 'plain' ? 'plain' : 'ours';
}
