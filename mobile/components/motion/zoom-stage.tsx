import { Image, type ImageRef } from 'expo-image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { GestureDetector, type ComposedGesture, type GestureType } from 'react-native-gesture-handler';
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

import { letGo, zoomFrame, type Spot } from '@/components/motion/zoom';
import { closeDoor, doorOf, findSpot } from '@/components/motion/zoom-door';
import { Springs, Times } from '@/constants/motion';

export type Stage = {
  /** How far open: 0 in what was touched, 1 filling the screen. */
  p: SharedValue<number>;
  from: SharedValue<Spot | null>;
  dx: SharedValue<number>;
  dy: SharedValue<number>;
  behind: ImageRef | null;
  /** Closes it in motion, from wherever it is. */
  close: () => void;
  /** Finds out where to go back to. On the first touch of a drag, so it is known by the end. */
  aim: () => void;
  /** UI thread: the finger has it this far from its place. */
  drag: (dx: number, dy: number) => void;
  /** UI thread: the finger let it go, moving at `vy`. */
  release: (vy: number) => void;
};

/**
 * A page that opens out of what was touched, can be pulled away with the finger
 * and goes back into it. `at` names what is on screen now, which is where it
 * goes back to: after three stories that is not the one it was opened from.
 * More than one, it is the first of them to be seen on the page behind.
 */
export function useZoomStage({
  door: id,
  at,
  onClosed,
}: {
  door: string | undefined;
  at: readonly string[];
  onClosed: () => void;
}): Stage {
  const [door] = useState(() => doorOf(id));
  const behind = door?.behind ?? null;
  // Whether there is anything to be seen around it. If not, it is the system
  // that brings the page in and takes it away.
  const [open] = useState(() => Platform.OS === 'android' || behind !== null || (Platform.OS === 'web' && !!door));
  const p = useSharedValue(open ? 0 : 1);
  const from = useSharedValue<Spot | null>(door?.from ?? null);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const leaving = useSharedValue(false);

  useEffect(() => {
    if (open) p.value = withSpring(1, Springs.settle);
  }, [open, p]);
  useEffect(() => () => closeDoor(id), [id]);

  const gone = useRef(false);
  const finish = () => {
    if (gone.current) return;
    gone.current = true;
    onClosed();
  };
  const leave = () => {
    'worklet';
    if (leaving.value) return;
    leaving.value = true;
    if (!open) {
      runOnJS(finish)();
      return;
    }
    p.value = withTiming(0, { duration: Times.leave + 40, easing: Easing.out(Easing.cubic) }, () => {
      runOnJS(finish)();
    });
  };
  const aim = async () => {
    const spot = await findSpot(id, at);
    from.value = spot;
  };

  return {
    p,
    from,
    dx,
    dy,
    behind,
    aim: () => void aim(),
    close: () => {
      void aim().then(() => runOnUI(leave)());
    },
    drag: (x, y) => {
      'worklet';
      if (leaving.value) return;
      dx.value = x;
      dy.value = y;
    },
    release: (vy) => {
      'worklet';
      if (letGo(dy.value, vy)) {
        leave();
        return;
      }
      dx.value = withSpring(0, Springs.settle);
      dy.value = withSpring(0, Springs.settle);
    },
  };
}

export function ZoomStage({
  stage,
  gesture,
  children,
}: {
  stage: Stage;
  /** What the page does under the finger, `stage.drag` among it. */
  gesture?: GestureType | ComposedGesture;
  children: ReactNode;
}) {
  const { width: W, height: H } = useWindowDimensions();
  const { p, from, dx, dy } = stage;
  const page = useAnimatedStyle(() => {
    const f = zoomFrame(p.value, dx.value, dy.value, from.value, W, H);
    return {
      opacity: f.opacity,
      borderRadius: f.radius,
      transform: [{ translateX: f.x }, { translateY: f.y }, { scale: f.scale }],
    };
  });
  const shade = useAnimatedStyle(() => ({
    opacity: zoomFrame(p.value, dx.value, dy.value, from.value, W, H).shade,
  }));
  const card = <Animated.View style={[StyleSheet.absoluteFill, styles.page, page]}>{children}</Animated.View>;
  return (
    <View style={StyleSheet.absoluteFill}>
      {stage.behind ? <Image source={stage.behind} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <Animated.View style={[StyleSheet.absoluteFill, styles.shade, shade]} />
      {gesture ? <GestureDetector gesture={gesture}>{card}</GestureDetector> : card}
    </View>
  );
}

const styles = StyleSheet.create({
  // Both are the dark of a photo on its own, in either theme.
  shade: { backgroundColor: '#000' },
  page: { backgroundColor: '#050609', overflow: 'hidden' },
});
