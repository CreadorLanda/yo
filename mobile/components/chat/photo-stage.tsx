import { useEffect, useRef, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  runOnUI,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { fitIn, letGo, photoFrame, type Spot } from '@/components/motion/zoom';
import { spotOn } from '@/components/motion/zoom-door';
import { Springs, Times } from '@/constants/motion';

/** A picture that has not come by now opens without it. */
const WAIT_MS = 260;

export type PhotoStage = {
  p: SharedValue<number>;
  from: SharedValue<Spot | null>;
  dx: SharedValue<number>;
  dy: SharedValue<number>;
  /** The size of the photo on screen, with all of it showing. */
  fit: SharedValue<{ w: number; h: number }>;
  /** A photo is on the glass, and this is its own size. */
  shown: (key: string, w: number, h: number) => void;
  /** Goes back into the bubble, and then does `after`, or closes. */
  close: (after?: () => void) => void;
  aim: () => void;
  drag: (dx: number, dy: number) => void;
  release: (vy: number) => void;
};

/**
 * A photo that leaves its bubble to fill the screen, can be thrown away with
 * the finger and goes back to where it came from. The page stays behind it all
 * along, so the bubble is measured when it is needed: by the time a photo is
 * closed the conversation may have moved, or it may be another one.
 */
export function usePhotoStage({
  screen,
  at,
  onClosed,
}: {
  /** The page it opened from. */
  screen: string;
  /** The photo on screen. */
  at: string;
  onClosed: () => void;
}): PhotoStage {
  const { width: W, height: H } = useWindowDimensions();
  const p = useSharedValue(0);
  const from = useSharedValue<Spot | null>(null);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const fit = useSharedValue({ w: W, h: H });
  const leaving = useSharedValue(false);

  const aim = async () => {
    const spot = await spotOn(screen, at);
    from.value = spot;
  };

  const begun = useRef(false);
  const begin = async () => {
    if (begun.current) return;
    begun.current = true;
    await aim();
    p.value = withSpring(1, Springs.settle);
  };
  const beginRef = useRef(begin);
  useEffect(() => {
    const timer = setTimeout(() => void beginRef.current(), WAIT_MS);
    return () => clearTimeout(timer);
  }, []);

  const sizes = useRef(new Map<string, { w: number; h: number }>());
  useEffect(() => {
    fit.value = sizes.current.get(at) ?? { w: W, h: H };
  }, [at, fit, W, H]);

  const after = useRef<(() => void) | undefined>(undefined);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    (after.current ?? onClosed)();
  };
  const leave = () => {
    'worklet';
    if (leaving.value) return;
    leaving.value = true;
    p.value = withTiming(0, { duration: Times.leave + 40, easing: Easing.out(Easing.cubic) }, () => {
      runOnJS(finish)();
    });
  };

  return {
    p,
    from,
    dx,
    dy,
    fit,
    shown: (key, w, h) => {
      const size = fitIn(w, h, W, H);
      sizes.current.set(key, size);
      if (key !== at) return;
      fit.value = size;
      void begin();
    },
    close: (then) => {
      after.current = then;
      void aim().then(() => runOnUI(leave)());
    },
    aim: () => void aim(),
    drag: (x, y) => {
      'worklet';
      if (leaving.value) return;
      dx.value = x;
      dy.value = y;
    },
    release: (vy) => {
      'worklet';
      // Up or down is the same to a photo.
      const way = dy.value < 0 ? -1 : 1;
      if (letGo(Math.abs(dy.value), way * vy)) {
        leave();
        return;
      }
      dx.value = withSpring(0, Springs.settle);
      dy.value = withSpring(0, Springs.settle);
    },
  };
}

/**
 * What is inside, cut to the shape it has in the bubble and let out of it as it
 * grows. The inside is always laid out at the size of the screen: only the hole
 * it is seen through changes.
 */
export function PhotoOut({ stage, children }: { stage: PhotoStage; children: ReactNode }) {
  const { width: W, height: H } = useWindowDimensions();
  const { p, from, dx, dy, fit } = stage;
  const hole = useAnimatedStyle(() => {
    const f = photoFrame(p.value, dx.value, dy.value, from.value, fit.value, W, H);
    return {
      opacity: f.opacity,
      left: (W - f.w) / 2,
      top: (H - f.h) / 2,
      width: f.w,
      height: f.h,
      borderRadius: f.radius,
      transform: [{ translateX: f.x }, { translateY: f.y }, { scale: f.scale }],
    };
  });
  const inside = useAnimatedStyle(() => {
    const f = photoFrame(p.value, 0, 0, from.value, fit.value, W, H);
    return { left: (f.w - W) / 2, top: (f.h - H) / 2 };
  });
  const shade = useAnimatedStyle(() => ({
    opacity: photoFrame(p.value, dx.value, dy.value, from.value, fit.value, W, H).shade,
  }));
  return (
    <View style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]} />
      <Animated.View style={[styles.hole, hole]}>
        <Animated.View style={[styles.inside, { width: W, height: H }, inside]}>{children}</Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { backgroundColor: '#000' },
  hole: { position: 'absolute', overflow: 'hidden' },
  inside: { position: 'absolute' },
});
