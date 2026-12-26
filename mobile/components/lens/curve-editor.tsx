import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { CameraColors, Radii } from '@/constants/theme';
import { CURVE_POINTS, curveOf } from '@/data/lens/develop';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { t } from '@/i18n';

const DOT = 9;
const EDGE = 14;
const NAMES = ['black', 'dark', 'middle', 'bright', 'white'] as const;

/**
 * How light each tone comes out, from the darkest at the left to the lightest at
 * the right, as a line that a finger bends. It takes the nearest of its five
 * points wherever the finger comes down, since nobody hits a dot this small.
 */
export function CurveEditor({ curve, size, ink, onChange, onEnd }: { curve: readonly number[]; size: number; ink: string; onChange: (curve: number[]) => void; onEnd: () => void }) {
  const [held, setHeld] = useState<number | null>(null);
  const inner = size - EDGE * 2;
  const at = (i: number) => ({ x: EDGE + (i / (CURVE_POINTS - 1)) * inner, y: EDGE + (1 - curve[i]) * inner });
  const from = useRef({ i: 0, y: 0 });

  const line = useMemo(() => {
    const y = curveOf(curve);
    const steps = 48;
    return Array.from({ length: steps + 1 }, (_, k) => `${k ? 'L' : 'M'}${(EDGE + (k / steps) * inner).toFixed(1)} ${(EDGE + (1 - Math.min(1, Math.max(0, y(k / steps)))) * inner).toFixed(1)}`).join('');
  }, [curve, inner]);

  const put = useStableCallback((i: number, y: number) => {
    const v = Math.min(1, Math.max(0, y));
    const straight = i / (CURVE_POINTS - 1);
    onChange(curve.map((was, k) => (k === i ? (Math.abs(v - straight) < 0.018 ? straight : Math.round(v * 1000) / 1000) : was)));
  });
  const pan = Gesture.Pan()
    .minDistance(0)
    .runOnJS(true)
    .onBegin((e) => {
      const i = Math.min(CURVE_POINTS - 1, Math.max(0, Math.round(((e.x - EDGE) / inner) * (CURVE_POINTS - 1))));
      from.current = { i, y: curve[i] };
      setHeld(i);
      void Haptics.selectionAsync().catch(() => {});
    })
    .onUpdate((e) => put(from.current.i, from.current.y - e.translationY / inner))
    .onFinalize(() => {
      setHeld(null);
      onEnd();
    });

  return (
    <GestureDetector gesture={pan}>
      <View style={[styles.box, { width: size, height: size }]}>
        <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
          {[1, 2, 3].map((k) => (
            <Line key={`v${k}`} x1={EDGE + (k / 4) * inner} x2={EDGE + (k / 4) * inner} y1={EDGE} y2={EDGE + inner} stroke={CameraColors.hairline} strokeWidth={1} />
          ))}
          {[1, 2, 3].map((k) => (
            <Line key={`h${k}`} y1={EDGE + (k / 4) * inner} y2={EDGE + (k / 4) * inner} x1={EDGE} x2={EDGE + inner} stroke={CameraColors.hairline} strokeWidth={1} />
          ))}
          <Line x1={EDGE} y1={EDGE + inner} x2={EDGE + inner} y2={EDGE} stroke={CameraColors.onStageFaint} strokeWidth={1} strokeDasharray="3 5" />
          <Path d={line} stroke={CameraColors.onStage} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {curve.map((_, i) => (
            <Circle key={i} cx={at(i).x} cy={at(i).y} r={held === i ? DOT * 1.35 : DOT} fill={held === i ? ink : CameraColors.onStage} stroke={CameraColors.stage} strokeWidth={2} />
          ))}
        </Svg>
        {curve.map((v, i) => (
          <View
            key={i}
            style={[styles.hand, { left: at(i).x - 22 }]}
            pointerEvents="none"
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={t(`lens.curve_${NAMES[i]}`)}
            accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100) }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => {
              put(i, v + (e.nativeEvent.actionName === 'increment' ? 0.05 : -0.05));
              onEnd();
            }}
          />
        ))}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: Radii.lg, backgroundColor: CameraColors.scrim },
  hand: { position: 'absolute', top: 0, bottom: 0, width: 44 },
});
