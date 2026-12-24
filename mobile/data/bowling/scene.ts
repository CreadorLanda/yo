import { BALL_FLOATS, FRAME_FLOATS, LANE } from './physics';

/**
 * The alley, ray traced in one fragment shader.
 *
 * No 3D engine: Skia is already in the app, so the game ships over the air
 * (expo-gl or three would change the native runtime). Floor, walls and ball
 * are solved exactly; only the pins are marched, and only for the pixels
 * inside `u_box`, the part of the screen the rack can cover.
 *
 * The cloths are drawn, not photographed: patterns are computed at any
 * distance and fade to their average colour before they would shimmer.
 */
export const BOWLING_SKSL = `
uniform float2 u_res;
uniform float3 u_cam;
uniform float2 u_pitch;
uniform float u_focal;
uniform float4 u_box;
uniform float3 u_ball;
uniform float4 u_spin;
uniform float3 u_pinPos[10];
uniform float3 u_pinAxis[10];
uniform float u_cloth;
uniform float3 u_c0;
uniform float3 u_c1;
uniform float3 u_c2;
uniform float3 u_c3;
uniform float3 u_wood;
uniform float3 u_white;
uniform float3 u_dark;
uniform float u_aim;

const float BR = 0.108;
const float LW = 0.53;
const float GW = 0.77;
const float SW = 1.5;
const float DECK = 8.6;
const float BACK = 9.7;

float hash(float n) { return fract(sin(n * 91.17) * 4375.85); }

// 1 inside (d < 0), 0 outside, one pixel of softness.
float ink(float d, float w) { return clamp(0.5 - d / w, 0.0, 1.0); }

// Angola: rows of triangles between rows of nested diamonds and squares.
float3 samakaka(float2 p, float w) {
  float row = floor(p.y);
  float2 f = fract(p) - 0.5;
  float3 c = u_c0;
  if (mod(row, 3.0) < 0.5) {
    float tri = abs(f.x) * 0.9 + f.y * 0.5 - 0.22;
    c = mix(u_c1, u_c0, ink(tri, w));
    c = mix(c, u_c3, ink(abs(f.x) * 0.9 + f.y * 0.5 + 0.02, w));
  } else if (mod(row, 3.0) < 1.5) {
    float d = abs(f.x) + abs(f.y);
    c = mix(u_c2, u_c0, ink(d - 0.48, w));
    c = mix(c, u_c3, ink(d - 0.34, w));
    c = mix(c, u_c1, ink(d - 0.22, w));
    c = mix(c, u_c0, ink(d - 0.09, w));
  } else {
    float s = max(abs(f.x), abs(f.y));
    c = mix(u_c3, u_c0, ink(s - 0.42, w));
    float arm = min(abs(f.x), abs(f.y));
    c = mix(c, u_c2, ink(max(arm - 0.09, s - 0.34), w));
    c = mix(c, u_c1, ink(s - 0.09, w));
  }
  return mix(u_c0, c, 1.0 - ink(0.47 - abs(f.y), w) * 0.9);
}

// Ghana: warp-striped blocks alternating with stepped weft blocks.
float3 kente(float2 p, float w) {
  float2 id = floor(p);
  float2 f = fract(p);
  float odd = mod(id.x + id.y, 2.0);
  float3 c;
  if (odd < 0.5) {
    float s = fract(f.x * 3.0);
    c = mix(u_c1, u_c2, ink(abs(s - 0.5) - 0.24, w * 3.0));
    c = mix(c, u_c0, ink(abs(s - 0.5) - 0.07, w * 3.0));
  } else {
    float2 q = abs(f - 0.5);
    float stair = floor(q.x * 8.0) / 8.0 + q.y;
    c = mix(u_c3, u_c1, ink(stair - 0.42, w));
    c = mix(c, u_c0, ink(stair - 0.28, w));
    c = mix(c, u_c2, ink(stair - 0.14, w));
    c = mix(c, u_c0, ink(abs(q.y - 0.46) - 0.03, w));
  }
  float thread = 0.93 + 0.07 * sin(p.x * 80.0) * sin(p.y * 80.0) * (1.0 - smoothstep(0.01, 0.04, w));
  return c * thread;
}

// Mali: pale hand-drawn lines on mud brown.
float3 bogolan(float2 p, float w) {
  p.x += 0.02 * sin(p.y * 9.0);
  float row = floor(p.y);
  float2 f = fract(p) - 0.5;
  float kind = mod(row, 4.0);
  float d;
  if (kind < 0.5) {
    d = abs(abs(fract(p.x * 2.0) - 0.5) * 0.9 - f.y * 0.8 - 0.2) - 0.07;
  } else if (kind < 1.5) {
    d = length(float2(fract(p.x * 2.0) - 0.5, f.y * 2.0)) - 0.22;
  } else if (kind < 2.5) {
    float a = min(abs(f.x + f.y), abs(f.x - f.y)) * 0.7;
    d = max(a - 0.055, max(abs(f.x), abs(f.y)) - 0.36);
  } else {
    d = abs(abs(f.x) + abs(f.y) - 0.32) - 0.05;
  }
  float3 ground = mix(u_c0, u_c2, step(2.5, kind) * 0.8);
  float3 c = mix(ground, u_c1, ink(d, w));
  return mix(c, u_c3, ink(0.46 - abs(f.y), w));
}

float3 cloth(float2 p, float w) {
  w = max(w, 0.004);
  float3 c = u_cloth < 0.5 ? samakaka(p, w) : u_cloth < 1.5 ? kente(p, w) : bogolan(p, w);
  float3 mean = u_c0 * 0.4 + u_c1 * 0.25 + u_c2 * 0.2 + u_c3 * 0.15;
  return mix(c, mean, smoothstep(0.35, 0.9, w));
}

float profile(float h) {
  float r = mix(0.028, 0.0605, smoothstep(0.0, 0.114, h));
  r = mix(r, 0.0235, smoothstep(0.125, 0.25, h));
  r = mix(r, 0.0325, smoothstep(0.26, 0.335, h));
  float cap = clamp((h - 0.342) / 0.038, 0.0, 1.0);
  return r * sqrt(max(0.0, 1.0 - cap * cap));
}

float3 unspin(float3 v, float4 q) {
  float3 t = 2.0 * cross(-q.xyz, v);
  return v + q.w * t + cross(-q.xyz, t);
}

// Turns a leaning pin's surface direction back upright.
float3 upright(float3 v, float3 a) {
  float3 w = float3(-a.z, 0.0, a.x);
  float3 c = cross(w, v);
  return v + c + cross(w, c) / (1.0 + max(a.y, 0.0));
}

float sphere(float3 ro, float3 rd) {
  float3 oc = ro - u_ball;
  float b = dot(oc, rd);
  float h = b * b - dot(oc, oc) + BR * BR;
  return h < 0.0 ? 1e5 : -b - sqrt(h);
}

float3 light(float3 base, float3 n, float3 rd, float gloss) {
  float3 l = normalize(float3(-0.35, 0.8, -0.5));
  float diff = 0.42 + 0.62 * max(dot(n, l), 0.0);
  float spec = pow(max(dot(n, normalize(l - rd)), 0.0), 48.0) * gloss;
  return base * diff + spec;
}

float3 ballColor(float3 p, float3 rd, float px) {
  float3 n = (p - u_ball) / BR;
  float3 m = unspin(n, u_spin);
  // Pattern wrapped round the ball as a broad band, plain at the poles.
  float2 uv = float2(atan(m.z, m.y) * 1.2732, m.x * 2.6 + 0.5);
  float w = px / BR * 1.6;
  float3 c = cloth(uv * 1.0 + float2(0.0, 1.0), w);
  c = mix(c, u_c1, smoothstep(0.62, 0.62 + w, abs(m.x)));
  c = mix(c, u_c2, ink(abs(abs(m.x) - 0.64) - 0.025, w));
  float holes = min(length(m - normalize(float3(0.16, 0.9, -0.42))),
    min(length(m - normalize(float3(-0.16, 0.9, -0.42))), length(m - normalize(float3(0.0, 0.98, -0.05)))));
  c = mix(c, u_dark * 0.4, ink(holes - 0.1, w));
  float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
  return light(c, n, rd, 0.7) + rim * 0.18 * u_c2;
}

float3 wall(float3 ro, float3 rd, float px) {
  float tb = rd.z > 0.001 ? (BACK - ro.z) / rd.z : 1e5;
  float ts = abs(rd.x) > 0.0001 ? ((rd.x > 0.0 ? SW : -SW) - ro.x) / rd.x : 1e5;
  float t = min(tb, ts);
  float3 p = ro + rd * t;
  float w = px * t;
  float3 c;
  if (tb < ts) {
    // The hung cloth above the pit.
    c = cloth(float2(p.x, p.y - 0.72) * 3.0, w * 3.0);
    float glow = exp(-dot(p.xy - float2(0.0, 1.05), p.xy - float2(0.0, 1.05)) * 0.55);
    c *= 0.45 + 0.75 * glow;
    float trim = abs(p.y - 0.69) - 0.03;
    c = mix(c, u_c2 * 1.05, ink(trim, w));
    if (p.y < 0.66) c = abs(p.x) < GW ? u_dark * 0.35 : mix(u_c1, u_wood, 0.5) * 0.35;
  } else {
    // Earth walls with a painted frieze.
    float3 earth = mix(u_c1, u_wood, 0.45) * 0.5;
    c = earth * (0.8 + 0.2 * hash(floor(p.z * 2.0) + 3.0));
    float band = abs(p.y - 0.62) - 0.24;
    if (band < 0.0) c = cloth(float2(p.z, p.y - 0.38) * 4.2, w * 4.2) * 0.72;
    c = mix(c, u_c2 * 0.8, ink(abs(band) - 0.015, w));
    c *= 0.5 + 0.5 * smoothstep(-1.0, 9.0, p.z);
  }
  return mix(c, u_dark, smoothstep(1.5, 3.1, p.y));
}

float3 woodColor(float3 p, float w) {
  float board = floor(p.x / 0.0272);
  float len = floor(p.z * 0.7 + hash(board) * 5.0);
  float3 c = u_wood * (0.86 + 0.24 * hash(board * 7.0 + len));
  c *= 0.97 + 0.03 * sin(p.x * 900.0 + 3.0 * sin(p.z * 3.0)) * (1.0 - smoothstep(0.001, 0.006, w));
  float seam = abs(fract(p.x / 0.0272) - 0.5) * 0.0272;
  c *= 1.0 - 0.22 * ink(0.0126 - seam, w * 2.0) * (1.0 - smoothstep(0.004, 0.02, w));
  // Arrows, in the cloth's red and black.
  float k = clamp(floor(p.x / 0.15 + 0.5), -3.0, 3.0);
  float2 a = float2(p.x - k * 0.15, p.z - (2.75 - abs(k) * 0.2));
  float arrow = max(abs(a.x) * 3.2 + a.y - 0.1, -a.y - 0.1);
  c = mix(c, u_c0, ink(arrow, w * 2.0));
  c = mix(c, u_c1, ink(arrow + 0.05, w * 2.0));
  // Foul line.
  c = mix(c, u_c0, ink(abs(p.z + 0.16) - 0.035, w));
  c = mix(c, u_c2, ink(abs(p.z + 0.16) - 0.015, w));
  // Aim: beads running from the ball.
  if (u_aim > 0.0) {
    float2 b = float2(p.x - u_ball.x, fract(p.z * 4.0) * 0.25 - 0.125);
    float bead = max(length(b) - 0.018, max(0.2 - p.z, p.z - 2.1));
    c = mix(c, u_white, ink(bead, w * 1.5) * u_aim * (1.0 - smoothstep(1.0, 2.1, p.z)));
  }
  return c;
}

half4 main(float2 frag) {
  float2 s = (frag - 0.5 * u_res) / u_focal;
  float3 rd = normalize(float3(s.x, -s.y * u_pitch.x - u_pitch.y, u_pitch.x - s.y * u_pitch.y));
  float3 ro = u_cam;
  float px = 1.0 / u_focal;
  float best = 1e5;
  float3 col = float3(0.0);
  bool rack = frag.x > u_box.x && frag.y > u_box.y && frag.x < u_box.z && frag.y < u_box.w;

  // --- Floor
  float t = rd.y < -0.0001 ? -ro.y / rd.y : 1e5;
  float3 p = ro + rd * t;
  float ax = abs(p.x);
  bool pit = ax < GW && p.z > DECK;
  if (t < 1e4 && ax < SW && p.z < BACK && !pit) {
    float w = px * t / max(0.25, -rd.y) * 0.5;
    best = t;
    float shade = 1.0;
    float gloss = 0.0;
    if (ax < LW) {
      col = woodColor(p, w);
      gloss = 0.16 + 0.3 * pow(1.0 - max(-rd.y, 0.0), 4.0);
    } else if (ax < GW) {
      // Sunk channel: the ray goes on to its bottom, or meets the far side.
      float t1 = -(ro.y + 0.09) / rd.y;
      float3 g = ro + rd * t1;
      float u = clamp((abs(g.x) - LW) / (GW - LW), 0.0, 1.0);
      col = u_c0 * 0.55 + u_wood * 0.16 * (1.0 - 4.0 * (u - 0.5) * (u - 0.5));
      col = mix(col, u_c2 * 0.7, ink(min(ax - LW, GW - ax) - 0.012, w));
      best = t1;
      p = g;
    } else {
      col = cloth(float2(p.x - GW, p.z) * 2.74, w * 2.74) * 0.82;
      col = mix(col, u_c2, ink(ax - GW - 0.02, w));
    }
    // Soft contact shadow under the ball.
    float2 bd = p.xz - u_ball.xz - float2(0.03, 0.02);
    if (u_ball.y > -0.2) shade *= 1.0 - 0.6 * exp(-dot(bd, bd) * 95.0);

    if (gloss > 0.0) {
      float3 rr = float3(rd.x, -rd.y, rd.z);
      float3 back = wall(p, rr, px * 2.5);
      float tb = sphere(p, rr);
      if (tb < 1e4 && tb > 0.0) back = ballColor(p + rr * tb, rr, px * t);
      if (rack) {
        for (int i = 0; i < 10; i++) {
          float3 b = u_pinPos[i];
          if (b.y < -1.0) continue;
          float3 a = u_pinAxis[i];
          float2 d = p.xz - b.xz - a.xz * 0.12;
          shade *= 1.0 - 0.45 * exp(-dot(d, d) * 260.0);
          // Closest approach of the mirrored ray to the pin's axis.
          float3 o = p - b;
          float ra = dot(rr, a);
          float oa = dot(o, a);
          float along = (oa - ra * dot(o, rr)) / max(0.02, 1.0 - ra * ra);
          along = clamp(along, 0.02, 0.36);
          float3 q = b + a * along - p;
          float tr = dot(q, rr);
          float miss = length(q - rr * tr) - profile(along);
          if (tr > 0.0) back = mix(back, u_white * 0.9, ink(miss, 0.02));
        }
      }
      col = mix(col, back, gloss);
    }
    // The rack is under its own lamp; the approach is dim.
    float lamp = 0.62 + 0.5 * smoothstep(3.5, 7.6, p.z) + 0.18 * exp(-p.z * p.z * 0.6);
    col *= shade * lamp;
  } else {
    col = wall(ro, rd, px);
    best = rd.z > 0.0 ? (BACK - ro.z) / rd.z : 1e5;
    // Looking down past the deck: the open pit.
    if (pit && t < 1e4 && p.z < BACK) col = u_dark * 0.35;
  }

  // --- Ball
  float tb = sphere(ro, rd);
  if (tb > 0.0 && tb < best) {
    float3 c = ballColor(ro + rd * tb, rd, px * tb);
    col = c * (0.8 + 0.25 * smoothstep(4.0, 7.6, u_ball.z));
    best = tb;
  }

  // --- Pins
  if (rack) {
    for (int i = 0; i < 10; i++) {
      float3 b = u_pinPos[i];
      if (b.y < -1.0) continue;
      float3 a = u_pinAxis[i];
      float3 o = ro - b - a * 0.19;
      float mid = -dot(o, rd);
      float near = dot(o, o) - mid * mid;
      if (near > 0.0425 || mid > best + 0.25) continue;
      float half_ = sqrt(0.0425 - near);
      float tt = mid - half_;
      float end = mid + half_;
      o = ro - b;
      float h = 0.0;
      float d = 1.0;
      for (int k = 0; k < 18; k++) {
        float3 q = o + rd * tt;
        h = dot(q, a);
        float r = length(q - a * h);
        float over = max(-h, h - 0.38);
        d = max((r - profile(clamp(h, 0.0, 0.38))) * 0.8, over);
        if (d < 0.0012 || tt > end) break;
        tt += max(d, 0.0008);
      }
      if (d < 0.004 && tt < best) {
        float3 q = o + rd * tt;
        float3 side = normalize(q - a * h);
        float slope = (profile(min(h + 0.004, 0.38)) - profile(max(h - 0.004, 0.0))) / 0.008;
        float3 n = normalize(side - a * clamp(slope, -6.0, 6.0));
        if (h < 0.002) n = -a;
        float w = px * tt;
        float3 c = u_white;
        // A strip of the cloth round the belly, two threads round the neck.
        float3 m = upright(side, a);
        float turn = atan(m.x, -m.z) * 1.2732;
        float belt = abs(h - 0.115) - 0.03;
        c = mix(c, cloth(float2(turn, (h - 0.085) * 16.67 + 1.0), w * 16.67), ink(belt, w));
        c = mix(c, u_c2, ink(abs(belt) - 0.003, w));
        c = mix(c, u_c1, ink(abs(h - 0.262) - 0.008, w));
        c = mix(c, u_c0, ink(abs(h - 0.238) - 0.006, w));
        col = light(c, n, rd, 0.45);
        col *= 0.72 + 0.28 * smoothstep(0.0, 0.12, b.y + a.y * h + 0.04);
        best = tt;
      }
    }
  }

  float2 v = frag / u_res - 0.5;
  col *= 1.0 - 0.55 * dot(v, v);
  return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}
`;

