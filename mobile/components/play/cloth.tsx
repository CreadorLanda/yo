import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';
import { Gesture, type ComposedGesture } from 'react-native-gesture-handler';
import Animated, {
  ReduceMotion,
  runOnJS,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type DerivedValue,
} from 'react-native-reanimated';

import { Hem } from '@/components/play/hem';
import {
  boxes,
  calm,
  closesOnRelease,
  coverage,
  letGo,
  opened,
  opensOnRelease,
  pulled,
  spring,
  SPRINGS,
  type Hem as HemShape,
} from '@/data/cloth-shape';
import { useReduceMotion } from '@/hooks/use-reduce-motion';

type Options = {
  /** The area the cloth can cover. */
  w: number;
  h: number;
  /** Where it hangs when closed. */
  rest: HemShape;
  /** It comes up from below, as in a call. Distances are then from the bottom. */
  up?: boolean;
  onOpen: () => void;
  onClose: () => void;
};

export type ClothControls = {
  hem: DerivedValue<HemShape>;
  /** 0 at rest, 1 when it covers everything. */
  progress: DerivedValue<number>;
  /** Only with reduced motion: the cloth comes and goes by its opacity. */
  fade: DerivedValue<number>;
  open: boolean;
  /** From the first touch until it is back at rest: when what is on it is there. */
  shown: boolean;
  /** For what hangs at rest: pull or tap to open. */
  corner: ComposedGesture;
  /** For the strip at the end of the open cloth, as wide as the cloth: pull back or tap to close. */
  strip: ComposedGesture;
  show: () => void;
  hide: () => void;
  /** The same two for a button's `onPress`, on the parts that are also pulled. */
  press: (opens: boolean) => void;
  /** One swing, to say it can be pulled. */
  swing: () => void;
};

const FADE = { duration: 120, reduceMotion: ReduceMotion.Never };
const tick = () => void Haptics.selectionAsync().catch(() => {});
const thud = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

/**
 * A cloth that hangs by its tip and is pulled over the screen. The finger moves
 * the tip itself; springs only take over when it lets go, at the finger's own
 * speed. Whatever can be pulled can also be tapped, and `show` and `hide` do
 * the same for a keyboard, a screen reader or the back button.
 */
