/**
 * The pictures that a filter is tried on when nobody has given one of their own:
 * two friends, a bay at the end of the day, and a table. Drawn here, so that they
 * are ours and nobody's face goes to anybody's phone.
 *
 * They are walked through ray by ray, which is much for a processor, so they are
 * drawn by our own engine, as modules/zwo-lens/tests/build.sh makes it:
 *
 *   bun scripts/lens-samples.ts <folder of draw>            write them in assets/lens-samples
 *   SCALE=0.4 OUT=/tmp bun … <folder of draw> friends       only that one, small, somewhere else
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { written } from '@/data/lens/program';
import { writePng } from '@/data/lens/png';

const SCALE = process.env.SCALE ?? '1';
const OUT = process.env.OUT ?? 'assets/lens-samples';
const [WIDTH, HEIGHT] = [900, 1200].map((v) => Math.round(v * Number(SCALE)));

const COMMON = `
uniform float2 size;

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float ball(float3 p, float r) { return length(p) - r; }
float egg(float3 p, float3 r) {
  float k = length(p / r);
  return k * (k - 1.0) / max(length(p / (r * r)), 0.0001);
}
float pill(float3 p, float3 a, float3 b, float r) {
  float3 pa = p - a;
  float3 ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - r;
}
float hash(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1, 0)), f.x), mix(hash(i + float2(0, 1)), hash(i + float2(1, 1)), f.x), f.y);
}
float3 toScreen(float3 c) {
  c = max(c, 0.0);
  c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(c, float3(1.0 / 2.2));
}
`;

/** What walks along a ray, and how what it meets is lit. The scene gives \`map\`, \`paint\` and \`behind\`. */
const WALK = `
float3 normalAt(float3 p) {
  float2 e = float2(0.0012, 0.0);
  return normalize(float3(map(p + e.xyy).x - map(p - e.xyy).x, map(p + e.yxy).x - map(p - e.yxy).x, map(p + e.yyx).x - map(p - e.yyx).x));
}
float shade(float3 p, float3 to) {
  float lit = 1.0;
  float t = 0.03;
  for (int i = 0; i < 26; i++) {
    float h = map(p + to * t).x;
    lit = min(lit, 0.5 + 0.5 * h / (0.11 * t));
    if (lit < 0.0) break;
    t += clamp(h, 0.02, 0.2);
  }
  lit = max(lit, 0.0);
  return lit * lit * (3.0 - 2.0 * lit);
}
float corners(float3 p, float3 n) {
  float sum = 0.0;
  float w = 1.0;
  for (int i = 1; i < 6; i++) {
    float h = 0.045 * float(i);
    sum += (h - map(p + n * h).x) * w;
    w *= 0.72;
  }
  return clamp(1.0 - 2.3 * sum, 0.0, 1.0);
}
half4 main(float2 at) {
  float3 all = float3(0.0);
  for (int s = 0; s < 4; s++) {
    float2 jitter = float2(s == 1 || s == 3 ? 0.5 : 0.0, s > 1 ? 0.5 : 0.0) - 0.25;
    float2 uv = (at + jitter - size * 0.5) / size.x;
    uv.y = -uv.y;
    float3 ro = float3(0.0, EYE, NEAR);
    float3 rd = normalize(float3(uv * 0.62, -1.0) + float3(0.0, LOOK, 0.0));
    float t = 2.0;
    float2 hit = float2(1.0, 0.0);
    for (int i = 0; i < 90; i++) {
      hit = map(ro + rd * t);
      if (hit.x < 0.0006 * t || t > 9.0) break;
      t += hit.x * 0.86;
    }
    float3 c = behind(uv);
    if (t < 9.0) {
      float3 p = ro + rd * t;
      float3 n = normalAt(p);
      float4 mat = paint(p, n, hit.y);
      float3 key = normalize(float3(-0.75, 0.62, 0.72));
      float3 rim = normalize(float3(0.95, 0.35, -0.55));
      float wrap = 0.28;
      float d = saturate((dot(n, key) + wrap) / (1.0 + wrap)) * mix(0.25, 1.0, shade(p + n * 0.012, key));
      float o = corners(p, n);
      float3 light = float3(2.6, 2.05, 1.55) * d + float3(0.42, 0.52, 0.72) * (0.55 + 0.45 * n.y) * o + float3(0.35, 0.2, 0.12) * saturate(-n.y * 0.5 + 0.35) * o;
      float edge = pow(saturate(1.0 + dot(rd, n)), 3.0);
      light += float3(1.5, 0.75, 0.42) * saturate(dot(n, rim)) * o * 0.8;
      c = mat.rgb * light;
      float3 h = normalize(key - rd);
      c += float3(1.0, 0.9, 0.78) * pow(saturate(dot(n, h)), mix(18.0, 90.0, mat.w)) * mat.w * 0.9 * d;
      c += float3(0.8, 0.62, 0.55) * edge * 0.22 * o;
    }
    all += toScreen(c * GAIN);
  }
  float2 q = at / size - 0.5;
  float3 c = all * 0.25;
  c *= 1.0 - 0.22 * dot(q, q);
  c += (hash(at + 7.0) - 0.5) / 255.0;
  return half4(half3(saturate(c)), 1.0);
}
`;