export const CLOTHS = ['samakaka', 'kente', 'bogolan'] as const;

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** The colours of a scene; they change only with the cloth. */
export interface SceneColors {
  u_cloth: number;
  u_c0: number[];
  u_c1: number[];
  u_c2: number[];
  u_c3: number[];
  u_wood: number[];
  u_white: number[];
  u_dark: number[];
}

/** One recorded frame at a fractional position, blended with the next. */
export function sampleFrame(frames: readonly number[], position: number): number[] {
  'worklet';
  const last = frames.length / FRAME_FLOATS - 1;
  const at = Math.min(last, Math.max(0, position));
  const i = Math.floor(at);
  const k = at - i;
  const a = i * FRAME_FLOATS;
  const b = Math.min(last, i + 1) * FRAME_FLOATS;
  const out: number[] = [];
  // q and -q are the same turn; blend towards the nearer one.
  let dot = 0;
  for (let n = 3; n < BALL_FLOATS; n++) dot += frames[a + n] * frames[b + n];
  for (let n = 0; n < FRAME_FLOATS; n++) {
    const flip = n >= 3 && n < BALL_FLOATS && dot < 0 ? -1 : 1;
    out.push(frames[a + n] * (1 - k) + frames[b + n] * flip * k);
  }
  const len = Math.hypot(out[3], out[4], out[5], out[6]) || 1;
  for (let n = 3; n < BALL_FLOATS; n++) out[n] /= len;
  return out;
}

