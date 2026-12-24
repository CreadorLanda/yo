import { MAX_AIM_X, type Throw } from './physics';

/** Upward speed, in points per second, below which a lift is not a throw. */
export const MIN_FLICK = 350;
const FULL_FLICK = 2600;
const MAX_ANGLE = 0.085;

const clamp = (v: number, lo: number, hi: number) => {
  'worklet';
  return Math.min(hi, Math.max(lo, v));
};

export function clampAim(x: number): number {
  'worklet';
  return clamp(x, -MAX_AIM_X, MAX_AIM_X);
}

/**
 * Turn a flick into a throw, or null when it was not one.
 *
 * `dx`/`dy` go from where the upward stroke began to where the finger left;
 * the velocity is at release. The stroke sets the direction, and the
 * difference between it and the release — the bow of the swipe — is the hook.
 * A finger is far less exact than an arm, so angles are scaled down.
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
    angle: clamp(stroke * 0.16, -MAX_ANGLE, MAX_ANGLE),
    power: clamp((-velocityY - MIN_FLICK) / (FULL_FLICK - MIN_FLICK), 0, 1),
    hook: clamp((release - stroke) * 1.6, -1, 1),
  };
}
