import type { Control } from '@/data/creations/filter';

/**
 * How a filter is made on a phone: what each slider does to a colour. While a
 * finger moves, the card does it (`DEVELOP`); once it is kept, the same sums are
 * done here for every colour of a table (`tableOf`), and the filter that comes out
 * is a table like that of anybody else. The two have to say the same, and
 * `__tests__/lens-develop.test.ts` holds them to it. Pure.
 */

/** Of the curve, from the darkest to the lightest: how high each of five points is. */
export const CURVE_POINTS = 5;
const FLAT = Array.from({ length: CURVE_POINTS }, (_, i) => i / (CURVE_POINTS - 1));

/** The sliders, in the order in which they are offered. From -1 to 1 where there is a middle, and from 0 where there is only more. */
export const SLIDERS = [
  { id: 'light', min: -1 },
  { id: 'contrast', min: -1 },
  { id: 'highlights', min: -1 },
  { id: 'shadows', min: -1 },
  { id: 'warmth', min: -1 },
  { id: 'tint', min: -1 },
  { id: 'colour', min: -1 },
  { id: 'fade', min: 0 },
  { id: 'grain', min: 0 },
  { id: 'edge', min: 0 },
] as const;
export type SliderId = (typeof SLIDERS)[number]['id'];

export type Develop = Readonly<Record<SliderId, number>> & { curve: readonly number[] };
export const UNTOUCHED: Develop = { light: 0, contrast: 0, highlights: 0, shadows: 0, warmth: 0, tint: 0, colour: 0, fade: 0, grain: 0, edge: 0, curve: FLAT };

export const isFlat = (curve: readonly number[]): boolean => curve.every((v, i) => Math.abs(v - FLAT[i]) < 0.004);
export const isUntouched = (d: Develop): boolean => SLIDERS.every(({ id }) => d[id] === 0) && isFlat(d.curve);

/** What came from the disk. */
export function readDevelop(raw: unknown): Develop | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const it = raw as Record<string, unknown>;
  const within = (v: unknown, min: number) => typeof v === 'number' && v >= min && v <= 1;
  if (!SLIDERS.every(({ id, min }) => within(it[id], min))) return null;
  if (!Array.isArray(it.curve) || it.curve.length !== CURVE_POINTS || !it.curve.every((v) => within(v, 0))) return null;
  const sliders = Object.fromEntries(SLIDERS.map(({ id }) => [id, it[id]])) as Record<SliderId, number>;
  return { ...sliders, curve: it.curve as number[] };
}

/** The sliders and the points of the curve as controls of a shader. */
export const CONTROLS: readonly Control[] = [
  ...SLIDERS.map(({ id, min }): Control => ({ id, name: { pt: id, en: id }, min, max: 1, start: 0 })),
  ...FLAT.map((v, i): Control => ({ id: `curve${i}`, name: { pt: `${i}`, en: `${i}` }, min: 0, max: 1, start: v })),
];
/** Where they are, in that order. */
export const placesOf = (d: Develop): number[] => [...SLIDERS.map(({ id }) => d[id]), ...d.curve];

export const DEVELOP = `uniform shader image;
uniform float light;
uniform float contrast;
uniform float highlights;
uniform float shadows;
uniform float warmth;
uniform float tint;
uniform float colour;
uniform float fade;
uniform float curve0;
uniform float curve1;
uniform float curve2;
uniform float curve3;
uniform float curve4;

float bright(float3 c) {
  return dot(c, float3(0.2126, 0.7152, 0.0722));
}

// How steep the curve is where two pieces of it meet: never so much that it turns back.
float lean(float before, float after) {
  return before * after <= 0.0 ? 0.0 : 2.0 * before * after / (before + after);
}

float curved(float v) {
  float4 rise = float4(curve1 - curve0, curve2 - curve1, curve3 - curve2, curve4 - curve3);
  float at = min(floor(v * 4.0), 3.0);
  float t = v * 4.0 - at;
  float s1 = lean(rise.x, rise.y);
  float s2 = lean(rise.y, rise.z);
  float s3 = lean(rise.z, rise.w);
  float4 ends = at < 0.5 ? float4(curve0, curve1, rise.x, s1)
              : at < 1.5 ? float4(curve1, curve2, s1, s2)
              : at < 2.5 ? float4(curve2, curve3, s2, s3)
              : float4(curve3, curve4, s3, rise.w);
  float u = 1.0 - t;
  return u * u * (1.0 + 2.0 * t) * ends.x + t * t * (3.0 - 2.0 * t) * ends.y + t * u * u * ends.z - t * t * u * ends.w;
}

half4 main(float2 at) {
  half4 from = image.eval(at);
  float3 c = saturate(float3(from.rgb));

  float3 up = 1.0 - pow(1.0 - c, float3(exp2(max(light, 0.0) * 1.3)));
  float3 down = pow(c, float3(exp2(max(-light, 0.0) * 1.1)));
  c = light > 0.0 ? up : down;

  float3 hard = c * c * (3.0 - 2.0 * c);
  c = contrast > 0.0 ? mix(c, hard, contrast) : mix(c, 0.24 + 0.52 * c, -contrast);

  float l = bright(c);
  float high = smoothstep(0.35, 1.0, l);
  float low = 1.0 - smoothstep(0.0, 0.55, l);
  c = highlights > 0.0 ? c + (1.0 - c) * high * highlights * 0.55 : c * (1.0 + high * highlights * 0.34);
  c = shadows > 0.0 ? mix(c, pow(c, float3(0.62)), low * shadows) : c * (1.0 + low * shadows * 0.62);

  c = saturate(c * float3(1.0 + 0.17 * warmth + 0.05 * tint, 1.0 + 0.015 * warmth - 0.11 * tint, 1.0 - 0.21 * warmth + 0.06 * tint));

  l = bright(c);
  float much = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
  c = saturate(l + (c - l) * (1.0 + (colour > 0.0 ? colour * (1.0 - 0.7 * much) : colour)));

  c = float3(curved(c.r), curved(c.g), curved(c.b));
  c = c * (1.0 - 0.17 * fade) + 0.095 * fade;
  return half4(half3(saturate(c)) * from.a, from.a);
}
`;

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (from: number, to: number, v: number) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const bright = (c: readonly number[]) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;