const FRIENDS = `
const float EYE = 0.0;
const float LOOK = -0.045;
const float NEAR = 4.45;
const float GAIN = 0.5;
${COMMON}
// Somebody: a head and what is on it. \`who\` is 0 for the one on the left.
float2 least(float2 a, float2 b) { return a.x < b.x ? a : b; }

float2 person(float3 p, float who) {
  float3 q = float3(abs(p.x), p.yz);
  float head = egg(p - float3(0, 0.06, 0), float3(0.47, 0.565, 0.49));
  head = smin(head, egg(p - float3(0, -0.22, 0.05), float3(0.36, 0.35, 0.39)), 0.16);
  head = smin(head, ball(q - float3(0.27, -0.12, 0.29), 0.13), 0.14);
  head = smin(head, pill(p, float3(0, 0.06, 0.45), float3(0, -0.075, 0.535), 0.045), 0.075);
  head = smin(head, ball(q - float3(0.05, -0.085, 0.49), 0.042), 0.04);
  head = smin(head, egg(q - float3(0.475, 0.0, -0.02), float3(0.06, 0.125, 0.09)), 0.035);
  head = smin(head, pill(p, float3(0, -0.42, -0.06), float3(0, -0.8, -0.1), 0.185), 0.12);
  // The mouth: two lips that go up at the ends.
  float bend = q.x * q.x * 2.1;
  float3 m = p - float3(0, -0.252 + bend, 0.452 - q.x * q.x * 1.1);
  float upper = egg(m - float3(0, 0.018, 0), float3(0.16, 0.024, 0.045));
  float lower = egg(m + float3(0, 0.022, -0.004), float3(0.14, 0.032, 0.05));
  float lips = min(upper, lower);
  float2 r = float2(head, 1.0 + who);
  r = least(r, float2(smin(lips, head + 0.012, 0.012), 3.0 + who));
  // Eyes, and the lids over them.
  r = least(r, float2(ball(q - float3(0.178, 0.075, 0.375), 0.088), 5.0));
  float lid = max(ball(q - float3(0.178, 0.077, 0.372), 0.097), -(p.y - 0.13 + (q.x - 0.178) * (q.x - 0.178) * 3.0));
  r = least(r, float2(smin(lid, head, 0.02), 1.0 + who));
  r = least(r, float2(min(min(pill(q, float3(0.102, 0.262, 0.448), float3(0.155, 0.286, 0.43), 0.0145), pill(q, float3(0.155, 0.286, 0.43), float3(0.215, 0.285, 0.4), 0.014)), pill(q, float3(0.215, 0.285, 0.4), float3(0.278, 0.252, 0.355), 0.0125)), 6.0));
  if (who < 0.5) {
    // Hair, round and full.
    float3 h = p - float3(0, 0.36, -0.13);
    float curls = sin(h.x * 34.0) * sin(h.y * 34.0 + 1.0) * sin(h.z * 34.0 + 2.0);
    float hair = egg(h, float3(0.68, 0.6, 0.6)) - 0.016 * curls;
    hair = max(hair, -(egg(p - float3(0, -0.12, 0.42), float3(0.45, 0.5, 0.52))));
    r = least(r, float2(hair, 6.0));
    r = least(r, float2(length(float2(length(q.xy - float2(0.5, -0.24)) - 0.095, p.z + 0.02)) - 0.017, 9.0));
  } else {
    // A cloth tied around the head, with its knot.
    float3 h = p - float3(0, 0.33, -0.05);
    float cloth = egg(h, float3(0.545, 0.43, 0.545));
    cloth = max(cloth, -(p.y - 0.245 - p.z * 0.08));
    float folds = 0.009 * sin((h.y + h.x * 0.5) * 46.0);
    r = least(r, float2(cloth + folds, 7.0));
    float knot = smin(egg(p - float3(0.2, 0.77, 0.16), float3(0.21, 0.13, 0.13)), egg(p - float3(-0.12, 0.8, 0.13), float3(0.2, 0.12, 0.12)), 0.05);
    r = least(r, float2(smin(knot + folds, cloth + folds, 0.05), 7.0));
    r = least(r, float2(ball(q - float3(0.505, -0.17, 0.0), 0.036), 9.0));
  }
  // The shoulders.
  float chest = egg(p - float3(0, -1.42, -0.12), float3(0.86, 0.68, 0.46));
  chest = max(chest, -egg(p - float3(0, -0.72, 0.1), float3(0.31, 0.2, 0.42)));
  r = least(r, float2(chest, who < 0.5 ? 8.0 : 10.0));
  return r;
}

float3 turned(float3 p, float a, float tilt) {
  float2 xz = float2(p.x * cos(a) - p.z * sin(a), p.x * sin(a) + p.z * cos(a));
  p = float3(xz.x, p.y, xz.y);
  return float3(p.x * cos(tilt) - p.y * sin(tilt), p.x * sin(tilt) + p.y * cos(tilt), p.z);
}
float3 left(float3 p) { return turned(p - float3(-0.47, 0.22, 0.0), 0.16, 0.1); }
float3 right(float3 p) { return turned(p - float3(0.5, -0.03, 0.34), -0.2, -0.09); }

float2 map(float3 p) {
  return least(person(left(p), 0.0), person(right(p), 1.0));
}

float weave(float2 p, float2 cell) {
  float2 q = p / cell;
  float2 i = floor(q);
  float2 f = abs(q - i - 0.5);
  float d = f.x + f.y;
  return smoothstep(0.46, 0.44, d) - smoothstep(0.3, 0.28, d) + smoothstep(0.16, 0.14, d);
}

float4 paint(float3 p, float3 n, float what) {
  float3 l = left(p);
  float3 r = right(p);
  if (what < 1.5) {
    float red = exp(-dot(abs(float3(abs(l.x), l.yz)) - float3(0.27, 0.12, 0.36), abs(float3(abs(l.x), l.yz)) - float3(0.27, 0.12, 0.36)) * 34.0);
    return float4(mix(float3(0.135, 0.062, 0.036), float3(0.2, 0.062, 0.038), red * 0.6), 0.34);
  }
  if (what < 2.5) {
    float3 q = float3(abs(r.x), r.yz) - float3(0.27, -0.12, 0.37);
    return float4(mix(float3(0.6, 0.31, 0.185), float3(0.68, 0.24, 0.16), exp(-dot(q, q) * 30.0) * 0.65), 0.24);
  }
  if (what < 3.5) return float4(0.24, 0.06, 0.05, 0.5);
  if (what < 4.5) return float4(0.56, 0.14, 0.115, 0.5);
  if (what < 5.5) {
    float3 e = l.x > -0.62 && l.x < 0.55 && length(l) < 0.75 ? l : r;
    // Both look at whoever looks at them.
    float3 eye = float3(e.x > 0.0 ? 0.178 : -0.178, 0.075, 0.375);
    float3 from = float3(0.0, EYE, NEAR);
    float3 to = normalize((length(l) < 0.75 ? left(from) : right(from)) - eye);
    float d = length(e - eye - to * 0.088);
    float iris = smoothstep(0.05, 0.047, d);
    float pupil = smoothstep(0.024, 0.021, d);
    float3 c = mix(float3(0.82, 0.8, 0.77), float3(0.12, 0.055, 0.028), iris);
    return float4(mix(c, float3(0.008), pupil), 0.95);
  }
  if (what < 6.5) return float4(0.018, 0.013, 0.012, 0.16);
  if (what < 7.5) {
    float2 at = float2(atan(r.x, r.z + 0.3) * 0.62, r.y + r.x * 0.35);
    float w = weave(at, float2(0.13, 0.11));
    return float4(mix(float3(0.62, 0.1, 0.04), float3(0.86, 0.5, 0.09), w), 0.12);
  }
  if (what < 8.5) {
    float2 at = float2(l.x, l.y);
    float band = smoothstep(0.03, 0.026, abs(at.y + 1.03 + at.x * at.x * 0.12));
    float3 c = mix(float3(0.09, 0.26, 0.3), float3(0.88, 0.62, 0.22), band * step(0.5, fract(at.x * 9.0)));
    return float4(c, 0.1);
  }
  if (what < 9.5) return float4(0.85, 0.52, 0.16, 1.0);
  float2 at = float2(r.x, r.y);
  return float4(mix(float3(0.83, 0.76, 0.66), float3(0.72, 0.6, 0.5), 0.5 * smoothstep(0.48, 0.5, abs(fract(at.x * 13.0) - 0.5)) ), 0.08);
}

float3 behind(float2 uv) {
  // A wall in the late sun, and the light of the street out of focus on it.
  float3 c = mix(float3(0.34, 0.15, 0.085), float3(0.72, 0.4, 0.2), smoothstep(-0.7, 0.7, uv.y * 0.8 - uv.x * 0.6));
  float slant = uv.x * 0.8 + uv.y * 0.45;
  float shaft = smoothstep(-0.36, -0.2, slant) * smoothstep(0.12, -0.04, slant);
  c += float3(0.55, 0.32, 0.14) * shaft * 0.7;
  for (int i = 0; i < 9; i++) {
    float f = float(i);
    float2 at = float2(hash(float2(f, 1.0)) - 0.5, hash(float2(f, 5.0)) * 0.72 - 0.06) * float2(1.05, 0.95);
    float r = 0.035 + 0.05 * hash(float2(f, 9.0));
    float d = length(uv - at);
    float disc = smoothstep(r, r - 0.012, d) * (0.55 + 0.45 * smoothstep(r * 0.5, r, d));
    c += mix(float3(0.9, 0.42, 0.14), float3(0.25, 0.62, 0.6), step(0.68, hash(float2(f, 3.0)))) * disc * 0.3;
  }
  return c;
}
${WALK}`;