/**
 * Camera and object uniforms for one frame.
 *
 * The camera walks after the ball and stops short of the rack. `follow` 0
 * keeps it at the foul line, for people who asked for less motion.
 */
export function sceneUniforms(
  frame: readonly number[],
  width: number,
  height: number,
  colors: SceneColors,
  aim: number,
  follow: number,
) {
  'worklet';
  const reach = Math.min(1, Math.max(0, frame[2] / 6.5)) * follow;
  const ease = reach * reach * (3 - 2 * reach);
  const cam = [frame[0] * 0.25 * (1 - ease), 1.12 - 0.02 * ease, -1.75 + 6.55 * ease];
  const pitch = 0.17 + 0.09 * ease;
  const cos = Math.cos(pitch);
  const sin = Math.sin(pitch);
  // Wide screens would push the lane off the top; fit by the shorter side.
  const focal = Math.min(height * 0.95, width * 1.75);

  // Screen box of everything a pin can reach.
  let x0 = width;
  let y0 = height;
  let x1 = 0;
  let y1 = 0;
  for (let i = 0; i < 8; i++) {
    const x = (i & 1 ? 1 : -1) * 0.95 - cam[0];
    const y = (i & 2 ? 0.95 : -0.55) - cam[1];
    const z = Math.max(0.05, (i & 4 ? 9.6 : LANE.headPin - 0.45) - cam[2]);
    const depth = Math.max(0.05, z * cos - y * sin);
    const sx = width / 2 + (x / depth) * focal;
    const sy = height / 2 - ((y * cos + z * sin) / depth) * focal;
    x0 = Math.min(x0, sx);
    x1 = Math.max(x1, sx);
    y0 = Math.min(y0, sy);
    y1 = Math.max(y1, sy);
  }

  const pinPos: number[] = [];
  const pinAxis: number[] = [];
  for (let i = BALL_FLOATS; i < FRAME_FLOATS; i += 6) {
    pinPos.push(frame[i], frame[i + 1], frame[i + 2]);
    const len = Math.hypot(frame[i + 3], frame[i + 4], frame[i + 5]) || 1;
    // A pin lies on its belly, not on its axis.
    const lift = 0.055 * Math.hypot(frame[i + 3], frame[i + 5]);
    pinPos[pinPos.length - 2] += lift;
    pinAxis.push(frame[i + 3] / len, frame[i + 4] / len, frame[i + 5] / len);
  }

  return {
    u_res: [width, height],
    u_cam: cam,
    u_pitch: [cos, sin],
    u_focal: focal,
    u_box: [x0, y0, x1, y1],
    u_ball: [frame[0], frame[1], frame[2]],
    u_spin: [frame[3], frame[4], frame[5], frame[6]],
    u_pinPos: pinPos,
    u_pinAxis: pinAxis,
    u_aim: aim,
    ...colors,
  };
}
