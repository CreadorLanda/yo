import { memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import {
  FlatList as RNFlatList,
  Keyboard,
  Platform,
  ScrollView as RNScrollView,
  StyleSheet,
  useWindowDimensions,
  type FlatListProps,
  type ModalProps,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  runOnJS,
  runOnUI,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { mayPull, pullWay, sheetAt, type Grip } from '@/components/motion/sheet-pull';
import { letGo } from '@/components/motion/zoom';
import { Modal } from '@/components/ui/keyboard-away';
import { InsideSheet } from '@/components/ui/sheet-edge';
import { Springs, Times } from '@/constants/motion';
import { SheetColors } from '@/constants/theme';

/** A sheet that has not been laid out by now comes up all the same. */
const WAIT_MS = 200;
/** How long a page has to agree to a sheet that was thrown down. */
const ANSWER_MS = 400;
/** Room for a sheet that stands off the bottom of the screen, and its shadow. */
const BELOW = 48;

/** Draws what it was last given for as long as it is on hold. */
const Keep = memo(
  function Keep({ children }: { hold: boolean; children: ReactNode }) {
    return children;
  },
  (_, next) => next.hold,
);

/**
 * A window that comes up from the bottom, instead of React Native's `Modal`
 * with `animationType="slide"`. The page behind darkens where it is while the
 * sheet rises, and the sheet can be pulled down and thrown away with the finger.
 *
 * It takes the same children as that `Modal` did: something that fills the
 * window and closes it when touched, with no colour of its own, and the sheet
 * at the bottom. The sheet needs a `SheetGlass` or a `SheetEdge` in it, which
 * say how tall it is, and its lists must be the `ScrollView` and `FlatList`
 * below, or pulling one down to go back up in it would move the sheet.
 */
export function SheetModal({
  visible = true,
  onRequestClose,
  onGone,
  grip = 'all',
  children,
  ...window
}: Omit<ModalProps, 'transparent' | 'animationType' | 'onRequestClose' | 'onDismiss'> & {
  onRequestClose: () => void;
  /** It has left the screen. */
  onGone?: () => void;
  /** `top` when there is something on it that wants the finger, like a map. */
  grip?: Grip;
}) {
  const { height: H } = useWindowDimensions();
  const y = useSharedValue(H);
  const tall = useSharedValue(0);
  const room = useSharedValue(H);
  const keys = useSharedValue(0);
  const lit = useSharedValue(1);
  const scrolled = useSharedValue(0);
  const leaving = useSharedValue(false);

  const [up, setUp] = useState(visible);
  if (visible && !up) setUp(true);
  /** The finger has taken it away already, whatever the page says next. */
  const [thrown, setThrown] = useState(false);
  const laid = useRef(false);

  const readKeys = useCallback(() => {
    keys.value = Keyboard.isVisible() ? (Keyboard.metrics()?.height ?? 0) : 0;
  }, [keys]);

  const come = useCallback(() => {
    'worklet';
    leaving.value = false;
    lit.value = 1;
    y.value = withSpring(0, Springs.settle);
  }, [leaving, lit, y]);

  const leave = useCallback(
    (then: () => void) => {
      'worklet';
      if (leaving.value) return;
      leaving.value = true;
      const far = tall.value ? Math.min(room.value, tall.value + BELOW + keys.value) : room.value;
      y.value = withTiming(far, { duration: Times.leave, easing: Easing.out(Easing.cubic) }, (whole) => {
        if (whole) runOnJS(then)();
      });
    },
    [keys, leaving, room, tall, y],
  );

  const lay = useCallback(
    (height: number) => {
      if (laid.current) {
        tall.value = Math.max(tall.value, height);
        return;
      }
      laid.current = true;
      tall.value = height;
      y.value = Math.min(room.value, height + BELOW);
      runOnUI(come)();
    },
    [come, room, tall, y],
  );

  const told = useRef(onGone);
  useEffect(() => {
    told.current = onGone;
  });
  const gone = useCallback(() => {
    laid.current = false;
    // Below again: the next time it is drawn once before it is known how tall it is.
    y.value = room.value;
    setThrown(false);
    setUp(false);
    told.current?.();
  }, [room, y]);

  useEffect(() => {
    if (!up) return;
    if (visible) {
      if (laid.current) {
        runOnUI(come)();
        return;
      }
      const timer = setTimeout(() => {
        if (!laid.current) lay(room.value);
      }, WAIT_MS);
      return () => clearTimeout(timer);
    }
    if (thrown) {
      gone();
    } else if (Platform.OS === 'ios') {
      // Down with the window itself, straight away: an iPhone opens nothing
      // over a page while a window of it is still up.
      lit.value = withTiming(0, { duration: Times.leave });
    } else {
      readKeys();
      runOnUI(leave)(gone);
    }
  }, [up, visible, thrown, come, gone, lay, leave, lit, readKeys, room]);

  // The page may want to keep it, with something half written on it.
  useEffect(() => {
    if (!thrown || !visible) return;
    const timer = setTimeout(() => {
      setThrown(false);
      runOnUI(come)();
    }, ANSWER_MS);
    return () => clearTimeout(timer);
  }, [thrown, visible, come]);

  const thrownDown = useCallback(() => {
    setThrown(true);
    onRequestClose();
  }, [onRequestClose]);

  const x0 = useSharedValue(0);
  const y0 = useSharedValue(0);
  const base = useSharedValue(0);
  const decided = useSharedValue(false);
  const pull = Gesture.Pan()
    .manualActivation(true)
    .maxPointers(1)
    .onTouchesDown((e, touch) => {
      const at = e.allTouches[0];
      x0.value = at.absoluteX;
      y0.value = at.absoluteY;
      decided.value = false;
      const top = room.value - tall.value;
      if (leaving.value || !mayPull({ y: at.absoluteY, top, scrolled: scrolled.value, grip })) {
        decided.value = true;
        touch.fail();
      }
    })
    .onTouchesMove((e, touch) => {
      if (decided.value) return;
      const at = e.allTouches[0];
      const way = pullWay(at.absoluteX - x0.value, at.absoluteY - y0.value);
      if (way === 'wait') return;
      decided.value = true;
      if (way === 'go') touch.activate();
      else touch.fail();
    })
    .onStart((e) => {
      // From wherever it is, if it was caught on the way up.
      base.value = e.translationY - y.value;
      runOnJS(readKeys)();
    })
    .onUpdate((e) => {
      if (!leaving.value) y.value = Math.max(0, e.translationY - base.value);
    })
    .onEnd((e, whole) => {
      if (whole && letGo(y.value, e.velocityY)) leave(thrownDown);
      else come();
    });

  const shade = useAnimatedStyle(() => ({
    opacity: lit.value * sheetAt(y.value, tall.value || room.value).shade,
  }));
  const moved = useAnimatedStyle(() => ({ transform: [{ translateY: sheetAt(y.value, room.value).y }] }));

  const inside = useMemo(() => ({ lay, scrolled }), [lay, scrolled]);
  const ios = Platform.OS === 'ios';
  if (!up) return null;
  return (
    <Modal
      {...window}
      transparent
      visible={ios ? visible : true}
      animationType={ios && !visible && !thrown ? 'slide' : 'none'}
      onRequestClose={onRequestClose}
      onDismiss={gone}
    >
      {/* Gestures need their own root: a Modal renders outside the app's. */}
      <GestureHandlerRootView
        style={styles.fill}
        onLayout={(e) => {
          room.value = e.nativeEvent.layout.height;
        }}
      >
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade, shade]} />
        <GestureDetector gesture={pull}>
          <Animated.View pointerEvents={visible ? 'auto' : 'none'} style={[styles.fill, moved]} collapsable={false}>
            <InsideSheet.Provider value={inside}>
              <Keep hold={!visible}>{children}</Keep>
            </InsideSheet.Provider>
          </Animated.View>
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

type Scrolled = NativeSyntheticEvent<NativeScrollEvent>;

/** Tells the sheet where its list is. Upside down, it always wants the finger. */
function useSheetList(
  onScroll: ((e: Scrolled) => void) | undefined,
  { horizontal, inverted }: { horizontal?: boolean | null; inverted?: boolean | null },
) {
  const scrolled = useContext(InsideSheet)?.scrolled;
  useEffect(() => {
    if (!scrolled || horizontal) return;
    scrolled.value = inverted ? Number.MAX_SAFE_INTEGER : 0;
    return () => {
      scrolled.value = 0;
    };
  }, [scrolled, horizontal, inverted]);
  if (!scrolled || horizontal || inverted) return onScroll;
  return (e: Scrolled) => {
    scrolled.value = e.nativeEvent.contentOffset.y;
    onScroll?.(e);
  };
}

export function ScrollView({ onScroll, ...props }: ScrollViewProps & { ref?: Ref<RNScrollView> }) {
  return <RNScrollView scrollEventThrottle={16} {...props} onScroll={useSheetList(onScroll, props)} />;
}

export function FlatList<T>({ onScroll, ...props }: FlatListProps<T> & { ref?: Ref<RNFlatList<T>> }) {
  return <RNFlatList<T> scrollEventThrottle={16} {...props} onScroll={useSheetList(onScroll ?? undefined, props)} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shade: { backgroundColor: SheetColors.shade },
});
