// One way to light everything: a warm sun, air that has the colour of the sky,
// a bright edge on whoever stands against the light, and haze that glows near the sun.
import { Color, MeshLambertMaterial, ShaderChunk, Vector3, type MeshLambertMaterialParameters, type WebGLProgramParametersWithUniforms } from 'three';

export const shared = {
  uSun: { value: new Vector3(0, 0.3, -1) },
  uRim: { value: new Color(1, 1, 1) },
  uHaze: { value: new Color(1, 1, 1) },
  uHot: { value: new Color(1, 1, 1) },
  uAir: { value: new Vector3(14, 95, 0.9) },
  uTime: { value: 0 },
  /** The lamps of the street, and how strong they are: nothing by day. */
  uLamps: { value: [new Vector3(-4.85, 6.3, -5.5), new Vector3(5.15, 6.3, -5.7), new Vector3(-11.05, 6.3, 14.5), new Vector3(11.15, 6.3, 15.2)] },
  uNight: { value: 0 },
};

export type Extra = {
  rim?: number;
  haze?: boolean;
  vertexHead?: string;
  vertex?: string;
  head?: string;
  color?: string;
  /** After the normal of a point is read, and before it is turned. */
  before?: string;
  /** After the normal of what is painted is known. */
  bend?: string;
  light?: string;
  /** What part of the sun gets here, by name: for shadows that were painted before. */ sunlit?: string;
  /** How much of the sky is over it, by name: it takes from every light but the sun. */ open?: string;
  uniforms?: Record<string, { value: unknown }>;
};

/** The same paint with other numbers in it. */
export function toonAgain(m: MeshLambertMaterial, uniforms: Record<string, { value: unknown }>) {
  const c = m.clone(),
    was = m.onBeforeCompile;
  c.onBeforeCompile = (s, gl) => {
    was.call(c, s, gl);
    Object.assign(s.uniforms, uniforms);
  };
  c.customProgramCacheKey = m.customProgramCacheKey;
  return c;
}

export function toon(p: MeshLambertMaterialParameters, x: Extra = {}) {
  const m = new MeshLambertMaterial(p);
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, shared, x.uniforms);
    s.vertexShader = `varying vec3 vAt;uniform float uTime;\n${x.vertexHead ?? ''}\n${s.vertexShader}`
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${x.before ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${x.vertex ?? ''}`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>\nvec4 atW=vec4(transformed,1.);\n#ifdef USE_INSTANCING\natW=instanceMatrix*atW;\n#endif\nvAt=(modelMatrix*atW).xyz;`,
      );
    s.fragmentShader = `varying vec3 vAt;uniform vec3 uSun,uRim,uHaze,uHot,uAir,uLamps[4];uniform float uTime,uNight;\n${x.head ?? ''}\n${s.fragmentShader}`
      .replace(
        '#include <lights_fragment_begin>',
        x.sunlit || x.open
          ? ShaderChunk.lights_fragment_begin
              .replace('getShadow( directionalShadowMap', `${x.sunlit ?? '1.'}*getShadow( directionalShadowMap`)
              .replace(
                'getDirectionalLightInfo( directionalLight, directLight );',
                `getDirectionalLightInfo( directionalLight, directLight );\n#if UNROLLED_LOOP_INDEX > 0\ndirectLight.color*=${x.open ?? '1.'};\n#endif`,
              )
          : '#include <lights_fragment_begin>',
      )
      .replace('#include <aomap_fragment>', x.open ? `reflectedLight.indirectDiffuse*=${x.open};` : '#include <aomap_fragment>')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${x.bend ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${x.color ?? ''}`)
      .replace(
        '#include <opaque_fragment>',
        `
        vec3 eye=normalize(vViewPosition);
        float edge=pow(1.-clamp(dot(normal,eye),0.,1.),2.4);
        vec3 sunV=normalize((viewMatrix*vec4(uSun,0.)).xyz);
        float back=clamp(dot(normal,sunV)*.5+.62,0.,1.)*clamp(.55-dot(eye,sunV)*.75,0.,1.);
        outgoingLight+=uRim*edge*back*${(x.rim ?? 0.5).toFixed(3)};
        if(uNight>0.){
          vec3 up_=normalize((vec4(normal,0.)*viewMatrix).xyz);float lamp=0.;
          for(int i=0;i<4;i++){vec3 d=uLamps[i]-vAt;float q=dot(d,d);lamp+=max(dot(up_,d)*inversesqrt(q)*.8+.2,0.)*smoothstep(260.,20.,q)/(1.+q*.035);}
          outgoingLight+=diffuseColor.rgb*vec3(1.,.62,.27)*lamp*uNight*${x.open ? `mix(.35,1.,${x.open})` : '1.'};
        }
        ${x.light ?? ''}
        #include <opaque_fragment>
        ${
          x.haze === false
            ? ''
            : `
        vec3 way=normalize(vAt-cameraPosition);float gone=distance(vAt,cameraPosition);
        float thick=(1.-exp(-max(gone-uAir.x,0.)/uAir.y))*uAir.z*mix(1.,.45,smoothstep(0.,16.,vAt.y));
        float toSun=pow(clamp(dot(way,uSun),0.,1.),7.);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(uHaze,uHot,toSun),clamp(thick+toSun*.11*smoothstep(4.,30.,gone),0.,1.));`
        }`,
      );
  };
  m.customProgramCacheKey = () => JSON.stringify([x.rim, x.haze, x.vertexHead, x.vertex, x.head, x.color, x.light, x.sunlit, x.before, x.bend, x.open]);
  return m;
}
