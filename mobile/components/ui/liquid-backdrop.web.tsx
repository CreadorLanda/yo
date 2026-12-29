import { useIsFocused } from '@react-navigation/native';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * The same flow as `liquid-backdrop.tsx`, for the browser: Skia's web build
 * weighs megabytes, and one shader does not need it. The maths is that file's,
 * line for line; change them together.
 *
 * It is drawn at a third of the size and scaled up, twenty times a second: the
 * shapes are large and slow, so nobody can tell, and a laptop on battery can.
 * Without WebGL the plain ground stays, which is still a usable theme.
 */

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

const FRAGMENT = `
precision highp float;
uniform vec2 u_res;
uniform float u_time;
uniform vec3 u_a;
uniform vec3 u_b;
uniform vec3 u_base;
uniform float u_mix;
uniform float u_glow;

void main() {
  vec2 uv = vec2(gl_FragCoord.x, u_res.y - gl_FragCoord.y) / u_res;
  vec2 q = vec2(uv.x * (u_res.x / u_res.y), uv.y) * 1.6;
  float t = u_time * 0.00011;

  vec2 w = q;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    w += 0.42 * vec2(
      sin(w.y * 1.7 + t * 2.3 + fi * 1.3),
      cos(w.x * 1.5 - t * 1.9 + fi * 2.1)
    );
  }

  float s = 0.5 + 0.5 * sin(w.x * 1.2 + t * 3.0);
  float r = 0.5 + 0.5 * cos(w.y * 1.4 - t * 2.4);
  vec3 mid = clamp(mix(u_a, u_b, 0.5) + 0.18, 0.0, 1.0);
  vec3 col = mix(u_a, u_b, s);
  col = mix(col, mid, r * 0.55);

  float band = sin((w.x + w.y) * 3.2 + t * 5.0);
  float caustic = pow(0.5 + 0.5 * band, 18.0);
  col += caustic * u_glow;

  gl_FragColor = vec4(mix(u_base, col, u_mix), 1.0);
}
`;

const SCALE = 1 / 3;
const FRAME = 50;

type Look = { a: number[]; b: number[]; base: number[]; dark: boolean };

/** Any CSS colour, as the browser reads it. */
function rgb(color: string): number[] {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!ctx) return [0, 0, 0];
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255);
}

type Painter = (to: CanvasRenderingContext2D, look: Look, time: number) => void;
let painter: Painter | null | undefined;

/**
 * One WebGL context for every screen, off the page, copied to where it is
 * wanted. A browser only gives out a few of them; and Chrome cuts the hole for
 * a video in the wrong place, upside down, when the canvas under it is WebGL.
 */
function flow(): Painter | null {
  if (painter !== undefined) return painter;
  painter = null;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  const made = gl?.createProgram();
  if (!gl || !made) return null;
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(kind);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
  }
  gl.linkProgram(made);
  if (!gl.getProgramParameter(made, gl.LINK_STATUS)) return null;
  gl.useProgram(made);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(made, 'p');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(made, name);
  const u = { res: at('u_res'), time: at('u_time'), a: at('u_a'), b: at('u_b'), base: at('u_base'), mix: at('u_mix'), glow: at('u_glow') };
  // The driver took it back, for a sleeping laptop say: start again next time.
  canvas.addEventListener('webglcontextlost', () => (painter = undefined));
  painter = (to, look, time) => {
    const { width, height } = to.canvas;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    gl.uniform2f(u.res, width, height);
    gl.uniform1f(u.time, time);
    gl.uniform3fv(u.a, look.a);
    gl.uniform3fv(u.b, look.b);
    gl.uniform3fv(u.base, look.base);
    gl.uniform1f(u.mix, look.dark ? 0.62 : 0.5);
    gl.uniform1f(u.glow, look.dark ? 0.12 : 0.22);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    to.drawImage(canvas, 0, 0);
  };
  return painter;
}

export function LiquidBackdrop({
  tint,
  accent,
  base,
  dark,
  moves = false,
}: {
  tint: string;
  accent: string;
  base: string;
  dark: boolean;
  /** It is seen without a veil, and may flow. */
  moves?: boolean;
}) {
  const el = useRef<HTMLCanvasElement>(null);
  // Where the flow was, so a covered screen picks it up instead of jumping.
  const at = useRef(24000);
  const focused = useIsFocused();

  useEffect(() => {
    const canvas = el.current;
    const to = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !to || !flow()) return;
    const look = { a: rgb(tint), b: rgb(accent), base: rgb(base), dark };
    const draw = () => flow()?.(to, look, at.current);
    const sized = new ResizeObserver(() => {
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * SCALE));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * SCALE));
      draw();
    });
    sized.observe(canvas);

    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME) return;
      // A tab that was in the background comes back where it was.
      at.current += last ? Math.min(now - last, 250) : 0;
      last = now;
      draw();
    };
    const go = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (moves && focused && !calm.matches) frame = requestAnimationFrame(tick);
    };
    calm.addEventListener('change', go);
    go();
    return () => {
      cancelAnimationFrame(frame);
      calm.removeEventListener('change', go);
      sized.disconnect();
    };
  }, [tint, accent, base, dark, moves, focused]);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: base }]}>
      <canvas ref={el} width={1} height={1} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', background: base }} />
    </View>
  );
}