export function useCloth({ w, h, rest, up = false, onOpen, onClose }: Options): ClothControls {
  const still = useReduceMotion();
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const isOpen = useRef(false);
  const held = useRef(false);

  const ax = useSharedValue(rest.ax);
  const ay = useSharedValue(rest.ay);
  const m = useSharedValue(rest.m);
  const fade = useSharedValue(1);
  /** What to add to a finger's movement, as it may catch the cloth on its way, and the height it began at. */
  const from = useSharedValue({ dx: 0, dy: 0, ay: 0 });

  /** When the finger last moved. */
  const movedAt = useSharedValue(0);

  const hem = useDerivedValue(() => calm(w, { ax: ax.value, ay: ay.value, m: m.value }));
  /** From the first touch until it is back at rest, as `shown`, but told at once. */
  const out = useSharedValue(false);
  const progress = useDerivedValue(() => coverage({ out: out.value, ay: ay.value, rest: rest.ay, h }));

  const settled = () => {
    if (isOpen.current || held.current) return;
    out.value = false;
    setShown(false);
  };
  const mark = (now: boolean) => {
    held.current = false;
    if (isOpen.current === now) return;
    isOpen.current = now;
    setOpen(now);
    if (now) {
      setShown(true);
      thud();
      onOpen();
    } else {
      onClose();
    }
  };
  const released = useRef(0);
  const release = (opens: boolean) => {
    released.current = Date.now();
    mark(opens);
  };
  const grab = () => {
    held.current = true;
    setShown(true);
    tick();
  };

  const place = (to: HemShape) => {
    'worklet';
    ax.value = to.ax;
    ay.value = to.ay;
    m.value = to.m;
  };
  const go = (to: HemShape, [k, ratio]: readonly [number, number], velocity = 0) => {
    'worklet';
    ax.value = withSpring(to.ax, spring(k, ratio));
    m.value = withSpring(to.m, spring(k, ratio));
    ay.value = withSpring(to.ay, spring(k, ratio, velocity), (finished) => {
      if (finished) runOnJS(settled)();
    });
  };
  const goOpen = (velocity: number) => {
    'worklet';
    go(opened(w, h), SPRINGS.open, Math.min(4200, Math.max(-400, velocity)));
  };
  const goRest = (velocity: number) => {
    'worklet';
    go(rest, SPRINGS.close, Math.min(400, Math.max(-4200, velocity)));
  };

  const show = () => {
    if (isOpen.current) return;
    out.value = true;
    mark(true);
    if (still) {
      place(opened(w, h));
      fade.value = 0;
      fade.value = withTiming(1, FADE);
    } else {
      goOpen(700);
    }
  };
  const away = () => {
    if (isOpen.current) return;
    place(rest);
    fade.value = 1;
    settled();
  };
  const hide = () => {
    if (!isOpen.current) return;
    mark(false);
    if (still) fade.value = withTiming(0, FADE, () => runOnJS(away)());
    else goRest(-900);
  };
  const press = (opens: boolean) => {
    // A browser makes a click out of the end of a drag, and it is not one.
    if (Date.now() - released.current < 300) return;
    if (opens) show();
    else hide();
  };
  const swing = () => {
    if (still || isOpen.current || held.current) return;
    const there = spring(...SPRINGS.swing);
    const back = spring(...SPRINGS.close);
    ax.value = withSequence(withSpring(rest.ax - 9, there), withSpring(rest.ax, back));
    ay.value = withSequence(withSpring(rest.ay + 11, there), withSpring(rest.ay, back));
  };

  // A new resting place is walked to. A new size is simply taken: the window
  // was turned or resized, and everything else on it jumped too.
  const size = useRef({ w, h });
  useEffect(() => {
    const resized = size.current.w !== w || size.current.h !== h;
    size.current = { w, h };
    if (held.current) return;
    if (isOpen.current) {
      if (resized) place(opened(w, h));
    } else if (resized || still) {
      place(rest);
    } else {
      go(rest, SPRINGS.land);
    }
    // Everything else here is rebuilt on every render and reads the same values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, h, rest.ax, rest.ay, rest.m]);

  // The phone's back button and a keyboard's Escape put it away.
  const put = useRef(hide);
  useEffect(() => {
    put.current = hide;
  });
  useEffect(() => {
    if (!open) return;
    if (Platform.OS === 'web') {
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') put.current();
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      put.current();
      return true;
    });
    return () => sub.remove();
  }, [open]);

  const sign = up ? -1 : 1;
  const pull = Gesture.Pan()
    .enabled(!still)
    .activeOffsetY(8 * sign)
    .failOffsetX([-24, 24])
    .onStart((e) => {
      movedAt.value = Date.now();
      from.value = { dx: ax.value - rest.ax - e.translationX, dy: ay.value - rest.ay - sign * e.translationY, ay: rest.ay };
      out.value = true;
      runOnJS(grab)();
    })
    .onUpdate((e) => {
      movedAt.value = Date.now();
      const next = pulled(rest, w, from.value.dx + e.translationX, from.value.dy + sign * e.translationY);
      ax.value = next.ax;
      ay.value = next.ay;
      m.value = withSpring(next.m, spring(...SPRINGS.pull));
    })
    .onEnd((e, done) => {
      const vy = done ? letGo(sign * e.velocityY, Date.now() - movedAt.value) : 0;
      const opens = done && opensOnRelease({ dy: ay.value - rest.ay, vy, h });
      if (opens) goOpen(vy);
      else goRest(vy);
      runOnJS(release)(opens);
    });

  const push = Gesture.Pan()
    .enabled(!still)
    .activeOffsetY(-8 * sign)
    .failOffsetX([-24, 24])
    .onStart((e) => {
      movedAt.value = Date.now();
      const now = { ax: ax.value, ay: ay.value, m: m.value };
      // Fully down, its hem is out of sight: it can be put under the finger,
      // hanging the other way, without anything on screen changing.
      const covers = now.ay - Math.max(0, now.m) * Math.max(now.ax, w - now.ax) >= h;
      if (covers) place({ ax: e.x, ay: h, m: -0.22 });
      from.value = { dx: (covers ? e.x : now.ax) - e.translationX, dy: -sign * e.translationY, ay: covers ? h : now.ay };
      runOnJS(grab)();
    })
    .onUpdate((e) => {
      movedAt.value = Date.now();
      const start = { ax: 0, ay: from.value.ay, m: 0 };
      const next = pulled(start, w, from.value.dx + e.translationX, from.value.dy + sign * e.translationY, true);
      ax.value = next.ax;
      ay.value = next.ay;
      m.value = withSpring(next.m, spring(...SPRINGS.pull));
    })
    .onEnd((e, done) => {
      const vy = done ? letGo(sign * e.velocityY, Date.now() - movedAt.value) : 0;
      const closes = done && closesOnRelease({ dy: ay.value - h, vy, h });
      if (closes) goRest(vy);
      else goOpen(vy);
      runOnJS(release)(!closes);
    });

  return {
    hem,
    progress,
    fade,
    open,
    shown,
    corner: Gesture.Exclusive(pull, Gesture.Tap().onEnd(() => runOnJS(show)())),
    strip: Gesture.Exclusive(push, Gesture.Tap().onEnd(() => runOnJS(hide)())),
    show,
    hide,
    press,
    swing,
  };
}

type PulledClothProps = { cloth: ClothControls; w: number; h: number; up?: boolean; children: ReactNode };

/**
 * The cloth and what is on it. What is on it is cut in the same V, a little
 * above the hem, by two boxes turned against each other (see `boxes`), and
 * comes down with it.
 */
export function PulledCloth({ cloth, w, h, up = false, children }: PulledClothProps) {
  const { hem, progress, fade, open, shown } = cloth;
  const sign = up ? -1 : 1;
  const cut = useDerivedValue(() => boxes(w, h, hem.value));
  const { r } = boxes(w, h, opened(w, h));

  // Turned over, y counts from the bottom, and the boxes hang below their line.
  const outer = useAnimatedStyle(() => ({
    transform: [
      { translateX: cut.value.x - r },
      { translateY: up ? h - cut.value.y : cut.value.y - r },
      { rotate: `${-sign * cut.value.turn}rad` },
    ],
  }));
  const inner = useAnimatedStyle(() => ({ transform: [{ rotate: `${2 * sign * cut.value.turn}rad` }] }));
  const upright = useAnimatedStyle(() => ({ transform: [{ rotate: `${-sign * cut.value.turn}rad` }] }));
  const content = useAnimatedStyle(() => ({
    transform: [
      { translateX: r - cut.value.x },
      { translateY: up ? cut.value.y - h + Math.max(0, h - hem.value.ay) : r - cut.value.y + Math.min(0, hem.value.ay - h) },
    ],
  }));
  const seen = useAnimatedStyle(() => ({ opacity: fade.value }));

  const box = [styles.box, { width: 2 * r, height: r, transformOrigin: up ? 'center top' : 'center bottom' }];
  return (
    <Animated.View style={[styles.root, { width: w, height: h }, seen]} pointerEvents={open ? 'auto' : 'none'}>
      <Hem hem={hem} progress={progress} w={w} h={h} up={up} />
      <Animated.View style={[box, styles.cut, outer]}>
        <Animated.View style={[box, styles.cut, inner]}>
          <Animated.View style={[box, upright]}>
            <Animated.View style={[{ width: w, height: h }, content]}>
              <View
                style={[styles.fill, !shown && styles.gone]}
                aria-hidden={!open}
                importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
              >
                {children}
              </View>
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, overflow: 'hidden' },
  box: { position: 'absolute', top: 0, left: 0 },
  cut: { overflow: 'hidden' },
  fill: { flex: 1 },
  // Laid out already, so that the first pull has nothing to wait for. A page
  // needs to be told that it cannot be reached with the keyboard either.
  gone: { opacity: 0, ...Platform.select({ web: { visibility: 'hidden' } as object }) },
});
