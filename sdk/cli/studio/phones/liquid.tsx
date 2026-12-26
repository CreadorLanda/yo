import { useEffect, useRef } from 'react';
import { toRgba } from '@/data/color-math';
import { FLOWS } from './themes.ts';

/**
 * The flowing ground of the app's own themes: the shader of
 * mobile/components/ui/liquid-backdrop.tsx, in the words of a browser. All of it
 * is soft, so it is drawn small and let grow, and a phone of it costs nothing.
 */
const SHADER = `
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
    w += 0.42 * vec2(sin(w.y * 1.7 + t * 2.3 + fi * 1.3), cos(w.x * 1.5 - t * 1.9 + fi * 2.1));
  }
  float s = 0.5 + 0.5 * sin(w.x * 1.2 + t * 3.0);
  float r = 0.5 + 0.5 * cos(w.y * 1.4 - t * 2.4);
  vec3 mid = clamp(mix(u_a, u_b, 0.5) + 0.18, 0.0, 1.0);
  vec3 col = mix(u_a, u_b, s);
  col = mix(col, mid, r * 0.55);
  float band = sin((w.x + w.y) * 3.2 + t * 5.0);
  col += pow(0.5 + 0.5 * band, 18.0) * u_glow;
  gl_FragColor = vec4(mix(u_base, col, u_mix), 1.0);
}`;
/** Dots of the screen for each one that is drawn. */
const COARSE = 4;
/** It moves so slowly that more would not be seen. */
const EVERY = 50;
/** At the very start nothing has folded yet, and it would be a plain gradient. */
const FROM = 24_000;

type Flow = { tint: string; accent: string; base: string; dark: boolean; calm: boolean };

export function Liquid(flow: Flow) {
  const at = useRef<HTMLCanvasElement>(null);
  const now = useRef(flow);
  now.current = flow;
  const paint = useRef<((ms: number) => void) | null>(null);
  useEffect(() => {
    const canvas = at.current!;
    paint.current = painter(canvas, () => now.current);
    // Without a painter the plain ground is there, which is how the app does it too.
    if (!paint.current) return;
    let last = -EVERY;
    let next = requestAnimationFrame(function again(ms) {
      next = requestAnimationFrame(again);
      if (now.current.calm || ms - last < EVERY) return;
      last = ms;
      paint.current!(ms);
    });
    // A still one is painted when it is given another size, and when its colours change.
    const look = new ResizeObserver(() => paint.current!(last));
    look.observe(canvas);
    return () => {
      cancelAnimationFrame(next);
      look.disconnect();
      paint.current = null;
      canvas.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);
  const { tint, accent, base, dark, calm } = flow;
  useEffect(() => {
    if (calm) paint.current?.(0);
  }, [tint, accent, base, dark, calm]);
  return <canvas ref={at} aria-hidden className="flowing" style={{ background: base }} />;
}

/** What paints one frame of it, or null where the browser cannot. */
function painter(canvas: HTMLCanvasElement, flow: () => Flow): ((ms: number) => void) | null {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [kind, source] of [
    [gl.VERTEX_SHADER, 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }'],
    [gl.FRAGMENT_SHADER, SHADER],
  ] as const) {
    const part = gl.createShader(kind)!;
    gl.shaderSource(part, source);
    gl.compileShader(part);
    gl.attachShader(program, part);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const to = Object.fromEntries(
    ['u_res', 'u_time', 'u_a', 'u_b', 'u_base', 'u_mix', 'u_glow'].map((name) => [name, gl.getUniformLocation(program, name)]),
  );
  const paint = (name: string, color: string) => {
    const [r, g, b] = toRgba(color);
    gl.uniform3f(to[name], r / 255, g / 255, b / 255);
  };
  return (ms) => {
    const [w, h] = [Math.ceil(canvas.clientWidth / COARSE), Math.ceil(canvas.clientHeight / COARSE)];
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    const { tint, accent, base, dark, calm } = flow();
    paint('u_a', tint);
    paint('u_b', accent);
    paint('u_base', base);
    gl.uniform1f(to.u_mix, FLOWS[dark ? 'dark' : 'light']);
    gl.uniform1f(to.u_glow, dark ? 0.12 : 0.22);
    gl.uniform2f(to.u_res, w, h);
    gl.uniform1f(to.u_time, FROM + (calm ? 0 : ms));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
