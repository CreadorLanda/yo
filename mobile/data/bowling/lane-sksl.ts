/**
 * The bowling lane, drawn live in one fragment shader: a lane, its two rails, a
 * panel behind the pins, the ball and the pins. Every colour comes in from the
 * theme (`paint.ts`), and around the lane there is nothing at all: the picture
 * is clear there and the app's own ground shows through, so the lane stands in
 * whatever theme the person has.
 *
 * No 3D engine: Skia is already in the app, so the game goes out over the air
 * (expo-gl or three would change the native runtime). No pictures either.
 * `scene.ts` says where everything is.
 */
export const LANE_SKSL = `
uniform float2 u_res;
uniform float3 u_cam;
uniform float2 u_pitch;
uniform float2 u_yaw;
uniform float u_focal;
uniform float u_fine;
uniform float4 u_box;
uniform float3 u_ball;
uniform float4 u_spin;
uniform float3 u_whirl;
uniform float3 u_pin[10];
uniform float4 u_rot[10];
uniform float3 u_dot[10];
uniform float u_aim;
uniform float u_chase;
uniform float u_glow;
uniform float u_seed;
uniform float u_oil;
uniform float3 u_room;
uniform float3 u_lane;
uniform float3 u_mark;
uniform float3 u_line;
uniform float3 u_deep;
uniform float3 u_high;
uniform float3 u_skin;
uniform float3 u_band;
uniform float3 u_one;
uniform float3 u_two;
uniform float u_cloth;

const float BR = 0.108;
const float3 KEY = float3(-0.55, 2.10, 5.40);
const float3 KEYC = float3(4.3, 4.15, 4.0);
const float PANEL = 9.55;
const float RAIL_IN = 0.770;
const float RAIL_OUT = 0.850;
const float RAIL_TOP = 0.050;
const float END = 9.50;

float ink(float d, float w) {
  return clamp(0.5 - d / w, 0.0, 1.0);
}

// Light into the colour on the screen. The theme's colours come out as they went in; only the highlights roll off.
float3 show(float3 c) {
  float3 high = 0.7 + 0.3 * (1.0 - exp(-(c - 0.7) / 0.3));
  return pow(max(mix(c, high, step(0.7, c)), 0.0), float3(0.45455));
}

float3 turn(float3 v, float4 q) {
  float3 t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

float3 back(float3 v, float4 q) {
  return turn(v, float4(-q.xyz, q.w));
}

float profile(float h) {
  if (h < 0.1143) {
    float t = max(h, 0.0) / 0.1143;
    return 0.0258 + 0.0347 * t * (1.6 - 0.2 * t - 0.4 * t * t);
  }
  if (h < 0.254) {
    float t = (h - 0.1143) / 0.1397;
    t *= 0.6 + 0.4 * t;
    return 0.0605 - 0.0377 * t * t * (3.0 - 2.0 * t);
  }
  if (h < 0.3429) {
    float t = (h - 0.254) / 0.0889;
    t *= 0.9 + 0.1 * t;
    return 0.0228 + 0.0095 * t * t * (3.0 - 2.0 * t);
  }
  float t = min((h - 0.3429) / 0.0381, 1.0);
  return 0.0323 * sqrt(1.0 - t * t);
}

// ---- What stands around the lane.

// How strong the light along the rails is at z: it runs beside the ball, and all of it answers a strike.
float running(float z) {
  float d = z - u_ball.z;
  return 0.75 + u_glow * 2.0 + u_chase * 2.2 * smoothstep(-1.6, -0.05, d) * smoothstep(0.35, 0.0, d);
}

// The panel behind the pins, and how much of the ray it stops.
float4 panel(float3 ro, float3 rd, float soft) {
  if (rd.z < 0.02) return float4(0.0);
  float t = (PANEL - ro.z) / rd.z;
  float3 q = ro + rd * t;
  float w = t / u_fine * 1.4 + soft;
  float2 k = abs(q.xy - float2(0.0, 0.40)) - float2(0.94, 0.84);
  float d = length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - 0.34;
  float2 g = q.xy - float2(0.0, 0.30);
  float3 c = mix(u_deep, u_high, 0.25 + 0.75 * exp(-dot(g, g) * 1.1));
  return float4(c, smoothstep(0.5, -0.5, d / w) * ink(-q.y, w));
}

// The pins still up, as ten dots on the panel.
float3 dots(float3 ro, float3 rd, float3 c) {
  float t = (PANEL - ro.z) / rd.z;
  float2 q = (ro + rd * t).xy;
  if (rd.z < 0.02 || abs(q.y - 1.17) > 0.4) return c;
  for (int i = 0; i < 10; i++) c = mix(c, float3(0.96), ink(length(q - u_dot[i].xy) - 0.040, t / u_fine * 1.4) * u_dot[i].z);
  return c;
}

// The light a mirror at p sees along d.
float3 studio(float3 p, float3 d, float soft) {
  float3 c = u_room * (0.6 + 0.4 * smoothstep(-0.2, 0.9, d.y));
  if (d.y > 0.02) {
    // One long lamp over the lane.
    float q = p.x + d.x * (2.3 - p.y) / d.y;
    float s = 0.05 + soft;
    c += 11.0 * smoothstep(0.36 + s, 0.36 - s, abs(q)) * smoothstep(0.10, 0.42, d.y);
  } else {
    float2 q = p.xz - d.xz * p.y / min(d.y, -0.001);
    c = mix(c, u_lane * 0.8, smoothstep(0.62, 0.50, abs(q.x)));
  }
  float4 b = panel(p, d, 0.05 + soft);
  c = mix(c, b.rgb, b.a);
  float2 e = d.xy / max(length(d.xy), 0.001);
  for (int i = 0; i < 2; i++) {
    float2 o = float2(i == 0 ? -0.81 : 0.81, RAIL_TOP) - p.xy;
    float t = dot(o, e), r = o.x * e.y - o.y * e.x;
    if (t > 0.0) c += u_line * running(p.z + d.z * t / max(length(d.xy), 0.05)) * 1.3 * exp(-r * r * mix(1400.0, 160.0, clamp(soft * 5.0, 0.0, 1.0)));
  }
  return c;
}

// The light that lands on a face looking along n.
float3 around(float3 n) {
  float up = 0.5 + 0.5 * n.y;
  return mix(float3(1.0), u_room / max(max(u_room.r, u_room.g), max(u_room.b, 0.02)), 0.14) * mix(0.16, 0.86, up * up)
    + u_lane * 0.42 * (1.0 - up) + u_line * 0.10 * abs(n.x) + u_high * 0.22 * max(n.z, 0.0);
}

// How much of the lamp over the pins gets to p: each pin, and the ball, covers a little of it.
float lit(float3 p, int skip, float near) {
  float3 l = KEY - p;
  float len = length(l);
  l /= len;
  float v = 1.0;
  if (u_ball.z > 6.4 && skip != 10) {
    float3 o = u_ball - p;
    float t = dot(o, l);
    if (t > 0.0) v *= smoothstep(-0.02 - 0.16 * t, 0.02 + 0.16 * t, length(o - l * t) - BR);
  }
  for (int i = 0; i < 10; i++) {
    if (i == skip) continue;
    float3 b = u_pin[i];
    if (b.y < -1.0) continue;
    float3 o = b - p;
    if (dot(o, o) > near) continue;
    float3 a = turn(float3(0.0, 1.0, 0.0), u_rot[i]);
    // The least distance between the ray and the pin's axis.
    float al = dot(a, l), oa = dot(o, a), ol = dot(o, l), den = max(1.0 - al * al, 0.02);
    float h = clamp((al * ol - oa) / den, 0.02, 0.36);
    float t = ol + al * h;
    if (t < 0.01) continue;
    v *= smoothstep(-0.012 - 0.14 * t, 0.012 + 0.14 * t, length(o + a * h - l * t) - profile(h));
  }
  return v;
}

float3 key(float3 p, float3 n) {
  float3 l = KEY - p;
  float d2 = dot(l, l);
  return KEYC * max(dot(n, l) / sqrt(d2), 0.0) / d2 * smoothstep(4.4, 6.4, p.z);
}

// ---- The ball.
float sphere(float3 ro, float3 rd, float3 c) {
  float3 oc = ro - c;
  float b = dot(oc, rd);
  float h = b * b - dot(oc, oc) + BR * BR;
  return h < 0.0 ? 1e5 : -b - sqrt(h);
}

// The one woven band: u counts its figures, v goes from -1 to 1 across it.
float3 weave(float u, float v, float w) {
  float x = fract(u) - 0.5, tooth = 1.0 - 2.0 * abs(x);
  if (u_cloth < 0.5) {
    // A row of diamonds, one touching the next.
    return mix(u_band, u_one, ink(2.0 * abs(x) + 1.15 * abs(v) - 0.80, w));
  }
  if (u_cloth < 1.5) {
    // Samakaka: one diamond inside another.
    float d = 2.0 * abs(x) + abs(v);
    return mix(mix(u_band, u_one, ink(d - 0.92, w)), u_two, ink(d - 0.48, w));
  }
  if (u_cloth < 2.5) {
    // Kente: blocks that take turns, warp then weft.
    float odd = step(0.5, fract(u * 0.5));
    float d = odd > 0.5 ? abs(abs(v) - 0.5) - 0.2 : abs(abs(x) - 0.22) - 0.09;
    return mix(u_band, odd > 0.5 ? u_one : u_two, ink(d, w));
  }
  // Bogolan: a line painted by hand, up and down.
  return mix(u_band, u_one, ink(abs(0.62 * v + 0.5 - tooth) - 0.15, w));
}

// How much of the finger holes the last face had: nothing shines in them.
float hollow;

float3 skin(float3 m, float w) {
  // Resin: the colour turns over itself, deeper here and lighter there.
  float3 q = m * 1.9 + 1.2 * sin(m.yzx * 2.3 + 1.3);
  q += 0.8 * sin(q.zxy * 1.7 + 0.7);
  float n = 0.5 + 0.5 * sin(q.x * 1.1 + q.y * 1.4 - q.z);
  float3 c = u_skin * mix(0.58, 1.10, n * (2.0 - n));
  float v = asin(clamp(m.x, -1.0, 1.0)) / 0.23;
  float a = abs(v);
  if (a < 1.4) {
    float s = w / 0.23;
    float3 b = weave(atan(m.z, m.y) * 2.546479, v / 0.86, s * 1.6);
    b = mix(b, u_one, ink(0.90 - a, s));
    c = mix(c, b, ink(a - 1.0, s));
  }
  float hole = min(length(m - float3(0.4925, 0.7387, -0.4602)), min(length(m - float3(0.2925, 0.8287, -0.4772)), length(m - float3(0.3916, 0.9201, 0.0100))));
  hollow = ink(hole - 0.110, max(w, 0.018));
  return mix(c, float3(0.004), hollow);
}

float4 pins(float3 ro, float3 rd, float best, float steps, bool full);

float3 ballAt(float3 p, float3 rd, float jit, float w, bool full) {
  float3 n = (p - u_ball) / BR;
  float3 c = float3(0.0);
  float a = length(u_whirl);
  // It turns while the shutter is open: its pattern is drawn out the way it turns.
  if (a < 0.02) c = skin(back(n, u_spin), w);
  else {
    float3 x = u_whirl / a;
    for (int i = 0; i < 8; i++) {
      float t = a * ((float(i) + jit) / 8.0 - 0.5), cs = cos(t), sn = sin(t);
      c += skin(back(n * cs + cross(x, n) * sn + x * dot(x, n) * (1.0 - cs), u_spin), w + a * 0.06);
    }
    c /= 8.0;
  }
  float fres = (0.045 + 0.955 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0)) * (1.0 - hollow);
  float3 r = reflect(rd, n);
  float low = smoothstep(0.30, 0.108, u_ball.y);
  float3 e = around(n) * mix(1.0, 0.22 + 0.78 * smoothstep(0.0, 0.62, 0.5 + 0.5 * n.y), low);
  if (full && p.z > 5.2) e += key(p, n) * lit(p + n * 0.004, 10, 1.4);
  float3 refl = studio(p, r, 0.0);
  if (full && u_ball.z > 5.6 && r.z > -0.2) {
    float4 h = pins(p + n * 0.002, r, 2.6, 9.0, false);
    if (h.w < 2.59) refl = h.rgb;
  }
  if (r.y < 0.0) refl *= mix(1.0, 0.25, smoothstep(0.35, 0.0, p.y / max(-r.y, 0.01) * 0.9) * low);
  if (!full) refl = min(refl, 1.0);
  return c * e * 1.15 + refl * fres + studio(p, r, 0.5) * 0.010;
}

// ---- The pins.
float3 pinAt(int i, float3 b, float4 rot, float3 p, float h, float3 a, float w, float3 rd, bool full) {
  float3 q = p - b;
  float3 side = normalize(q - a * h);
  float slope = (profile(min(h + 0.002, 0.3808)) - profile(max(h - 0.002, 0.0))) / 0.004;
  float3 n = h < 0.0012 ? -a : h > 0.379 ? a : normalize(side - a * clamp(slope, -9.0, 9.0));
  // White plastic, and two rings round the neck in the colour of the ball.
  float3 c = float3(0.88, 0.86, 0.83) * (0.78 + 0.22 * smoothstep(0.0, 0.02, h));
  c = mix(c, u_skin * 0.9, ink(abs(h - 0.242) - 0.0085, w) + ink(abs(h - 0.268) - 0.0055, w));
  float ground = p.z < 8.6 && abs(p.x) < 0.55 ? 1.0 - 0.70 * exp(-max(p.y, 0.0) * 13.0) * clamp(0.75 - 0.5 * n.y, 0.0, 1.0) : 1.0;
  float pit = p.y < 0.0 ? 0.45 : 1.0;
  float crowd = 1.0;
  if (full) for (int j = 0; j < 10; j++) {
    if (j == i) continue;
    float3 o = u_pin[j] + float3(0.0, 0.13, 0.0) - p;
    float d2 = dot(o, o);
    if (d2 < 0.16) crowd *= 1.0 - 0.55 * clamp(dot(n, o) / sqrt(d2) * 0.6 + 0.4, 0.0, 1.0) * 0.0045 / (d2 + 0.004) * 2.2;
  }
  float3 e = around(n) * ground * crowd * pit;
  float3 k = key(p, n);
  if (full) k *= lit(p + n * 0.004, i, 0.75);
  float fres = 0.045 + 0.955 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
  // A little light goes through the plastic, so its shade is never a dry grey.
  return c * (e + k + (0.04 + u_high * 0.10) * pit) + min(studio(p, reflect(rd, n), 0.10), 6.0 - 4.5 * step(0.35, fres)) * fres * mix(1.0, crowd * ground, 0.7) * pit;
}

float4 edgeHit;
// The nearest pin: its light, and how far. One the ray only grazes is left in edgeHit, with its cover in edgeCover.
float edgeCover;

float4 pins(float3 ro, float3 rd, float best, float steps, bool full) {
  float4 outc = float4(0.0, 0.0, 0.0, best);
  int who = -1;
  float hh = 0.0;
  float3 ax = float3(0.0);
  float3 wb = float3(0.0), eb = float3(0.0);
  float4 wr = float4(0.0), er = float4(0.0);
  int ew = -1;
  float eh = 0.0;
  float3 ea = float3(0.0);
  edgeCover = 0.0;
  float et = best;
  for (int i = 0; i < 10; i++) {
    float3 b = u_pin[i];
    if (b.y < -1.0) continue;
    float3 a = turn(float3(0.0, 1.0, 0.0), u_rot[i]);
    float3 o = ro - b - a * 0.19;
    float mid = -dot(o, rd);
    float near = dot(o, o) - mid * mid;
    if (near > 0.0375 || mid > outc.w + 0.25 || mid < 0.0) continue;
    // The part of the ray inside the cylinder that holds the pin.
    float3 oc = ro - b;
    float rda = dot(rd, a), oca = dot(oc, a);
    float3 pd = rd - a * rda, po = oc - a * oca;
    float A = max(dot(pd, pd), 1e-5), B = dot(pd, po), C = dot(po, po) - 0.0042;
    float H = B * B - A * C;
    if (H < 0.0) continue;
    H = sqrt(H);
    float tt = max(0.0, (-B - H) / A), end = (-B + H) / A;
    float t1 = -oca / rda, t2 = (0.381 - oca) / rda;
    tt = max(tt, min(t1, t2));
    end = min(end, max(t1, t2));
    if (tt > end) continue;
    float h = 0.0, d = 1.0, low = 1.0, lt = tt, lh = 0.0;
    for (int k = 0; k < 22; k++) {
      if (float(k) > steps) break;
      h = oca + rda * tt;
      float3 rr = po + pd * tt;
      d = (length(rr) - profile(clamp(h, 0.0, 0.381))) * 0.82;
      if (d < low) {
        low = d;
        lt = tt;
        lh = h;
      }
      if (d < 0.0004 || tt > end) break;
      tt += max(d, 0.0005);
    }
    if (d < 0.0016 && tt <= end + 0.001) {
      if (tt < outc.w) {
        outc.w = tt;
        who = i;
        wb = b;
        wr = u_rot[i];
        hh = clamp(h, 0.0, 0.381);
        ax = a;
      }
    } else {
      float cov = 1.0 - low * u_fine / max(lt, 0.05) * 0.9;
      if (cov > 0.0 && lt < et) {
        edgeCover = cov;
        et = lt;
        ew = i;
        eb = b;
        er = u_rot[i];
        eh = clamp(lh, 0.0, 0.381);
        ea = a;
      }
    }
  }
  if (who >= 0) outc.rgb = pinAt(who, wb, wr, ro + rd * outc.w, hh, ax, outc.w / u_fine * 1.4, rd, full);
  if (ew >= 0 && et < outc.w && full) edgeHit = float4(pinAt(ew, eb, er, ro + rd * et, eh, ea, et / u_fine * 1.4, rd, false), et);
  else edgeCover = 0.0;
  return outc;
}

// ---- The lane.
float marks(float2 p, float w) {
  // Five short lines across the lane, the middle one furthest, to aim by.
  float i = clamp(floor(p.x / 0.17 + 0.5), -2.0, 2.0);
  float2 q = float2(abs(p.x - i * 0.17), p.y - 3.05 + abs(i) * 0.24);
  q.y = max(abs(q.y) - 0.12, 0.0);
  return ink(length(q) - 0.009, w);
}

// The lane, seen at p along rd: its colour under its own shadows, and what its varnish mirrors.
float3 laneAt(float3 p, float3 rd, float w, float jit, bool rack) {
  bool near = p.z > 5.6;
  float3 base = u_lane * (0.94 + 0.34 * smoothstep(5.2, 7.6, p.z));
  base = mix(base, u_mark, 0.55 * marks(p.xz, w * 1.6));
  base = mix(base, u_mark, 0.30 * ink(abs(p.z - 0.45) - 0.012, w * 3.0));
  if (u_aim > 0.0 && p.z > 0.2) {
    float2 b = float2(p.x - u_ball.x, fract(p.z * 2.2) / 2.2 - 0.227);
    base = mix(base, u_line, 0.95 * ink(length(b * float2(1.0, 0.45)) - 0.015, w * 1.6) * u_aim * smoothstep(0.35, 0.7, p.z) * (1.0 - smoothstep(1.6, 4.6, p.z)));
  }
  float shade = 1.0;
  if (u_ball.y > -0.1) {
    float3 o = u_ball - p;
    float d2 = dot(o, o);
    shade *= 1.0 - clamp(o.y / sqrt(d2) * BR * BR / d2 * 1.05, 0.0, 1.0);
    shade *= 1.0 - 0.22 * exp(-dot(o.xz, o.xz) * 14.0) * smoothstep(0.4, 0.1, u_ball.y);
  }
  if (near) {
    for (int i = 0; i < 10; i++) {
      float3 b = u_pin[i];
      if (b.y < -1.0) continue;
      float3 o = b + turn(float3(0.0, 1.0, 0.0), u_rot[i]) * 0.13 - p;
      float d2 = dot(o, o);
      shade *= 1.0 - clamp(max(o.y, 0.0) / sqrt(d2) * 0.0058 / d2, 0.0, 0.8);
    }
    shade *= mix(1.0, lit(p + float3(0.0, 0.002, 0.0), -1, 1.3), 0.45 * smoothstep(5.6, 6.8, p.z));
  }
  float3 r = float3(rd.x, -rd.y, rd.z);
  float soft = 0.02 + 0.16 * (PANEL - p.z);
  float4 b = panel(p, r, soft);
  float3 mir = mix(u_room, b.rgb, b.a);
  float far = 1e4;
  float tb = u_ball.y > -0.2 ? sphere(p, r, u_ball) : 1e5;
  if (tb > 0.0 && tb < 1e4) {
    float3 at = p + r * tb;
    mir = mix(mir, ballAt(at, r, jit, 0.03, false), clamp(-dot(at - u_ball, r) / BR * 3.5, 0.0, 1.0));
    far = tb;
  }
  if (near || rack) {
    float4 h = pins(p, r, far, 12.0, false);
    if (h.w < far) mir = h.rgb;
  }
  // It shines as far as the oil goes, and is duller after it.
  float wet = smoothstep(u_oil + 0.05, u_oil - 0.05, p.z);
  float f = (0.10 + 0.90 * pow(1.0 - max(-rd.y, 0.0), 5.0)) * mix(0.50, 0.95, wet);
  base = mix(base, u_mark, 0.10 * exp(-(p.z - u_oil) * (p.z - u_oil) * 1600.0));
  return base * shade * (1.0 - 0.7 * f) + min(mir, 1.4) * f * mix(1.0, shade, 0.3);
}

half4 main(float2 frag) {
  float2 s = (frag - 0.5 * u_res) / u_focal;
  float3 rd = normalize(float3(s.x, -s.y * u_pitch.x - u_pitch.y, u_pitch.x - s.y * u_pitch.y));
  rd = float3(rd.x * u_yaw.x + rd.z * u_yaw.y, rd.y, rd.z * u_yaw.x - rd.x * u_yaw.y);
  float3 ro = u_cam;
  float jit = fract(52.9829189 * fract(dot(frag + u_seed * 5.588, float2(0.06711056, 0.00583715))));
  bool rack = frag.x > u_box.x && frag.y > u_box.y && frag.x < u_box.z && frag.y < u_box.w;

  // From the back to the front, each with how much of the pixel it covers.
  float4 b = panel(ro, rd, 0.0);
  float3 col = dots(ro, rd, b.rgb);
  float alpha = b.a;
  float best = 1e4;
  if (rd.y < -0.0001) {
    float t = -ro.y / rd.y;
    float3 p = ro + rd * t;
    float w = t / u_fine * 1.4, wz = w / max(-rd.y, 0.02);
    float x = abs(p.x);
    if (x < RAIL_OUT + w && p.z < END + wz) {
      // The gutter is a half pipe: worked out, so its rim never cuts a pin lying across it.
      float3 c = u_lane * 0.40;
      float depth = t;
      if (x > 0.53 - w) {
        float gx = x - 0.65, vx = p.x > 0.0 ? rd.x : -rd.x, k = vx * vx + rd.y * rd.y, m = gx * vx;
        depth = t + (sqrt(max(m * m - k * (gx * gx - 0.0132), 0.0)) - m) / k;
        float gy = gx + vx * (depth - t);
        c = u_lane * mix(0.34, 0.70, clamp(0.5 - gy * 4.5, 0.0, 1.0)) + u_line * running(p.z) * 0.05;
      }
      float on = ink(x - 0.53, w);
      if (on > 0.0) c = mix(c, laneAt(p, rd, w, jit, rack), on);
      c = mix(c, u_lane * 1.5, 0.5 * ink(abs(x - 0.532) - 0.003, w));
      // Past the end of the lane is where the pins fall.
      float drop = ink(8.6 - p.z, wz);
      c = mix(c, u_deep * 0.30, drop);
      float cover = ink(x - RAIL_OUT, w);
      col = mix(col * alpha, c, cover) / max(alpha + cover - alpha * cover, 0.001);
      alpha = alpha + cover - alpha * cover;
      if (cover > 0.5) best = drop > 0.5 ? 1e4 : x < 0.53 ? t : depth;
    } else if (p.z < PANEL && x >= RAIL_OUT) {
      // The light of the rail on the ground beside it.
      float d = x - RAIL_OUT;
      col = u_line;
      alpha = clamp(0.16 * running(p.z) * exp(-d * 5.0) * ink(p.z - END, 0.8), 0.0, 0.6);
    }
    // The inner side of the rail, then its top with the line of light.
    float sx = rd.x > 0.0 ? RAIL_IN : -RAIL_IN;
    float ts = abs(rd.x) > 0.0001 ? (sx - ro.x) / rd.x : -1.0;
    float3 q = ro + rd * ts;
    if (ts > 0.0 && q.y > 0.0 && q.y < RAIL_TOP && q.z < END) {
      col = u_lane * (0.55 + 6.0 * q.y) + u_line * running(q.z) * 0.10;
      alpha = 1.0;
      best = min(best, ts);
    }
    float tt = (RAIL_TOP - ro.y) / rd.y;
    q = ro + rd * tt;
    float y = abs(q.x), v = tt / u_fine * 1.4;
    float cover = ink(RAIL_IN - y, v) * ink(y - RAIL_OUT, v) * ink(q.z - END, v / max(-rd.y, 0.02));
    if (tt > 0.0 && cover > 0.0) {
      float run = running(q.z);
      float line = ink(abs(y - 0.81) - 0.010, v);
      float3 c = u_lane * 1.25 + u_line * run * 0.12;
      c = mix(c, u_line * max(run, 0.9) + max(run - 1.0, 0.0) * 0.10, line);
      float sum = alpha + cover - alpha * cover;
      col = mix(col * alpha, c, cover) / max(sum, 0.001);
      alpha = sum;
      if (cover > 0.5) best = min(best, tt);
    }
  }
  if (u_ball.y > -0.6) {
    float t = sphere(ro, rd, u_ball);
    if (t > 0.0 && t < best) {
      float3 q = ro + rd * t;
      float edge = dot((q - u_ball) / BR, -rd);
      float cover = clamp(edge * edge * BR * u_fine / t * 0.5 + 0.15, 0.0, 1.0);
      float3 c = ballAt(q, rd, jit, t / u_fine * 1.4 / BR / max(edge, 0.25), true);
      float sum = alpha + cover - alpha * cover;
      col = mix(col * alpha, c, cover) / max(sum, 0.001);
      alpha = sum;
      best = t;
    }
  }
  if (rack) {
    float4 h = pins(ro, rd, best, 22.0, true);
    float cover = edgeCover;
    float4 e = edgeHit;
    if (h.w < best) {
      col = h.rgb;
      alpha = 1.0;
    }
    if (cover > 0.0 && e.w < min(h.w, best)) {
      float sum = alpha + cover - alpha * cover;
      col = mix(col * alpha, e.rgb, cover) / max(sum, 0.001);
      alpha = sum;
    }
  }
  col = clamp(show(col) + (jit - 0.5) / 255.0, 0.0, 1.0);
  return half4(half3(col * alpha), alpha);
}
`;
