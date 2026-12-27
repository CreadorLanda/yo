import { useCallback, useEffect } from 'react';
import { cancelAnimation, Easing, ReduceMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

/** How often a player says where it is, in seconds. */
export const CLIP_TELLS = 0.2;
/** Further off than this, the clip has started over or been moved. */
const JUMP_MS = 150;

/** Where a clip is, in milliseconds, and whether it moves. */
export type ClipTime = { at: number; end: number; playing: boolean };

/**
 * The time of a clip, frame by frame, for what is drawn over it. Its player says
 * where it is a few times a second, and the clock runs on its own in between,
 * each time towards where the clip will be at its end, so a small difference is
 * made up without a step.
 */
export function useClipClock(clock?: SharedValue<number>): (now: ClipTime) => void {
  // Hooks cannot be left out, so without a clock this one ticks for nobody.
  const idle = useSharedValue(0);
  const time = clock ?? idle;
  useEffect(() => () => cancelAnimation(time), [time]);
  return useCallback(
    ({ at, end, playing }: ClipTime) => {
      if (Math.abs(time.value - at) > JUMP_MS) time.value = at;
      if (!playing) return cancelAnimation(time);
      if (end > at) time.value = withTiming(end, { duration: end - at, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
    },
    [time],
  );
}