const BAY = `
${COMMON}
float hills(float x, float from, float high) {
  return high * (0.5 + 0.28 * sin(x * 3.1 + from) + 0.16 * sin(x * 7.3 + from * 2.3) + 0.06 * sin(x * 17.0 + from));
}
float clouds(float2 p) {
  float sum = 0.0;
  float w = 0.5;
  for (int i = 0; i < 6; i++) {
    sum += noise(p) * w;
    p = p * 2.03 + 11.7;
    w *= 0.5;
  }
  return sum;
}
float3 sky(float2 p) {
  float up = saturate((p.y - 0.42) / 0.58);
  float3 c = mix(float3(1.5, 0.62, 0.2), float3(0.95, 0.36, 0.26), smoothstep(0.0, 0.22, up));
  c = mix(c, float3(0.33, 0.24, 0.42), smoothstep(0.16, 0.6, up));
  c = mix(c, float3(0.09, 0.13, 0.32), smoothstep(0.5, 1.0, up));
  float2 sun = float2(0.62, 0.475);
  float d = length((p - sun) * float2(0.75, 1.0));
  c += float3(1.6, 0.75, 0.22) * exp(-d * 5.5) * 0.75;
  float n = clouds(float2(p.x * 2.4, p.y * 9.0) + 3.0);
  float m = smoothstep(0.46, 0.72, n) * smoothstep(0.46, 0.6, p.y) * smoothstep(1.05, 0.7, p.y);
  float lit = smoothstep(0.75, 0.42, n) * exp(-d * 1.7);
  c = mix(c, mix(float3(0.3, 0.16, 0.25), float3(2.2, 0.95, 0.42), lit), m * 0.82);
  c = mix(c, float3(3.4, 2.3, 1.1), smoothstep(0.043, 0.040, d));
  return c;
}
// A palm: a trunk that leans, and leaves that hang from the top of it.
float palm(float2 p, float2 foot, float high, float leanBy) {
  float2 q = p - foot;
  float t = saturate(q.y / high);
  float x = leanBy * t * t;
  float trunk = smoothstep(0.0016, 0.0, abs(q.x - x) - mix(0.0085, 0.0045, t)) * step(0.0, q.y) * step(q.y, high);
  float2 top = q - float2(leanBy, high);
  float leaves = 0.0;
  for (int i = 0; i < 9; i++) {
    float a = -0.5 + float(i) * 0.52;
    float2 way = float2(cos(a), sin(a) * 0.6 + 0.15);
    float along = dot(top, way) / dot(way, way);
    float s = saturate(along / 0.17);
    float2 on = way * along - float2(0, s * s * 0.12);
    float2 off = top - on;
    float comb = 0.8 + 0.2 * sin(along * 700.0);
    float wide = 0.0125 * pow(sin(s * 2.9 + 0.12), 0.7) * comb;
    leaves = max(leaves, smoothstep(0.0018, 0.0, length(off) - wide) * step(0.0, along) * step(along, 0.17));
  }
  return max(trunk, leaves);
}
half4 main(float2 at) {
  float3 all = float3(0.0);
  for (int s = 0; s < 4; s++) {
    float2 jitter = float2(s == 1 || s == 3 ? 0.5 : 0.0, s > 1 ? 0.5 : 0.0);
    float2 p = float2((at.x + jitter.x) / size.x, 1.0 - (at.y + jitter.y) / size.y);
    float line = 0.425;
    float3 c;
    if (p.y > line) {
      c = sky(p);
      float far = hills(p.x, 1.0, 0.05) * smoothstep(0.75, 0.1, p.x);
      c = mix(c, float3(0.42, 0.2, 0.26), smoothstep(0.002, 0.0, p.y - line - far));
      float near = hills(p.x, 4.0, 0.036) * smoothstep(0.45, 0.0, p.x);
      c = mix(c, float3(0.16, 0.09, 0.15), smoothstep(0.002, 0.0, p.y - line - near));
    } else {
      // The water: the sky, broken by waves that are wider the nearer they are.
      float deep = (line - p.y) / line;
      float far = 1.0 / (deep * 5.0 + 0.045);
      float2 w = float2((p.x - 0.5) * far * 3.2, far * 9.0);
      float wave = noise(w * float2(1.5, 2.6)) + 0.5 * noise(w * float2(3.7, 6.1) + 4.0) + 0.25 * noise(w * float2(9.0, 15.0));
      float tilt = (wave / 1.75 - 0.5) * (0.1 + 0.3 * deep);
      float2 q = float2(p.x + tilt * 0.35, line + (line - p.y) * 0.95 + abs(tilt) * 0.7 + 0.008);
      c = sky(q) * mix(0.86, 0.42, deep) * float3(0.92, 0.97, 1.05);
      c = mix(c, float3(0.03, 0.09, 0.15), 0.18 + 0.42 * deep * saturate(0.5 + tilt * 4.0));
      float path = exp(-pow((p.x - 0.62) / (0.035 + deep * 0.16), 2.0));
      c += float3(2.6, 1.35, 0.5) * path * smoothstep(0.52, 0.82, wave / 1.75 + 0.1) * (1.0 - deep * 0.55);
    }
    // A boat with one man's worth of sail, going home.
    float2 b = (p - float2(0.36, line - 0.02)) * float2(1.0, 1.333);
    float hull = smoothstep(0.0015, 0.0, abs(b.y - 0.004 - b.x * b.x * 1.6) - 0.0085 + b.x * b.x * 1.1) * step(abs(b.x), 0.075);
    float mast = step(abs(b.x - 0.004), 0.0014) * step(0.0, b.y) * step(b.y, 0.152);
    float sail = step(0.02, b.y) * step(b.y, 0.15 - (b.x - 0.006) * 1.9) * step(0.006, b.x) * step(b.x, 0.07 - 0.1 * (b.y - 0.02) * (b.y - 0.02));
    c = mix(c, float3(0.62, 0.25, 0.12) + 0.5 * float3(0.5, 0.22, 0.06) * smoothstep(0.02, 0.12, b.y), sail);
    c = mix(c, float3(0.03, 0.02, 0.03), max(hull, mast));
    float shore = 0.10 + 0.05 * sin(p.x * 2.6 + 0.4) - 0.1 * smoothstep(0.35, 0.95, p.x);
    float3 sand = mix(float3(0.2, 0.1, 0.075), float3(0.42, 0.22, 0.13), noise(p * float2(420.0, 560.0)) * 0.3 + smoothstep(0.0, 0.12, p.y) * 0.5);
    c = mix(c, sand, smoothstep(0.006, 0.0, p.y - shore));
    c += float3(0.9, 0.5, 0.28) * smoothstep(0.007, 0.0, abs(p.y - shore - 0.004)) * 0.35;
    float trees = max(palm(p * float2(0.75, 1.0), float2(0.075, 0.12), 0.56, 0.085), palm(p * float2(0.75, 1.0), float2(0.03, 0.12), 0.42, 0.05));
    c = mix(c, float3(0.022, 0.016, 0.026), trees);
    all += toScreen(c * 0.62);
  }
  float3 c = all * 0.25 + (hash(at + 3.0) - 0.5) / 255.0;
  return half4(half3(saturate(c)), 1.0);
}`;

