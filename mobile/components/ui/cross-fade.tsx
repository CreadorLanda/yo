import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

/** How long one takes to give way to the next. */
export const CROSS_FADE_MS = 160;

/**
 * Draws `id`, and when it changes the new one comes up over the last, which
 * stays put, so nothing is ever seen through the two. It asks for each by name
 * and keeps the last one as it was: a picture taken down and drawn again goes
 * black for a moment.
 */
export function CrossFade({ id, draw }: { id: string; draw: (id: string) => ReactNode }) {
  const [shown, setShown] = useState([id]);
  const top = shown[shown.length - 1];
  if (top !== id) setShown([top, id]);

  useEffect(() => {
    if (shown.length < 2) return;
    const timer = setTimeout(() => setShown((now) => now.slice(-1)), CROSS_FADE_MS + 40);
    return () => clearTimeout(timer);
  }, [shown]);

  return (
    <View style={StyleSheet.absoluteFill}>
      {shown.map((one, i) => (
        <Layer key={one} rise={i > 0}>
          {draw(one)}
        </Layer>
      ))}
    </View>
  );
}

function Layer({ rise, children }: { rise: boolean; children: ReactNode }) {
  // From nothing at the first draw, or it is seen whole for a frame.
  const p = useSharedValue(rise ? 0 : 1);
  useEffect(() => {
    if (rise) p.value = 0;
    p.value = rise ? withTiming(1, { duration: CROSS_FADE_MS }) : 1;
  }, [rise, p]);
  const style = useAnimatedStyle(() => ({ opacity: p.value }));
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>{children}</Animated.View>;
}
