import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, LinearTransition, runOnJS, runOnUI, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';

import { TRICK } from '@/components/play/card-motion';
import { Springs } from '@/constants/motion';

/** How far one that can be played stands over the rest. */
export const LIFT = 14;
/** How far a finger goes before it is carrying and not tapping. */
const TAP = 6;
/** How much of its own height a card is taken up before it is on the table, and how fast it is thrown there. */
const FAR = 0.5;
const THROWN = 900;
/** How long one that was let go on the table waits there for an answer, before it goes home. */
const KEEPS = 380;
/** How much nearer it comes on the way to the table, as something thrown does. */
const HIGH = 0.12;

/** Where a card lies on the table: its middle from the top left of the hand, how large it is there to what it is here, and how far round. */
export type Lies = { x: number; y: number; scale: number; turn: number };
/** Where the middle of a card was when it was let go, and when that was. */
export type Let = { x: number; y: number; at: number };

/**
 * A card that was thrown has left my hand before it has landed: the hand draws
 * it until then, and by that time the table has it in the same place. So it
 * sets off with the finger, however long the rest takes to be drawn again.
 * Where it is drawn must not depend on how many are left: the others close up,
 * and it stays on its way.
 */
export function useFlying<T extends { id: number }>(items: readonly T[], lasts = TRICK.flies + 160) {
  const [flying, setFlying] = useState<T | null>(null);
  useEffect(() => {
    if (!flying) return;
    const id = setTimeout(() => setFlying(null), lasts);
    return () => clearTimeout(id);
  }, [flying, lasts]);
  const drawn = useMemo(() => {
    const here = items.map((item) => ({ item, away: false }));
    return flying && !items.some((x) => x.id === flying.id) ? [...here, { item: flying, away: true }] : here;
  }, [items, flying]);
  return { drawn, send: setFlying };
}

/**
 * Whether the hand is drawn in a list that scrolls. It goes on being one while
 * a card is on its way: taking the list away would draw every card anew.
 */
export function useScrolls(scrolls: boolean, flying: boolean, scrolled: SharedValue<number>): boolean {
  const [listed, setListed] = useState(scrolls);
  if (listed !== scrolls && (scrolls || !flying)) setListed(scrolls);
  const list = listed || scrolls;
  useEffect(() => {
    // A new list starts at its beginning.
    if (!list) scrolled.value = 0;
  }, [list, scrolled]);
  return list;
}

/** How much larger it is under the finger. */
const HELD = 0.1;
/** In its place in the fan, and under the finger a little to the side it is being taken to. */
function turned(tilt: number, held: number, dx: number): number {
  'worklet';
  return tilt * (1 - held) + Math.max(-10, Math.min(10, dx * 0.06)) * held;
}

/**
 * One card in my hand. It goes with the finger, and is played when it is let go
 * over the table or thrown at it; anywhere else it goes back. A tap is still a
 * tap, for whoever does not carry things. Either way it flies there by itself.
 */
