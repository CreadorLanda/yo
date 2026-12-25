import { useEffect, useRef, type ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import Animated, { cancelAnimation, Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSpring, withTiming } from 'react-native-reanimated';

import { Springs } from '@/constants/motion';
import type { Props } from '@/data/mods/nodes';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useStableCallback } from '@/hooks/use-stable-callback';

type Moves = { x: number; y: number; scale: number; rotate: number; opacity: number };
const REST: Moves = { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 };
const KEYS = Object.keys(REST) as (keyof Moves)[];

/** A box that goes by itself to where the mod says. The script only says where, so it is smooth whatever else it is doing. */
export function Moving({ props, style, onEnd, children }: { props: Props; style: ViewStyle; onEnd?: () => void; children?: ReactNode }) {
  const calm = useReduceMotion();
  const to = { ...REST, ...(props.to as Partial<Moves> | undefined) };
  const from = { ...to, ...(props.from as Partial<Moves> | undefined) };
  const x = useSharedValue(from.x);
  const y = useSharedValue(from.y);
  const scale = useSharedValue(from.scale);
  const rotate = useSharedValue(from.rotate);
  const opacity = useSharedValue(from.opacity);
  const all = { x, y, scale, rotate, opacity };
  const done = useStableCallback(() => onEnd?.());
  const key = JSON.stringify([to, props.how, props.delay, props.loop, calm]);
  const last = useRef<string>(undefined);

  useEffect(() => {
    if (last.current === key) return;
    last.current = key;
    const how = props.how ?? 'spring';
    // Of the ones that move, the last to arrive says so.
    const moving = KEYS.filter((k) => all[k].value !== to[k]);
    moving.forEach((k, i) => {
      const end = i === moving.length - 1 && !props.loop ? (finished?: boolean) => { 'worklet'; if (finished) runOnJS(done)(); } : undefined;
      const loop = props.loop === true && !calm;
      // What goes and stays arrives slowly; what comes back is slow at both ends.
      const easing = loop ? Easing.inOut(Easing.sin) : Easing.out(Easing.cubic);
      const go = typeof how === 'number' || loop ? withTiming(to[k], { duration: typeof how === 'number' ? how : 900, easing }, end) : withSpring(to[k], how === 'bounce' ? Springs.pop : Springs.settle, end);
      const it = loop ? withRepeat(go, -1, true) : go;
      all[k].value = props.delay ? withDelay(props.delay as number, it) : it;
    });
    if (!moving.length) done();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(
    () => () => KEYS.forEach((k) => cancelAnimation(all[k])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const moved = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${rotate.value}deg` }, { scale: scale.value }],
  }));
  return <Animated.View style={[style, moved]}>{children}</Animated.View>;
}