const TABLE = `
const float EYE = 1.7;
const float LOOK = -0.4;
const float NEAR = 4.6;
const float GAIN = 0.5;
${COMMON}
float2 least(float2 a, float2 b) { return a.x < b.x ? a : b; }
float mango(float3 p, float a) {
  p = float3(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a), p.z);
  return smin(egg(p, float3(0.33, 0.245, 0.24)), ball(p - float3(0.15, 0.05, 0), 0.17), 0.12);
}
float2 map(float3 p) {
  float2 r = float2(p.y + 0.8, 1.0);
  // A bowl of clay.
  float3 b = p - float3(0.1, -0.2, 0.0);
  float bowl = max(abs(egg(b, float3(0.98, 0.6, 0.98))) - 0.03, b.y - 0.05);
  r = least(r, float2(smin(bowl, max(length(b.xz) - 0.34, abs(b.y + 0.55) - 0.05), 0.06), 2.0));
  r = least(r, float2(mango(p - float3(-0.3, -0.1, 0.36), 0.5), 3.0));
  r = least(r, float2(mango(p - float3(0.44, -0.08, 0.34), -0.35), 4.0));
  r = least(r, float2(mango(p - float3(0.08, 0.16, 0.0), 0.15), 5.0));
  r = least(r, float2(ball(p - float3(-0.34, 0.02, -0.26), 0.27), 6.0));
  r = least(r, float2(ball(p - float3(0.52, 0.04, -0.28), 0.27), 6.5));
  // Half a passion fruit in front, and a lime beside it.
  float3 f = p - float3(-0.92, -0.6, 0.98);
  float skin = max(ball(f, 0.215), dot(f, normalize(float3(0.25, 0.8, 0.55))) - 0.03);
  r = least(r, float2(skin, 7.0));
  r = least(r, float2(egg(p - float3(1.0, -0.615, 0.95), float3(0.225, 0.185, 0.19)), 8.0));
  r = least(r, float2(egg(p - float3(0.66, -0.63, 1.22), float3(0.2, 0.17, 0.17)), 8.5));
  return r;
}
float4 paint(float3 p, float3 n, float what) {
  if (what < 1.5) {
    // A printed cloth.
    float2 q = p.xz * 1.65;
    float2 i = floor(q);
    float2 f = q - i - 0.5;
    float odd = mod(i.x + i.y, 2.0);
    float d = length(f);
    float3 c = mix(float3(0.055, 0.12, 0.27), float3(0.48, 0.07, 0.05), odd);
    float petals = 0.33 + 0.075 * cos(atan(f.y, f.x) * 8.0);
    c = mix(c, float3(0.86, 0.5, 0.11), smoothstep(petals + 0.012, petals, d));
    c = mix(c, float3(0.055, 0.12, 0.27), smoothstep(0.232, 0.222, d));
    c = mix(c, float3(0.86, 0.8, 0.68), smoothstep(0.112, 0.102, d));
    float rim = max(abs(f.x), abs(f.y));
    c = mix(c, float3(0.86, 0.8, 0.68), smoothstep(0.466, 0.474, rim));
    float thread = 0.93 + 0.07 * sin(p.x * 260.0) * sin(p.z * 260.0);
    return float4(c * thread, 0.03);
  }
  if (what < 2.5) return float4(mix(float3(0.36, 0.13, 0.065), float3(0.75, 0.52, 0.3), smoothstep(0.012, 0.006, abs(abs(p.y + 0.36) - 0.05)) + smoothstep(0.02, 0.014, abs(fract(atan(p.z, p.x - 0.1) * 5.1) - 0.5 + (p.y + 0.36) * 4.0)) * step(abs(p.y + 0.36), 0.045)), 0.18);
  if (what < 5.5) {
    float blush = smoothstep(-0.15, 0.3, p.y * 0.8 + p.x * (what < 3.5 ? -1.0 : 0.7) + 0.05);
    float3 c = mix(float3(0.88, 0.43, 0.05), what < 4.5 ? float3(0.68, 0.1, 0.05) : float3(0.3, 0.42, 0.06), blush * 0.85);
    return float4(c * (0.94 + 0.12 * noise(p.xy * 90.0)), 0.5);
  }
  if (what < 6.2) return float4(0.9, 0.33, 0.03, 0.42);
  if (what < 6.8) return float4(0.93, 0.4, 0.04, 0.42);
  if (what < 7.5) {
    float3 f = p - float3(-0.92, -0.6, 0.98);
    float3 up = normalize(float3(0.25, 0.8, 0.55));
    if (dot(n, up) < 0.9) return float4(0.2, 0.05, 0.1, 0.35);
    float r = length(f - up * dot(f, up));
    float2 q = float2(dot(f, normalize(cross(up, float3(1, 0, 0)))), dot(f, float3(1, 0, 0))) * 21.0;
    float seed = smoothstep(0.4, 0.28, length(fract(q) - 0.5));
    float3 c = mix(float3(0.95, 0.62, 0.08), float3(0.03, 0.025, 0.02), seed);
    c = mix(c, float3(0.9, 0.72, 0.66), smoothstep(0.158, 0.17, r));
    return float4(mix(c, float3(0.24, 0.05, 0.11), smoothstep(0.196, 0.203, r)), 0.85);
  }
  return float4(what < 8.2 ? float3(0.16, 0.36, 0.04) : float3(0.3, 0.46, 0.05), 0.5);
}
float3 behind(float2 uv) {
  return mix(float3(0.26, 0.3, 0.26), float3(0.62, 0.5, 0.33), smoothstep(-0.2, 0.7, uv.y - uv.x * 0.7));
}
${WALK}`;

