#pragma once

/**
 * Shaders of our own for what comes before a recipe: a frame made smaller, the
 * light of a brighter video brought to what a screen shows, and the two planes
 * of a pixel buffer made into colours.
 */
namespace zwo::lens {

/** Four looks for each point, so that a frame drawn at a third of its size does not shimmer. */
inline constexpr char kSmaller[] = R"(
uniform shader image;
half4 main(float2 at) {
  return (image.eval(at + float2(-0.25, -0.25)) + image.eval(at + float2(0.25, -0.25))
        + image.eval(at + float2(-0.25, 0.25)) + image.eval(at + float2(0.25, 0.25))) * 0.25;
})";

/**
 * HLG and PQ (ITU-R BT.2100), with the white of a page at 203 nits, as BT.2408
 * asks. Up to six tenths of it the light is left as it is, so faces keep their
 * tones, and what is above is folded into the rest.
 */
inline constexpr char kBright[] = R"(
uniform shader image;
uniform float pq;
half4 main(float2 at) {
  float3 e = saturate(float3(image.eval(at).rgb));
  float3 c;
  if (pq > 0.5) {
    float3 p = pow(e, float3(1.0 / 78.84375));
    c = pow(max(p - 0.8359375, float3(0.0)) / (18.8515625 - 18.6875 * p), float3(1.0 / 0.1593017578125)) * (10000.0 / 203.0);
  } else {
    float3 s = mix(e * e / 3.0, (exp((e - 0.55991073) / 0.17883277) + 0.28466892) / 12.0, step(float3(0.5), e));
    c = s * pow(max(dot(s, float3(0.2627, 0.6780, 0.0593)), 1e-6), 0.2) * (1000.0 / 203.0);
  }
  c = max(float3(dot(c, float3(1.660491, -0.587641, -0.072850)),
                 dot(c, float3(-0.124550, 1.132900, -0.008349)),
                 dot(c, float3(-0.018151, -0.100579, 1.118730))), float3(0.0));
  float top = max(c.r, max(c.g, c.b));
  float held = top <= 0.6 ? top : 1.0 - 0.4 * exp((0.6 - top) / 0.4);
  c *= held / max(top, 1e-6);
  return half4(half3(mix(c * 12.92, 1.055 * pow(max(c, float3(0.0031308)), float3(1.0 / 2.4)) - 0.055, step(float3(0.0031308), c))), 1.0);
})";

/**
 * `pick`: which of its four numbers has the light. `range`: what is taken from
 * the light and from the colour, and what they are then multiplied by. `red` and
 * `blue`: how much of each goes into the light, and what the colour is worth in it.
 */
inline constexpr char kPlanes[] = R"(
uniform shader light;
uniform shader colour;
uniform float4 pick;
uniform float4 range;
uniform float2 red;
uniform float2 blue;
half4 main(float2 at) {
  float y = (dot(float4(light.eval(at)), pick) - range.x) * range.z;
  float2 c = (float2(colour.eval(at).rg) - range.y) * range.w;
  float r = y + red.y * c.y;
  float b = y + blue.y * c.x;
  float g = (y - red.x * r - blue.x * b) / (1.0 - red.x - blue.x);
  return half4(half3(saturate(float3(r, g, b))), 1.0);
})";

} // namespace zwo::lens