export function HandCard({ left, top, z, width, height, can, raised, tilt = 0, sideways, away = false, to, shift, onThrow, children }: {
  left: number;
  top: number;
  z: number;
  width: number;
  height: number;
  /** It may be played now. */
  can: boolean;
  /** Over the rest. */
  raised: boolean;
  /** In a fan, how far round it is turned. */
  tilt?: number;
  /** The hand scrolls: a finger that goes sideways is scrolling. */
  sideways?: boolean;
  /** It is in my hand no more, and still on its way. */
  away?: boolean;
  /** Where it goes when it is played. Absent when something else has to be chosen first. */
  to?: Lies;
  /** How far a hand that scrolls has gone. */
  shift?: SharedValue<number>;
  /** Played, with where its middle was when it was let go. */
  onThrow: (at: Let) => void;
  /** Given what plays it with a tap. */
  children: (play: () => void) => ReactNode;
}) {
  const x0 = useSharedValue(0);
  const y0 = useSharedValue(0);
  const dx = useSharedValue(0);
  const dy = useSharedValue(0);
  const held = useSharedValue(0);
  /** It would be played if it were let go now. */
  const over = useSharedValue(false);
  const lift = useSharedValue(raised ? 1 : 0);
  const turn = useSharedValue(tilt);
  useEffect(() => {
    lift.value = withSpring(raised ? 1 : 0, Springs.pop);
  }, [raised, lift]);
  useEffect(() => {
    turn.value = withSpring(tilt, Springs.settle);
  }, [tilt, turn]);

  const tick = () => void Haptics.selectionAsync().catch(() => {});

  // ── on its way to the table ──
  const fly = useSharedValue(0);
  const start = useSharedValue({ x: 0, y: 0, turn: 0, scale: 1 });
  const goal = useSharedValue({ x: 0, y: 0, turn: 0, scale: 1 });
  const target = to && { x: to.x - left - width / 2, y: to.y - top - height / 2, turn: to.turn, scale: to.scale };
  const launch = () => {
    'worklet';
    if (!target) return;
    start.value = { x: dx.value, y: dy.value - lift.value * LIFT, turn: turned(turn.value, held.value, dx.value), scale: 1 + HELD * held.value };
    goal.value = { ...target, x: target.x + (shift ? shift.value : 0) };
    fly.value = withTiming(1, { duration: TRICK.flies, easing: Easing.out(Easing.cubic) });
  };
  const gone = useRef(away);
  const home = useCallback(() => {
    if (gone.current) return;
    // To its place in the hand, and not to where the finger let go of it.
    start.value = withSpring({ x: 0, y: raised ? -LIFT : 0, turn: tilt, scale: 1 }, Springs.settle);
    fly.value = withSpring(0, Springs.settle);
  }, [fly, start, raised, tilt]);
  useEffect(() => {
    const back = gone.current && !away;
    gone.current = away;
    if (back) home();
  }, [away, home]);
  const waits = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(waits.current), []);
  const thrown = (x: number, y: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    // Still in the hand long after: the server said no.
    clearTimeout(waits.current);
    waits.current = setTimeout(home, TRICK.flies + KEEPS);
    onThrow({ x: left + width / 2 + x, y: top + height / 2 + y, at: Date.now() });
  };
  const play = () => {
    if (away) return;
    runOnUI(launch)();
    thrown(0, -LIFT);
  };

  const pan = Gesture.Pan()
    .manualActivation(true)
    .maxPointers(1)
    .onTouchesDown((e, touch) => {
      const at = e.allTouches[0];
      x0.value = at.absoluteX;
      y0.value = at.absoluteY;
      if (!can) touch.fail();
    })
    .onTouchesMove((e, touch) => {
      const at = e.allTouches[0];
      const [x, y] = [Math.abs(at.absoluteX - x0.value), at.absoluteY - y0.value];
      if (sideways && x > TAP && x > -y) touch.fail();
      else if (sideways ? -y > TAP : x + Math.abs(y) > TAP) touch.activate();
    })
    .onStart(() => {
      held.value = withSpring(1, Springs.pop);
    })
    .onUpdate((e) => {
      dx.value = e.absoluteX - x0.value;
      dy.value = e.absoluteY - y0.value;
      const far = -dy.value > height * FAR;
      if (far !== over.value) {
        over.value = far;
        if (far) runOnJS(tick)();
      }
    })
    .onEnd((e, whole) => {
      const played = whole && (over.value || (-dy.value > TAP && e.velocityY < -THROWN));
      if (played) {
        launch();
        runOnJS(thrown)(dx.value, dy.value - lift.value * LIFT);
      }
      over.value = false;
      // When there is a colour to choose first it waits a moment where it was let go.
      const wait = played ? KEEPS : 0;
      held.value = withDelay(wait, withSpring(0, Springs.settle));
      dx.value = withDelay(wait, withSpring(0, Springs.settle));
      dy.value = withDelay(wait, withSpring(0, Springs.settle));
    });

  const place = useAnimatedStyle(() => ({ zIndex: held.value > 0.02 || fly.value > 0 ? 900 : z }));
  const body = useAnimatedStyle(() => {
    const p = fly.value;
    // On its way, all of it goes from how it was let go to how it lies there.
    const from = p !== 0 ? start.value : { x: dx.value, y: dy.value - lift.value * LIFT, turn: turned(turn.value, held.value, dx.value), scale: 1 + HELD * held.value };
    const end = goal.value;
    return {
      transform: [
        { translateX: from.x + (end.x - from.x) * p },
        { translateY: from.y + (end.y - from.y) * p },
        { rotate: `${from.turn + (end.turn - from.turn) * p}deg` },
        { scale: from.scale + (end.scale - from.scale) * p + (p > 0 ? HIGH * Math.sin(Math.PI * Math.min(1, p)) : 0) },
      ],
    };
  });
  return (
    <Animated.View layout={LinearTransition.duration(200)} style={[styles.at, { left, top }, place]}>
      <GestureDetector gesture={pan}>
        <Animated.View style={body} collapsable={false}>
          {children(play)}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({ at: { position: 'absolute' } });
