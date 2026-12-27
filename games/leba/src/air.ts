// The air between the eye and things, and how every material here takes the light: one place, so that it is the same for all.
import { Color, ShaderChunk, Vector3, type Material } from 'three';

export const SUN = new Vector3(-0.666, 0.22, 0.7136).normalize();
export const HAZE = new Color(0.56, 0.545, 0.60);
export const GOLD = new Color(1.70, 1.05, 0.58);
/** How much dust there is in the air, a metre of it. */
const THICK = 0.00036;

export function setAir(sun: readonly number[]) {
  SUN.fromArray(sun as number[]);
  const v = (c: { r: number; g: number; b: number }) => `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`,
    s = `vec3(${SUN.x.toFixed(5)},${SUN.y.toFixed(5)},${SUN.z.toFixed(5)})`;
  ShaderChunk.fog_pars_vertex = `
#ifdef USE_FOG
varying vec3 vAir;
#endif`;
  ShaderChunk.fog_vertex = `
#ifdef USE_FOG
vAir = mvPosition.xyz;
#endif`;
  ShaderChunk.fog_pars_fragment = `
#ifdef USE_FOG
uniform vec3 fogColor;
uniform float fogDensity;
varying vec3 vAir;
/** Pale far away, gold towards the sun, and thicker down in the valley. */
vec3 inAir(vec3 c, vec3 toEye) {
  float far = length(toEye);
  vec3 way = normalize((vec4(toEye, 0.0) * viewMatrix).xyz);
  float low = cameraPosition.y + way.y * far * 0.5;
  float k = 1.0 - exp(-far * ${THICK} * (1.0 + 0.9 * exp(-max(low, 0.0) * 0.022)));
  float m = max(dot(way, ${s}), 0.0);
  vec3 air = mix(${v(HAZE)}, ${v(GOLD)}, pow(m, 3.0) * 0.75 + pow(m, 24.0) * 0.25);
  return mix(c, air, k);
}
#endif`;
  ShaderChunk.fog_fragment = `
#ifdef USE_FOG
gl_FragColor.rgb = inAir(gl_FragColor.rgb, vAir);
#endif`;
}

type Patch = { vertex?: (s: string) => string; fragment?: (s: string) => string; uniforms?: Record<string, { value: unknown }>; key?: string };

/** Changes the shader of a material of three.js. */
export function patch<M extends Material>(m: M, p: Patch): M {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, p.uniforms);
    if (p.vertex) s.vertexShader = p.vertex(s.vertexShader);
    if (p.fragment) s.fragmentShader = p.fragment(s.fragmentShader);
  };
  m.customProgramCacheKey = () => p.key ?? m.name;
  return m;
}

/** Puts words where a chunk is, or before or after it. A name that is not there is a mistake, and says so. */
export const put = (s: string, at: string, by: string) => {
  if (!s.includes(at)) throw new Error(`shader: no ${at}`);
  return s.replace(at, by);
};

/** The light of the sun, less where the mountain is in the way; and of the sky, less in hollows. `sun` and `sky` are GLSL. */
export const shaded = (s: string, sun: string, sky: string) =>
  put(
    put(s, '#include <lights_fragment_begin>', ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', `getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= ${sun};`)),
    '#include <aomap_fragment>',
    `{ float open = ${sky};
reflectedLight.indirectDiffuse *= open;
reflectedLight.indirectSpecular *= mix(open, 1.0, 0.25);
#ifdef USE_CLEARCOAT
clearcoatSpecularIndirect *= mix(open, 1.0, 0.35);
#endif
}`,
  );
