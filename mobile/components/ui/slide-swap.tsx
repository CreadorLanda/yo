import type { ReactNode } from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, StyleSheet, View } from 'react-native';

/** How long a turn between two stories takes. */
export const SLIDE_SWAP_MS = 340;
/** Within one person's stories there is no turn, only a short crossfade. */
export const SLIDE_FADE_MS = 160;
const WIDTH = Dimensions.get('window').width;

/**
 * Turns between two pieces of content on an axis, like a cube.
 *
 * This was a flat translateX: both layers slid sideways at full brightness and
 * full size, which reads as two pictures shoved past each other rather than one
 * thing becoming another. The whole story screen was inside it, chrome
 * included, so the progress bar and the avatar slid off with the photo.
 *
 * A cube instead. Each layer rotates about the screen's vertical edge, so the
 * outgoing face turns away and the incoming one turns towards you. The pieces
 * that make it read as depth rather than as a spin:
 *
 *   perspective   without it a rotateY is an affine squash, not a turn
 *   translateX    half a screen, so the faces meet at the edge
 *   scale         the turning face recedes; a flat cube looks like a fold
 *   dim           the face angled away catches less light
 *
 * The switch is set up in a layout effect — after render, before paint — so
 * the incoming content is never shown in place for a frame before the turn
 * begins. That stray frame is the flash you cannot quite see but do notice.
 */
export function SlideSwap({
  index,
  group,
  children,
}: {
  index: number;
  /**
   * Whose content this is. The cube turns only when it changes — from one
   * person's stories to the next — and stories of the same person cross-fade,
   * the way Instagram cuts between them. A cube on every story read as the
   * screen spinning.
   */
  group?: string;
  children: ReactNode;
}) {
  const anim = useRef(new Animated.Value(1)).current;
  const prevIndex = useRef(index);
  const prevChildren = useRef<ReactNode>(children);
  const prevGroup = useRef(group);
  const [exiting, setExiting] = useState<{ node: ReactNode; direction: number; turn: boolean } | null>(null);

  useLayoutEffect(() => {
    if (index === prevIndex.current) return;
    const direction = index > prevIndex.current ? 1 : -1;
    prevIndex.current = index;
    const turn = group === undefined || group !== prevGroup.current;
    prevGroup.current = group;
    setExiting({ node: prevChildren.current, direction, turn });
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: turn ? SLIDE_SWAP_MS : SLIDE_FADE_MS,
      // Out-cubic rather than a spring: a turn that overshoots reads as the
      // story bouncing back, and someone tapping quickly through a set would
      // be fighting it.
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setExiting(null);
    });
  }, [index, group, anim]);

  // Passive, so it runs after the layout effect above — a switch still reads
  // the previous children; this only refreshes the snapshot for the next one.
  useEffect(() => {
    prevChildren.current = children;
  });

  const direction = exiting?.direction ?? 1;
  const turn = exiting?.turn ?? true;

  // Incoming: from a quarter turn away, at the far edge, to square on.
  const enterStyle = {
    transform: [
      { perspective: WIDTH * 2 },
      {
        translateX: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [direction * WIDTH * 0.5, 0],
        }),
      },
      {
        rotateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [`${direction * 60}deg`, '0deg'],
        }),
      },
      {
        scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }),
      },
    ],
  };

  // Outgoing: the mirror of it, turning away.
  const exitStyle = {
    transform: [
      { perspective: WIDTH * 2 },
      {
        translateX: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -direction * WIDTH * 0.5],
        }),
      },
      {
        rotateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', `${-direction * 60}deg`],
        }),
      },
      {
        scale: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.86] }),
      },
    ],
  };

  // The shade over the face angled away. Drawn as a sibling rather than by
  // animating opacity on the layer itself: fading the content would show the
  // black container through it, and a story turning translucent is a different
  // effect from one turning away from the light.
  const exitShade = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.55] });
  const enterShade = anim.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });

  // Same person: the next story fades in over the last one, which stays put.
  const fadeIn = { opacity: anim };

  return (
    <View style={styles.container}>
      {exiting ? (
        <Animated.View style={[StyleSheet.absoluteFill, turn && exitStyle]} pointerEvents="none">
          {exiting.node}
          {turn ? (
            <Animated.View
              style={[StyleSheet.absoluteFill, styles.shade, { opacity: exitShade }]}
              pointerEvents="none"
            />
          ) : null}
        </Animated.View>
      ) : null}
      <Animated.View style={[StyleSheet.absoluteFill, !exiting ? null : turn ? enterStyle : fadeIn]}>
        {children}
        {exiting && turn ? (
          <Animated.View
            style={[StyleSheet.absoluteFill, styles.shade, { opacity: enterShade }]}
            pointerEvents="none"
          />
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
    // The faces turn out of the plane, so anything behind them is the ground
    // they turn against. Black, or the app background bleeds through the gap
    // at the meeting edge.
    backgroundColor: '#000',
  },
  shade: { backgroundColor: '#000' },
});
