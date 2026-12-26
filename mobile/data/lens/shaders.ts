/**
 * The shaders of our own filters, in the language that creators write in
 * (docs/tech/creators.md, section 9). `GRAIN` and `EDGES` are also what the
 * filters made on the phone are made of, so their names and values are kept.
 *
 * What is measured, a grain or a border, is measured against the frame and not in
 * points: a photo has ten times the points of the viewfinder and has to look like it.
 */

/**
 * Chance out of whole numbers only, none of them above what a card holds without
 * rounding. The usual way, the end of a large sine, is another number on each
 * card, and what was seen would not be what is kept.
 */
const CHANCE = `
float rest(float v) {
  return floor(mod(v + 0.5, 1021.0));
}

float chance(float2 cell) {
  float r = rest(cell.x * 3.0 + cell.y + 11.0);
  float s = rest(cell.y * 5.0 + cell.x + 3.0);
  r = rest(r * r + s);
  s = rest(s * s + r);
  return rest(r * s + cell.x) / 1021.0;
}
`;

/**
 * Of film: stronger in the middle tones, and another one 24 times a second. Its
 * picture (`grain.png`) is looked at twice, turned and at two sizes, so that
 * nobody sees it repeat.
 */
export const GRAIN = `uniform shader image;
uniform shader grain;
uniform float2 size;
uniform float time;
uniform float seed;
uniform float amount;

half4 main(float2 at) {
  half4 c = image.eval(at);
  float unit = min(size.x, size.y) / 720.0;
  float2 p = at / unit;
  float turn = floor(mod(time, 8.0) * 24.0 + 0.01) + floor(seed * 60.0);
  float2 jump = float2(mod(turn * 37.0, 160.0), mod(turn * 59.0, 160.0));
  float n = grain.eval(p * 0.86 + jump).r + grain.eval(p.yx * 1.27 + jump.yx).r - 1.0;
  float l = dot(float3(c.rgb), float3(0.2126, 0.7152, 0.0722));
  // In a picture that is smaller than a grain, many of them share a point and hide each other.
  float much = (0.4 + 2.4 * l * (1.0 - l)) * min(unit, 1.0);
  return half4(half3(saturate(float3(c.rgb) + n * much * amount * 0.26)) * c.a, c.a);
}
`;

/** The corners of a lens, which get less light than the middle. */
export const EDGES = `uniform shader image;
uniform float2 size;
uniform float amount;

half4 main(float2 at) {
  half4 c = image.eval(at);
  float d = length(at / size - 0.5) * 1.41421;
  return half4(c.rgb * half(1.0 - amount * 0.8 * smoothstep(0.42, 1.08, d)), c.a);
}
`;

/**
 * Skin looked after: what is uneven in it is evened, and its edges and the light
 * on it stay. Every tone is known by the order of its colours, red above green
 * above blue, and not by how light it is.
 */
export const SKIN = `uniform shader image;
uniform float2 size;
uniform float amount;

float skin(float3 c) {
  float top = max(c.r, 0.004);
  float warm = (c.r - c.b) / top;
  float turn = (c.g - c.b) / max(c.r - c.b, 0.004);
  return smoothstep(0.07, 0.2, warm) * (1.0 - smoothstep(0.62, 0.82, warm))
       * smoothstep(0.12, 0.3, turn) * (1.0 - smoothstep(0.72, 0.92, turn))
       * smoothstep(0.05, 0.14, top);
}

half4 main(float2 at) {
  half4 c = image.eval(at);
  float mask = skin(float3(c.rgb)) * amount;
  float unit = min(size.x, size.y) / 720.0;
  float3 sum = float3(c.rgb);
  float all = 1.0;
  for (int i = 0; i < 18; i++) {
    float t = float(i) + 0.5;
    float a = t * 2.39996;
    float r = sqrt(t / 18.0) * 9.0 * unit;
    float3 s = float3(image.eval(at + float2(cos(a), sin(a)) * r).rgb);
    float3 d = s - float3(c.rgb);
    float w = exp(-dot(d, d) * 90.0);
    sum += s * w;
    all += w;
  }
  float3 even = sum / all;
  float3 fine = float3(c.rgb) - even;
  float3 kept = even + fine * 0.3;
  float l = dot(even, float3(0.2126, 0.7152, 0.0722));
  kept += (1.0 - kept) * even * 0.16 * (1.0 - l * 0.6);
  return half4(half3(mix(float3(c.rgb), kept, mask)), c.a);
}
`;

/** The light of what is bright, spilt around it, as a silk over the lens does. */
export const GLOW = `uniform shader image;
uniform float2 size;
uniform float3 colour;
uniform float from;
uniform float wide;
uniform float amount;
${CHANCE}
half4 main(float2 at) {
  half4 c = image.eval(at);
  float unit = min(size.x, size.y) * wide;
  float turn = chance(floor(at)) * 6.28318;
  float3 sum = float3(0.0);
  float all = 0.0;
  for (int i = 0; i < 20; i++) {
    float t = (float(i) + 0.5) / 20.0;
    float a = float(i) * 2.39996 + turn;
    float w = 1.0 - t * 0.7;
    float3 s = float3(image.eval(at + float2(cos(a), sin(a)) * sqrt(t) * unit).rgb);
    float l = max(s.r, max(s.g, s.b));
    sum += s * smoothstep(from, 1.0, l) * w;
    all += w;
  }
  float3 light = saturate(sum / all * colour * amount);
  return half4(half3(float3(c.rgb) + light - float3(c.rgb) * light), c.a);
}
`;

