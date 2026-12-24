import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  interpolate,
  runOnJS,
  runOnUI,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';

import { Springs } from '@/constants/motion';
import { takeArrival, takeEntrance } from '@/data/send-entrance';

/**
 * How far below its place the thread is, and the style every row of it wears.
 * One style for all of them: they move as one, and it is worked out once a frame.
 */
export function useThreadSlide() {
  const shift = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: shift.value }] }));
  return { shift, style };
}

/**
 * A sent message comes up from the composer instead of appearing in place: the
 * thread above slides up to make room for it, and the bubble rises with it,
 * growing from its corner and fading in. Text, stickers, photos and everything
 * else that is a bubble play the same way. One that arrives with the
 * conversation open does too. Rows that are neither pass through untouched.
 */
export function SendEntrance({
  id,
  mine,
  sentAt,
  openedAt,
  shift,
  children,
}: {
  id: string;
  mine: boolean;
  sentAt?: string;
  /** When this conversation came on screen. */
  openedAt: number;
  /** From `useThreadSlide`. */
  shift: SharedValue<number>;
  children: ReactNode;
}) {
  const [play] = useState(() => (mine ? takeEntrance(id) : takeArrival(id, sentAt, openedAt)));
  if (!play) return children;
  return (
    <Entrance mine={mine} shift={shift}>
      {children}
    </Entrance>
  );
}

function Entrance({ mine, shift, children }: { mine: boolean; shift: SharedValue<number>; children: ReactNode }) {
  const room = useSharedValue(0);
  const p = useSharedValue(0);
  const [landed, setLanded] = useState(false);

  // The row opens to its whole height at once, and in that same frame the
  // thread is put back by as much: nothing is seen to jump, and from there on
  // it is only carried. Opening the row little by little laid out the thread
  // again on every frame.
  const open = (height: number) => {
    'worklet';
    const first = room.value === 0;
    room.value = height;
    if (!first) return;
    shift.value = shift.value + height;
    shift.value = withSpring(0, Springs.settle);
    p.value = withSpring(1, Springs.settle, (finished) => {
      if (finished) runOnJS(setLanded)(true);
    });
  };

  // From here the bubble holds its row open by itself.
  useEffect(() => {
    if (landed) room.value = 0;
  }, [landed, room]);

  const rowStyle = useAnimatedStyle(() => ({ minHeight: room.value }));
  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.6], [0, 1], 'clamp'),
    transform: [{ scale: 0.86 + 0.14 * p.value }],
  }));

  return (
    <Animated.View style={rowStyle}>
      <Animated.View
        onLayout={(e) => {
          if (!landed) runOnUI(open)(e.nativeEvent.layout.height);
        }}
        style={[!landed && styles.apart, { transformOrigin: mine ? 'right bottom' : 'left bottom' }, bubbleStyle]}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // Outside the row until it is in: held to a row with no height yet, it
  // measured nothing.
  apart: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});
