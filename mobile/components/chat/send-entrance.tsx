import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { takeEntrance } from '@/data/send-entrance';

// Quick, with a small give at the end, like a bubble leaving the field.
const SPRING = { damping: 16, stiffness: 210, mass: 0.85 };

/**
 * A sent message comes up from the composer instead of appearing in place:
 * its row opens from nothing, so the thread above slides up rather than
 * jumping, while the bubble rises, grows from its corner and fades in. Text,
 * stickers, photos and everything else that is a bubble play the same way.
 * Rows that are not just-sent pass through untouched.
 */
export function SendEntrance({ id, mine, children }: { id: string; mine: boolean; children: ReactNode }) {
  const [play] = useState(() => takeEntrance(id));
  if (!play) return children;
  return <Entrance mine={mine}>{children}</Entrance>;
}

function Entrance({ mine, children }: { mine: boolean; children: ReactNode }) {
  const height = useSharedValue(0);
  const progress = useSharedValue(0);
  const landed = useSharedValue(false);
  const started = useRef(false);
  const [done, setDone] = useState(false);

  // The animated values end neutral (no limit, no offset, full size) rather
  // than being taken away, which could leave the last frame on the view.
  const rowStyle = useAnimatedStyle(() => ({
    maxHeight: landed.value
      ? 100000
      : interpolate(progress.value, [0, 1], [0, height.value], Extrapolation.CLAMP),
  }));
  const bubbleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.35], [0, 1], Extrapolation.CLAMP),
    transform: [
      { translateY: (1 - progress.value) * 28 },
      { scale: 0.9 + 0.1 * progress.value },
    ],
  }));

  return (
    <Animated.View style={[styles.row, !done && styles.clip, rowStyle]}>
      <Animated.View
        onLayout={(e) => {
          if (started.current) return;
          started.current = true;
          height.value = e.nativeEvent.layout.height;
          progress.value = withSpring(1, SPRING, (finished) => {
            if (!finished) return;
            landed.value = true;
            runOnJS(setDone)(true);
          });
        }}
        style={[{ transformOrigin: mine ? 'bottom right' : 'bottom left' }, bubbleStyle]}
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // The row opens from the bottom: the bubble keeps its full height and what
  // does not fit yet is cut off above it.
  row: { justifyContent: 'flex-end' },
  clip: { overflow: 'hidden' },
});
