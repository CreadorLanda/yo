import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Speaking, useLiveLook } from '@/components/live/live-parts';
import { Avatar } from '@/components/ui/avatar';
import { CameraColors, Radii, Spacing } from '@/constants/theme';
import { dockSizes } from '@/data/call-grid';

/**
 * The pieces of the call screen that are about looks rather than calls:
 * round controls, faces and the draggable picture of yourself. The colours are
 * the live's (`useLiveLook`), so both follow the theme the same way.
 */

export const CALL_RED = '#E5484D';
export const PIP_W = 104;
export const PIP_H = 148;
const PIP_GAP = 12;

/** A round control of the call. `active` is switched off, or switched over. */
export function RoundControl({
  icon,
  label,
  onPress,
  active,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  active?: boolean;
  danger?: boolean;
}) {
  const look = useLiveLook();
  const { round: size } = dockSizes(useWindowDimensions().width);
  const [ground, ink] = danger ? [CALL_RED, look.liveInk] : active ? [look.off, look.offInk] : [look.chip, look.text];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={active === undefined ? undefined : { selected: active }}
      style={({ pressed }) => [
        styles.control,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: ground, borderColor: danger || active ? 'transparent' : look.line },
        pressed && { opacity: 0.75 },
      ]}
    >
      <Ionicons name={icon} size={Math.round(size * 0.46)} color={ink} style={danger ? { transform: [{ rotate: '135deg' }] } : undefined} />
    </Pressable>
  );
}

/** The row of controls. Over a picture it has a ground of its own. */
export function ControlDock({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const look = useLiveLook();
  return <View style={[styles.dock, look.picture && { backgroundColor: look.field }, style]}>{children}</View>;
}

/** A person of the call without a picture: their photo, and rings while they talk. */
export function CallFace({
  person,
  size,
  speaking,
}: {
  person: { id?: string; name: string; uri?: string | null };
  size: number;
  speaking?: boolean;
}) {
  return (
    <View style={{ width: size, height: size }}>
      <Speaking on={!!speaking} size={size} />
      <Avatar uri={person.uri} id={person.id} username={person.name} size={size} />
    </View>
  );
}

/** The corner a picture-in-picture rests in. */
export type Corner = 'tl' | 'tr' | 'bl' | 'br';

export function cornerPosition(
  corner: Corner,
  area: { w: number; h: number },
  reserve: { top: number; bottom: number },
): { x: number; y: number } {
  const left = PIP_GAP;
  const right = Math.max(left, area.w - PIP_W - PIP_GAP);
  const top = reserve.top + PIP_GAP;
  const bottom = Math.max(top, area.h - reserve.bottom - PIP_H - PIP_GAP);
  return { x: corner[1] === 'l' ? left : right, y: corner[0] === 't' ? top : bottom };
}

/**
 * A small window that sits over the call, drags to any corner and springs
 * into it, and swaps with the big picture when tapped. Children fill it.
 */
export function PictureInPicture({
  area,
  reserve,
  corner,
  onCorner,
  onPress,
  children,
}: {
  /** The size of the space it moves in. */
  area: { w: number; h: number };
  /** Space it keeps clear of at the top (header) and bottom (controls). */
  reserve: { top: number; bottom: number };
  corner: Corner;
  onCorner: (c: Corner) => void;
  onPress: () => void;
  children: ReactNode;
}) {
  const start = cornerPosition(corner, area, reserve);
  const x = useSharedValue(start.x);
  const y = useSharedValue(start.y);
  const originX = useSharedValue(start.x);
  const originY = useSharedValue(start.y);

  // Follow the corner, and the space, when either changes: the controls
  // hiding gives it the room they took.
  useEffect(() => {
    const p = cornerPosition(corner, area, reserve);
    x.value = withSpring(p.x, { damping: 18, stiffness: 220 });
    y.value = withSpring(p.y, { damping: 18, stiffness: 220 });
  }, [corner, area, reserve, x, y]);

  const settle = (c: Corner) => onCorner(c);

  const drag = Gesture.Pan()
    .onStart(() => {
      originX.value = x.value;
      originY.value = y.value;
    })
    .onUpdate((e) => {
      x.value = originX.value + e.translationX;
      y.value = originY.value + e.translationY;
    })
    .onEnd(() => {
      const mid = {
        x: area.w / 2 - PIP_W / 2,
        y: (reserve.top + area.h - reserve.bottom - PIP_H) / 2,
      };
      const next = `${y.value < mid.y ? 't' : 'b'}${x.value < mid.x ? 'l' : 'r'}` as Corner;
      runOnJS(settle)(next);
    });

  const tap = Gesture.Tap().onEnd((_e, ok) => {
    if (ok) runOnJS(onPress)();
  });

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));

  return (
    <GestureDetector gesture={Gesture.Exclusive(drag, tap)}>
      <Animated.View style={[styles.pip, style]}>{children}</Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  control: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    marginHorizontal: Spacing.md,
    marginVertical: Spacing.sm,
    paddingVertical: Spacing.md,
    borderRadius: Radii.pill,
  },
  pip: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: PIP_W,
    height: PIP_H,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    backgroundColor: CameraColors.stage,
    borderWidth: 1.5,
    borderColor: CameraColors.onStageFaint,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