/** The curve through the points, which never goes down again between two that go up. */
export function curveOf(points: readonly number[]): (v: number) => number {
  const rise = points.slice(1).map((y, i) => y - points[i]);
  const lean = (a: number, b: number) => (a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  const steep = points.map((_, i) => (i === 0 ? rise[0] : i === points.length - 1 ? rise[i - 1] : lean(rise[i - 1], rise[i])));
  return (v) => {
    const at = Math.min(Math.floor(v * rise.length), rise.length - 1);
    const t = v * rise.length - at;
    const u = 1 - t;
    return u * u * (1 + 2 * t) * points[at] + t * t * (3 - 2 * t) * points[at + 1] + t * u * u * steep[at] - t * t * u * steep[at + 1];
  };
}

/** The same sums as `DEVELOP`, for whoever has no card. */
export function developer(d: Develop): (r: number, g: number, b: number) => number[] {
  const curve = curveOf(d.curve);
  const light = d.light > 0 ? 2 ** (d.light * 1.3) : 2 ** (-d.light * 1.1);
  const warm = [1 + 0.17 * d.warmth + 0.05 * d.tint, 1 + 0.015 * d.warmth - 0.11 * d.tint, 1 - 0.21 * d.warmth + 0.06 * d.tint];
  return (r, g, b) => {
    const lit = [r, g, b].map((v) => {
      const now = d.light > 0 ? 1 - (1 - v) ** light : v ** light;
      return d.contrast > 0 ? mix(now, now * now * (3 - 2 * now), d.contrast) : mix(now, 0.24 + 0.52 * now, -d.contrast);
    });
    const l = bright(lit);
    const high = step(0.35, 1, l);
    const low = 1 - step(0, 0.55, l);
    const c = lit.map((v, i) => {
      const above = d.highlights > 0 ? v + (1 - v) * high * d.highlights * 0.55 : v * (1 + high * d.highlights * 0.34);
      const under = d.shadows > 0 ? mix(above, above ** 0.62, low * d.shadows) : above * (1 + low * d.shadows * 0.62);
      return clamp(under * warm[i]);
    });
    const grey = bright(c);
    const much = Math.max(...c) - Math.min(...c);
    const strong = 1 + (d.colour > 0 ? d.colour * (1 - 0.7 * much) : d.colour);
    return c.map((v) => clamp(curve(clamp(grey + (v - grey) * strong)) * (1 - 0.17 * d.fade) + 0.095 * d.fade));
  };
}

/** Of a side of the table: 33 thousand colours, and whatever is between them is found between them. */
export const TABLE = 32;

/** The table as a strip of squares: red across each one, green down, and blue from one to the next. Three bytes for a point. */
export function tableOf(d: Develop): { points: Uint8Array; width: number; height: number } {
  const at = developer(d);
  const width = TABLE * TABLE;
  const points = new Uint8Array(width * TABLE * 3);
  for (let g = 0; g < TABLE; g++) {
    for (let x = 0; x < width; x++) {
      const c = at((x % TABLE) / (TABLE - 1), g / (TABLE - 1), Math.floor(x / TABLE) / (TABLE - 1));
      for (let i = 0; i < 3; i++) points[(g * width + x) * 3 + i] = Math.round(c[i] * 255);
    }
  }
  return { points, width, height: TABLE };
}
