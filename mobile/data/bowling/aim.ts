import { MAX_AIM_X, MAX_HOOK, MAX_POWER, type Throw } from './physics';

/** Upward speed, in points per second, below which a lift is not a throw. */
export const MIN_FLICK = 350;
/** Speed over which the force grows to about two thirds of all there is. */
const FLICK_SCALE = 2000;
export const MAX_ANGLE = 0.2;

const clamp = (v: number, lo: number, hi: number) => {
  'worklet';
  return Math.min(hi, Math.max(lo, v));
};

export function clampAim(x: number): number {
  'worklet';
  return clamp(x, -MAX_AIM_X, MAX_AIM_X);
}

/**
 * A throw asked for by name, straight ahead from `x`, for whoever plays by ear.
 * It misses by as much as a hand would: were it always the same, one good spot
 * would be a strike every time.
 */
export function namedThrow(x: number, random: () => number = Math.random): Throw {
  // Two at once: small misses are common, and large ones rare.
  const miss = (most: number) => (random() + random() - 1) * most;
  return { x: clampAim(x + miss(0.05)), angle: miss(0.024), power: 0.6 + miss(0.12), hook: miss(0.3) };
}

/**
 * Turn a flick into a throw, or null when it was not one.
 *
 * `dx`/`dy` go from where the upward stroke began to where the finger left;
 * the velocity is at release. The stroke sets the direction, and the
 * difference between it and the release — the bow of the swipe — is the hook.
 * A finger is far less exact than an arm, so angles are scaled down, but not
 * so far that a wild stroke goes straight. Nor does the force ever reach its
 * most: a hand that always hits a limit would throw the same ball every time.
 */
export function flickToThrow(
  x: number, dx: number, dy: number, velocityX: number, velocityY: number,
): Throw | null {
  'worklet';
  if (velocityY > -MIN_FLICK || dy >= 0) return null;
  const stroke = Math.atan2(dx, -dy);
  const release = Math.atan2(velocityX, -velocityY);
  return {
    x: clampAim(x),
    angle: clamp(stroke * 0.49, -MAX_ANGLE, MAX_ANGLE),
    power: MAX_POWER * (1 - Math.exp((velocityY + MIN_FLICK) / FLICK_SCALE)),
    hook: clamp((release - stroke) * 1.6, -MAX_HOOK, MAX_HOOK),
  };
}
