import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  cancelAnimation,
  Easing,
  ReduceMotion,
  runOnJS,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { BowlingColors, Spacing, Typography } from '@/constants/theme';
import { clampAim, flickToThrow } from '@/data/bowling/aim';
import { roundThrow } from '@/data/bowling/match';
import { FPS, simulateThrow, writeRest, type Throw } from '@/data/bowling/physics';
import { BOWLING_SKSL, CLOTHS, hexToRgb, sampleFrame, sceneUniforms, type SceneColors } from '@/data/bowling/scene';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { t } from '@/i18n';

import type { BowlingLaneProps } from './lane-props';

const EFFECT = Skia.RuntimeEffect.Make(BOWLING_SKSL);

/** A look at the rack before somebody else's ball is thrown. */
const DEMO_DELAY_MS = 600;

/** Points of upward travel that turn aiming into a throw. */
const STROKE_START = 24;

/**
 * The lane: aiming, the throw and its playback.
 *
 * The throw is simulated once on the JS thread when the ball leaves the
 * finger; from there the UI thread only plays recorded frames.
 */
export function BowlingLane({ cloth, standing, enabled, demo, onResult }: BowlingLaneProps) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const { w, h } = size;
  const follow = useSharedValue(1);
  const aimX = useSharedValue(0);
  const grabX = useSharedValue(0);
  /** Where the upward stroke began; y is NaN while still aiming. */
  const strokeX = useSharedValue(0);
  const strokeY = useSharedValue(NaN);
  const rolling = useSharedValue(false);
  const position = useSharedValue(0);
  const frames = useSharedValue<number[]>(writeRest(standing, 0));
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const busy = useRef(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => {
        if (alive) follow.value = on ? 0 : 1;
      })
      .catch(() => {});
    const pending = timers.current;
    return () => {
      alive = false;
      cancelAnimation(position);
      pending.forEach(clearTimeout);
    };
  }, [follow, position]);

  // A new rack, or the pins left for the second ball.
  useEffect(() => {
    cancelAnimation(position);
    aimX.value = 0;
    frames.value = writeRest(standing, 0);
    position.value = 0;
    rolling.value = false;
    busy.current = false;
  }, [standing, aimX, frames, position, rolling]);

  const colors = useMemo<SceneColors>(() => {
    const [c0, c1, c2, c3] = BowlingColors.cloths[cloth].map(hexToRgb);
    return {
      u_cloth: CLOTHS.indexOf(cloth),
      u_c0: c0,
      u_c1: c1,
      u_c2: c2,
      u_c3: c3,
      u_wood: hexToRgb(BowlingColors.wood),
      u_white: hexToRgb(BowlingColors.pin),
      u_dark: hexToRgb(BowlingColors.stage),
    };
  }, [cloth]);

  const uniforms = useDerivedValue(() => {
    const frame = sampleFrame(frames.value, position.value);
    if (!rolling.value) frame[0] = aimX.value;
    return sceneUniforms(frame, Math.max(w, 1), Math.max(h, 1), colors, rolling.value ? 0 : 1, follow.value);
  }, [w, h, colors]);

  const roll = (thrown: Throw) => {
    if (busy.current) return;
    busy.current = true;
    const input = roundThrow(thrown);
    const result = simulateThrow(standing, input);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (result.hitFrame >= 0) {
      timers.current.push(
        setTimeout(() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
        }, (result.hitFrame / FPS) * 1000),
      );
    }
    frames.value = result.frames;
    position.value = 0;
    rolling.value = true;
    const finish = () => onResult(result, input);
    position.value = withTiming(
      result.count - 1,
      // The roll is the game, not decoration: reduced motion keeps the camera
      // still (see `follow`) but does not skip the throw.
      { duration: (result.count / FPS) * 1000, easing: Easing.linear, reduceMotion: ReduceMotion.Never },
      (finished) => {
        'worklet';
        if (finished) runOnJS(finish)();
      },
    );
  };

  const throwBall = (input: Throw) => {
    if (enabled) roll(input);
  };

  // After the rack effect above, so the new pins are up before the ball goes.
  const demoKey = demo?.key;
  const playDemo = useStableCallback(() => {
    if (demo) roll(demo.input);
  });
  useEffect(() => {
    if (!demoKey) return;
    const timer = setTimeout(playDemo, DEMO_DELAY_MS);
    return () => clearTimeout(timer);
  }, [demoKey, playDemo]);

  const pan = Gesture.Pan()
    .enabled(enabled)
    .maxPointers(1)
    .minDistance(0)
    .onBegin(() => {
      grabX.value = aimX.value;
      strokeY.value = NaN;
    })
    .onUpdate((e) => {
      if (rolling.value) return;
      if (Number.isNaN(strokeY.value)) {
        if (e.translationY < -STROKE_START) {
          strokeX.value = e.translationX;
          strokeY.value = e.translationY;
        } else {
          aimX.value = clampAim(grabX.value + (e.translationX / Math.max(w, 1)) * 1.2);
        }
      }
    })
    .onEnd((e) => {
      if (rolling.value || Number.isNaN(strokeY.value)) return;
      const input = flickToThrow(
        aimX.value,
        e.translationX - strokeX.value,
        e.translationY - strokeY.value,
        e.velocityX,
        e.velocityY,
      );
      if (input) runOnJS(throwBall)(input);
    });

  if (!EFFECT) {
    return (
      <View style={styles.failed}>
        <Text style={styles.failedText}>{t('bowling.unavailable')}</Text>
      </View>
    );
  }

  return (
    <GestureDetector gesture={pan}>
      <View
        style={StyleSheet.absoluteFill}
        onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
        accessible={enabled}
        accessibilityRole="button"
        accessibilityLabel={t('bowling.lane')}
        accessibilityHint={t('bowling.lane_hint')}
        accessibilityActions={[
          { name: 'activate', label: t('bowling.throw') },
          { name: 'left', label: t('bowling.left') },
          { name: 'right', label: t('bowling.right') },
        ]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'activate') {
            throwBall({ x: aimX.value, angle: 0, power: 0.6, hook: 0 });
          } else if (!busy.current) {
            aimX.value = clampAim(aimX.value + (e.nativeEvent.actionName === 'left' ? -0.06 : 0.06));
          }
        }}
      >
        {w > 0 ? (
          <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
            <Fill>
              <Shader source={EFFECT} uniforms={uniforms} />
            </Fill>
          </Canvas>
        ) : null}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  failed: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl },
  failedText: { ...Typography.body, color: BowlingColors.onStage, textAlign: 'center' },
});
