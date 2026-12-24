import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Keyboard, Platform, StyleSheet, View, type LayoutChangeEvent, type ScrollViewProps, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { KeyboardGestureArea, useKeyboardHandler, useReanimatedKeyboardAnimation, useWindowDimensions } from 'react-native-keyboard-controller';
import Animated, { runOnJS, runOnUI, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';

import { liftOf, restOf, settleAt, tallOf } from '@/components/chat/dock-motion';
import { Springs } from '@/constants/motion';
import { Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** The field the keyboard belongs to, so Android can tell whose it is dragging. */
export const FIELD_ID = 'chat-composer';

/** Dragging the list past the top of the keyboard takes it down with the finger. */
export function dragsKeyboard(os: string): NonNullable<ScrollViewProps['keyboardDismissMode']> {
  // An iPhone list does it by itself, Android goes through the area below, and
  // a web page has no keyboard of its own.
  return os === 'ios' ? 'interactive' : 'none';
}
export const THREAD_DRAG = dragsKeyboard(Platform.OS);

/** Moving the keyboard by hand came to Android with version 11. */
const byHand = () => Platform.OS === 'android' && Number(Platform.Version) >= 30;

/** The strip the finger takes the panel by. */
export const DOCK_GRIP = 24;

/** How high the keyboard last took a conversation: the panel is as tall, in the next one too. */
let lastRise = 0;
/** A keyboard that was asked for has started coming up by then. With one plugged in, none does. */
const COMES_MS = Platform.OS === 'web' ? 0 : 700;

type Values = {
  /** How high the panel holds the conversation, now. */
  at: SharedValue<number>;
  /** The room at the top of the thread that goes with it, given once it has stopped. */
  room: SharedValue<number>;
  /** How high the keyboard holds it, now. */
  keyboard: SharedValue<number>;
  /** How high it last did, all the way up. */
  risen: SharedValue<number>;
  /** The panel is wanted: a keyboard still on its way up does not take it away. */
  holds: SharedValue<boolean>;
  window: SharedValue<number>;
};
export type Dock = {
  shown: boolean;
  /** How tall it is when it is as tall as the keyboard. */
  rest: number;
  /** How far it can be taken up, and how much of it is laid out. */
  tall: number;
  /** It has been taken up. */
  grown: boolean;
  setGrown: (grown: boolean) => void;
  open: () => void;
  close: () => void;
  /** The keyboard is being asked for, and comes up over it. */
  leaveToKeyboard: (wait?: number) => void;
  /** It has gone, or something else has its place. */
  gone: () => void;
  values: Values;
};

/**
 * The panel in the keyboard's place: what "+" and the stickers open. It is
 * there before the keyboard has left and stays until it is back, so the
 * conversation does not move between the two.
 */
export function useDock(): Dock {
  const { height } = useWindowDimensions();
  const [shown, setShown] = useState(false);
  const [grown, setGrown] = useState(false);
  const [rest, setRest] = useState(() => restOf(lastRise, height));
  const at = useSharedValue(0);
  const room = useSharedValue(0);
  const keyboard = useSharedValue(0);
  const risen = useSharedValue(lastRise);
  const holds = useSharedValue(false);
  const windowTall = useSharedValue(height);
  useEffect(() => {
    windowTall.value = height;
  }, [height, windowTall]);

  const late = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(late.current), []);

  const gone = useCallback(() => {
    clearTimeout(late.current);
    setShown(false);
  }, []);
  const close = useCallback(() => {
    gone();
    runOnUI(() => {
      'worklet';
      holds.value = false;
      room.value = 0;
      at.value = withSpring(0, Springs.settle);
    })();
  }, [gone, holds, room, at]);
  const open = useCallback(() => {
    clearTimeout(late.current);
    setShown(true);
    setGrown(false);
    // The keyboard is sent away from in there: the panel has to be holding by then.
    const away = () => Keyboard.dismiss();
    runOnUI(() => {
      'worklet';
      const to = restOf(risen.value, windowTall.value);
      runOnJS(setRest)(to);
      holds.value = true;
      at.value = liftOf(keyboard.value, at.value);
      if (at.value === to) room.value = to;
      else
        at.value = withSpring(to, Springs.settle, (there) => {
          if (there) room.value = to;
        });
      runOnJS(away)();
    })();
  }, [at, room, keyboard, risen, holds, windowTall]);
  const leaveToKeyboard = useCallback(
    (wait = COMES_MS) => {
      clearTimeout(late.current);
      setShown(false);
      holds.value = false;
      late.current = setTimeout(close, wait);
    },
    [close, holds],
  );

  useEffect(() => {
    if (!shown || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [shown, close]);

  const [values] = useState<Values>(() => ({ at, room, keyboard, risen, holds, window: windowTall }));
  return { shown, rest, tall: tallOf(height), grown, setGrown, open, close, leaveToKeyboard, gone, values };
}

/**
 * A conversation and its composer over the keyboard, or over the panel in its place.
 *
 * The keyboard carries them as one block. Making room for it by padding laid
 * out every bubble again on each frame, which is where the stutter was; here
 * there is one layout at the end, out of sight, so the first messages can still
 * be reached. The wallpaper is behind and does not move.
 *
 * `inset` is the room the bar keeps for the home indicator: it stays under the
 * keyboard instead of shrinking, so the bar has the same height throughout.
 */
export function KeyboardLift({
  backdrop,
  inset,
  bar,
  dock,
  head,
  panel,
  grows = false,
  style,
  children,
  ...rest
}: Omit<ViewProps, 'style'> & {
  backdrop: ReactNode;
  inset: number;
  /** Height of the composer: the finger takes the keyboard from its top edge. */
  bar: number;
  dock: Dock;
  /** At the top of the panel, and the finger can take it by there too. */
  head?: ReactNode;
  /** What is in the panel. Nothing until it is first opened. */
  panel?: ReactNode;
  /** The panel can be taken up, over more of the conversation. */
  grows?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const { at, room, keyboard, risen, holds, window } = dock.values;
  const shut = useReanimatedKeyboardAnimation();
  const os = Platform.OS;
  /** Where the block ends, in the window. */
  const bottom = useSharedValue(0);
  /** The keyboard as the phone tells it: how tall it is when it is up, how far up it is, and the room for it. */
  const [firstTall, firstUp] = [-shut.height.value, shut.progress.value];
  const full = useSharedValue(firstTall);
  const up = useSharedValue(firstUp);
  const padded = useSharedValue(firstUp);

  const remember = useCallback((rise: number) => {
    lastRise = rise;
  }, []);
  const riseOf = (tall: number) => {
    'worklet';
    return Math.max(0, bottom.value - (window.value - tall + inset));
  };
  const upTo = (progress: number) => {
    'worklet';
    up.value = progress;
    keyboard.value = progress * riseOf(full.value);
  };
  const { gone, setGrown } = dock;
  useKeyboardHandler(
    {
      onStart: (e) => {
        'worklet';
        if (e.height > 0) {
          full.value = e.height;
          // Whoever asked for it, it takes the panel's place.
          holds.value = false;
          runOnJS(gone)();
        } else padded.value = 0;
        if (os === 'ios') upTo(e.progress);
      },
      onMove: (e) => {
        'worklet';
        if (os === 'android') upTo(e.progress);
      },
      onInteractive: (e) => {
        'worklet';
        padded.value = 0;
        upTo(e.progress);
      },
      onEnd: (e) => {
        'worklet';
        // A bar of suggestions can come over it after it has started.
        if (e.height > 0) full.value = e.height;
        padded.value = e.progress;
        if (os === 'android') upTo(e.progress);
        if (e.height <= 0) return;
        const rise = riseOf(e.height);
        risen.value = rise;
        runOnJS(remember)(rise);
        if (holds.value) return;
        // It is behind the keyboard by now.
        at.value = 0;
        room.value = 0;
      },
    },
    [os, inset, gone],
  );

  const lifted = useAnimatedStyle(() => {
    const rise = riseOf(full.value);
    return {
      paddingTop: Math.max(padded.value * rise, room.value),
      transform: [{ translateY: -liftOf(up.value * rise, at.value) }],
    };
  });
  const { tall } = dock;
  const under = useAnimatedStyle(() => ({
    // The home bar's own room comes with the first of it.
    transform: [{ translateY: tall + inset - at.value - inset * Math.min(1, at.value / Math.max(1, inset * 2)) }],
  }));

  const y0 = useSharedValue(0);
  const from = useSharedValue(0);
  const pull = Gesture.Pan()
    .activeOffsetY([-6, 6])
    .onStart((e) => {
      y0.value = e.absoluteY;
      from.value = at.value;
      room.value = 0;
    })
    .onUpdate((e) => {
      const most = grows ? tall : restOf(risen.value, window.value);
      const to = from.value - (e.absoluteY - y0.value);
      // Past the top it gives a little, and no more.
      at.value = Math.max(0, to > most ? most + (to - most) * 0.15 : to);
    })
    .onEnd((e) => {
      const stands = restOf(risen.value, window.value);
      const to = settleAt({ at: at.value, velocity: e.velocityY, rest: stands, tall: grows ? tall : stands });
      if (!to) {
        holds.value = false;
        runOnJS(gone)();
      } else runOnJS(setGrown)(to > stands);
      at.value = withSpring(to, { ...Springs.settle, velocity: -e.velocityY }, (there) => {
        if (there) room.value = to;
      });
    });

  const lift = (
    <Animated.View
      testID="lift"
      style={[styles.fill, lifted]}
      onLayout={(e: LayoutChangeEvent) => {
        bottom.value = e.nativeEvent.layout.y + e.nativeEvent.layout.height;
      }}
    >
      {children}
    </Animated.View>
  );
  return (
    <Animated.View {...rest} style={[styles.fill, style]}>
      {backdrop}
      {byHand() ? (
        <KeyboardGestureArea style={styles.fill} interpolator="ios" offset={bar} textInputNativeID={FIELD_ID}>
          {lift}
        </KeyboardGestureArea>
      ) : (
        <View style={styles.fill}>{lift}</View>
      )}
      {panel ? (
        <Animated.View
          testID="dock"
          pointerEvents={dock.shown ? 'auto' : 'none'}
          accessibilityElementsHidden={!dock.shown}
          importantForAccessibility={dock.shown ? 'auto' : 'no-hide-descendants'}
          style={[styles.dock, { height: tall + inset, backgroundColor: colors.surface }, under]}
        >
          <GestureDetector gesture={pull}>
            <View collapsable={false}>
              <View style={styles.grip}>
                <View style={[styles.gripBar, { backgroundColor: colors.border }]} />
              </View>
              {head}
            </View>
          </GestureDetector>
          {panel}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: Radii.xl, borderTopRightRadius: Radii.xl, overflow: 'hidden' },
  grip: { height: DOCK_GRIP, alignItems: 'center', justifyContent: 'center' },
  gripBar: { width: 36, height: Spacing.xs, borderRadius: Radii.pill },
});