const SCENES = { friends: FRIENDS, bay: BAY, table: TABLE };

const [folder, ...wanted] = process.argv.slice(2);
if (!folder) throw new Error('say where draw is');
mkdirSync(OUT, { recursive: true });
const work = mkdtempSync(path.join(tmpdir(), 'samples-'));
const blank = path.join(work, 'blank.png');
writeFileSync(blank, writePng(new Uint8Array(WIDTH * HEIGHT * 3), WIDTH, HEIGHT));
for (const [name, sksl] of Object.entries(SCENES)) {
  if (wanted.length && !wanted.includes(name)) continue;
  const program = path.join(work, `${name}.txt`);
  const stage = { sksl: `uniform shader image;\n${sksl}`, uniforms: [{ name: 'size', size: 2, source: { from: 'size' } }], looks: [{ name: 'image', of: 'image' }], around: false } as const;
  writeFileSync(program, written({ stages: [stage], pictures: [], starts: [], moves: false, touches: false } as unknown as Parameters<typeof written>[0]));
  const input = [`program ${program}`, 'wear 0 0 -1 -1 0', `photo ${blank} ${path.resolve(OUT, `${name}.jpg`)} 90`, ''].join('\n');
  const { stdout, stderr } = spawnSync(path.join(folder, 'draw'), { input, encoding: 'utf8' });
  console.log(name, stdout.trim(), stderr.trim());
}
