import { useIsFocused } from '@react-navigation/native';
import { Canvas, Fill, Shader, Skia } from '@shopify/react-native-skia';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useDerivedValue, useSharedValue } from 'react-native-reanimated';

import { phoneStrength } from '@/data/phone-strength';
import { useAppActive } from '@/hooks/use-app-active';
import { useReduceMotion } from '@/hooks/use-reduce-motion';

/**
 * Flowing colour, drawn on the GPU.
 *
 * The aurora wallpaper is two blurred circles sliding about, which is all a
 * view can do. Liquid needs the colours to *bend into each other*, and that
 * is a fragment shader: the coordinate plane is warped by itself a few times
 * (domain warping), so straight gradients fold into the slow eddies of ink in
 * water. A thin band of light runs along the folds, the caustic you see on the
 * bottom of a pool, which is what sells it as liquid rather than gradient.
 *
 * It is drawn once, at a third of the size, and stays: most screens lay a veil
 * of 80% over it, where nobody sees it move, and there are several of them one
 * under the other. Only with `moves` does it flow, twenty times a second,
 * and only while its screen is the one in front, the app is open, the phone is
 * not weak and nobody asked for less movement. Skia's own `useClock` is not
 * used: it has no way to stop, and draws on every beat of the screen, 120 times
 * a second on some, whether or not anything changed (#846).
 */

const SKSL = `
uniform float2 u_res;
uniform float u_time;
uniform float3 u_a;
uniform float3 u_b;
uniform float3 u_base;
uniform float u_mix;
uniform float u_glow;

half4 main(float2 p) {
  float2 uv = p / u_res;
  float2 q = float2(uv.x * (u_res.x / u_res.y), uv.y) * 1.6;
  float t = u_time * 0.00011;

  float2 w = q;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    w += 0.42 * float2(
      sin(w.y * 1.7 + t * 2.3 + fi * 1.3),
      cos(w.x * 1.5 - t * 1.9 + fi * 2.1)
    );
  }

  float s = 0.5 + 0.5 * sin(w.x * 1.2 + t * 3.0);
  float r = 0.5 + 0.5 * cos(w.y * 1.4 - t * 2.4);
  float3 mid = clamp(mix(u_a, u_b, 0.5) + 0.18, 0.0, 1.0);
  float3 col = mix(u_a, u_b, s);
  col = mix(col, mid, r * 0.55);

  float band = sin((w.x + w.y) * 3.2 + t * 5.0);
  float caustic = pow(0.5 + 0.5 * band, 18.0);
  col += caustic * u_glow;

  col = mix(u_base, col, u_mix);
  return half4(half3(col), 1.0);
}
`;

const EFFECT = Skia.RuntimeEffect.Make(SKSL);

function rgb(color: string): [number, number, number] {
  const c = color.trim();
  const hex = /^#([0-9a-f]{6})/i.exec(c);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const short = /^#([0-9a-f]{3})$/i.exec(c);
  if (short) {
    const [r, g, b] = short[1].split('').map((h) => parseInt(h + h, 16) / 255);
    return [r, g, b];
  }
  const fn = /^rgba?\(([^)]+)\)$/i.exec(c);
  if (fn) {
    const [r, g, b] = fn[1].split(',').map((v) => Number(v.trim()) / 255);
    if ([r, g, b].every((v) => Number.isFinite(v))) return [r, g, b];
  }
  return [0, 0, 0];
}

/** It is soft all over: a third of the points, made larger, looks the same. */
const LESS = 3;
/** So many ms between two pictures of the flow. It is slow, and nobody can tell it from sixty a second. */
const EVERY = 50;
/** At 0 nothing has folded yet, and the picture would be a plain gradient. */
const BEGINS = 24000;

type Look = { w: number; h: number; tint: string; accent: string; base: string; dark: boolean };

const uniformsOf = ({ w, h, tint, accent, base, dark }: Look, time: number) => ({
  u_res: [Math.max(w, 1), Math.max(h, 1)],
  u_time: time,
  u_a: rgb(tint),
  u_b: rgb(accent),
  u_base: rgb(base),
  u_mix: dark ? 0.62 : 0.5,
  u_glow: dark ? 0.12 : 0.22,
});

/** One picture, drawn when it changes and never again. */
function Still({ look, time }: { look: Look; time: number }) {
  return (
    <Fill>
      <Shader source={EFFECT!} uniforms={uniformsOf(look, time)} />
    </Fill>
  );
}

function Flowing({ look, clock }: { look: Look; clock: RefObject<number> }) {
  const time = useSharedValue(BEGINS);
  useEffect(() => {
    time.value = clock.current;
    let was = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      // Whatever held it up, it goes on from where it was.
      clock.current += Math.min(now - was, 250);
      was = now;
      time.value = clock.current;
    }, EVERY);
    return () => clearInterval(timer);
  }, [clock, time]);
  const plain = uniformsOf(look, 0);
  const uniforms = useDerivedValue(() => ({ ...plain, u_time: time.value }));
  return (
    <Fill>
      <Shader source={EFFECT!} uniforms={uniforms} />
    </Fill>
  );
}

export function LiquidBackdrop({
  tint,
  accent,
  base,
  dark,
  moves = false,
}: {
  /** Usually the theme's primary. */
  tint: string;
  /** The second hue; the theme's `info`. */
  accent: string;
  /** What the colour fades into: the theme's background. */
  base: string;
  /** Dark grounds take the colour deeper and the glints softer. */
  dark: boolean;
  /** It is seen without a veil, and may flow. */
  moves?: boolean;
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const calm = useReduceMotion();
  const focused = useIsFocused();
  const active = useAppActive();
  // Where the flow was, so that whoever comes back finds it there.
  const clock = useRef(BEGINS);
  const [rests, setRests] = useState(BEGINS);
  const flows = moves && focused && active && !calm && phoneStrength() !== 'weak';
  useEffect(() => {
    if (!flows) setRests(clock.current);
  }, [flows]);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: Math.ceil(width / LESS), h: Math.ceil(height / LESS) });
  };
  const look: Look = { ...size, tint, accent, base, dark };

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.ground, { backgroundColor: base }]}
      onLayout={onLayout}
    >
      {/* A shader that failed to compile leaves the plain ground, which is
          still a usable theme. */}
      {EFFECT && size.w > 0 ? (
        <Canvas style={[styles.small, { width: size.w, height: size.h }]}>
          {flows ? <Flowing look={look} clock={clock} /> : <Still look={look} time={rests} />}
        </Canvas>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ground: { overflow: 'hidden' },
  small: { position: 'absolute', left: 0, top: 0, transformOrigin: 'top left', transform: [{ scale: LESS }] },
});