/** Light that got into the camera by a side it should not have. It drifts, slowly. */
export const LEAK = `uniform shader image;
uniform float2 size;
uniform float time;
uniform float seed;
uniform float amount;

// From 0 to 1, up and down without a beat.
float wander(float v, float from) {
  return 0.5 + 0.28 * sin(v + from) + 0.22 * sin(v * 1.73 + from * 2.1);
}

half4 main(float2 at) {
  half4 c = image.eval(at);
  float2 p = at / size;
  p.x = mix(p.x, 1.0 - p.x, step(0.5, seed));
  float from = seed * 40.0;
  float slow = time * 0.35;
  float edge = 0.08 + 0.24 * wander(p.y * 3.1 + slow, from) + 0.05 * sin(p.y * 11.0 - slow * 1.6 + from);
  float far = p.x / edge;
  float body = exp(-far * far * 0.9);
  float heart = exp(-far * far * 5.0);
  float down = 0.25 + 0.75 * wander(p.y * 4.3 - slow * 0.6, from * 1.7 + 2.0);
  float3 light = (float3(0.95, 0.24, 0.10) * body + float3(0.55, 0.46, 0.18) * heart) * down * amount;
  return half4(half3(float3(c.rgb) + light - float3(c.rgb) * light), c.a);
}
`;

/** A tape played too often: colours that do not land where they should, and lines. */
export const TAPE = `uniform shader image;
uniform float2 size;
uniform float time;
uniform float seed;
uniform float amount;
${CHANCE}
half4 main(float2 at) {
  float2 p = at / size;
  float line = floor(p.y * 240.0 + 0.137);
  float beat = floor(mod(time, 60.0) * 12.0 + 0.01) + floor(seed * 90.0);
  float pull = (sin(p.y * 21.0 + beat * 0.9) + sin(p.y * 57.0 - beat * 1.7)) * 0.0014;
  float torn = smoothstep(0.985, 1.0, chance(float2(line, beat))) * 0.012;
  float2 to = at + float2((pull + torn) * amount * size.x, 0);
  float apart = 0.0042 * amount * size.x;
  half4 c = image.eval(to);
  float r = image.eval(to + float2(apart, 0)).r;
  float b = image.eval(to - float2(apart, 0)).b;
  float3 rgb = float3(r, c.g, b);
  float dark = 0.5 + 0.5 * cos((p.y * 240.0 + 0.137) * 6.28318);
  rgb *= 1.0 - 0.10 * amount * dark;
  rgb += (chance(float2(floor(p.x * 320.0 + 0.137) + beat * 7.0, line)) - 0.5) * 0.07 * amount;
  return half4(half3(saturate(rgb)) * c.a, c.a);
}
`;

/** Printed on paper with a border, and under it one line of stepped diamonds, as on the edge of a woven cloth. */
export const POSTCARD = `uniform shader image;
uniform shader grain;
uniform float2 size;

float inside(float2 p, float2 half_, float r) {
  float2 q = abs(p) - half_ + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

half4 main(float2 at) {
  half4 c = image.eval(at);
  float unit = min(size.x, size.y);
  float rim = 0.042 * unit;
  float foot = 0.135 * unit;
  float2 middle = float2(size.x * 0.5, (rim + size.y - foot) * 0.5);
  float2 reach = float2(size.x * 0.5 - rim, (size.y - foot - rim) * 0.5);
  float d = inside(at - middle, reach, 0.012 * unit);
  float point = unit / 1080.0;
  float paper = 1.0 - smoothstep(-0.8 * point, 0.8 * point, -d);

  float fibre = grain.eval(at / point * 0.21).r * 0.6 + grain.eval(at.yx / point * 0.5).r * 0.4;
  float3 sheet = float3(0.965, 0.945, 0.905) - (fibre - 0.5) * 0.022;
  sheet -= 0.07 * exp(-max(d, 0.0) / (5.0 * point));

  float cell = 0.0315 * unit;
  float2 o = float2(at.x - size.x * 0.5, at.y - (size.y - foot * 0.5));
  float n = floor(o.x / cell + 0.5);
  float2 q = abs(float2(o.x - n * cell, o.y)) / (cell * 0.42);
  float steps = 4.0;
  float stepped = (floor(q.x * steps) + floor(q.y * steps)) / steps;
  float on = (1.0 - step(0.99, stepped)) * step(0.24, stepped) + (1.0 - step(0.01, stepped));
  on *= 1.0 - step(3.5, abs(n));
  sheet = mix(sheet, float3(0.70, 0.33, 0.17), on * 0.92);

  return half4(half3(mix(float3(c.rgb), sheet, paper)), 1.0);
}
`;
