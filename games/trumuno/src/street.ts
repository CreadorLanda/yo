// The street round the pitch, as it was modelled in blender/town.py: its shapes, the surfaces that they are made of, and the light
// that falls on them, which was worked out once. The colours are the theme's.
import { BufferAttribute, BufferGeometry, Color, DataArrayTexture, DoubleSide, LinearFilter, LinearMipmapLinearFilter, Mesh, NoColorSpace, RepeatWrapping, RGBAFormat, Texture, TextureLoader, UnsignedByteType, Vector3 } from 'three';
import { mix, lch as pure, type Lab } from '../../sdk/color';
import { bytes, counted } from '../../sdk/load';
import { openedGoat, type Goat } from './goat';
import { hex, paint, type Look } from './look';
import { loose, signed } from './tight';
import { toon } from './toon';

type Info = { points: number; triangles: number; tones: string[]; own: [number, number, number][] };
export type Street = { shape: BufferGeometry; tone: Uint8Array; info: Info; stuff: DataArrayTexture; relief: DataArrayTexture; light: Texture; shade: Texture; earth: Texture; bumps: Texture; goat: Goat };
/** The number of each surface in the pictures. */
export const LAYER = { plaster: 0, zinc: 1, wood: 2, block: 3, bark: 4, chip: 5, leaf: 6, none: 7 };

export function openedStreet(b: ArrayBuffer): Pick<Street, 'shape' | 'tone' | 'info'> {
  const long = new Uint32Array(b, 0, 1)[0],
    info = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, long))) as Info,
    { points: n, triangles } = info;
  const raw = new Uint8Array(b);
  let at = 4 + long;
  const take = (count: number, k: number, wide: number) => {
    const r = loose(raw, at, count, k, wide);
    at = r.at;
    return r.got;
  };
  const index = new Uint32Array(take(triangles * 3, 1, 3)),
    p = signed(take(n, 3, 2), 2),
    uv = take(n, 2, 2),
    lm = new Uint16Array(take(n, 2, 2)),
    nor = signed(take(n, 3, 1), 1),
    layer = new Uint8Array(take(n, 1, 1)),
    tone = new Uint8Array(take(n, 1, 1)),
    P = new Float32Array(n * 3),
    U = new Float32Array(n * 2),
    N = new Int8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) [P[i * 3 + k], N[i * 4 + k]] = [p[i * 3 + k] / 800, nor[i * 3 + k]];
    for (let k = 0; k < 2; k++) U[i * 2 + k] = uv[i * 2 + k] / 2048;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setAttribute('normal', new BufferAttribute(N, 4, true));
  g.setAttribute('uv', new BufferAttribute(U, 2));
  g.setAttribute('lm', new BufferAttribute(lm, 2, true));
  g.setAttribute('stuff', new BufferAttribute(new Float32Array(layer), 1));
  g.setIndex(new BufferAttribute(index, 1));
  return { shape: g, tone, info };
}

/** A picture with one surface under the other, as so many pictures. */
function layers(img: HTMLImageElement) {
  const n = img.width,
    k = img.height / n,
    c = document.createElement('canvas');
  c.width = n;
  c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const t = new DataArrayTexture(new Uint8Array(g.getImageData(0, 0, n, n * k).data.buffer), n, n, k);
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.colorSpace = NoColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Everything of the street, brought once. */
export async function bringStreet(tell: (part: number) => void = () => {}): Promise<Street> {
  const pictures = new TextureLoader();
  const next = counted(tell),
    count = <T>(p: Promise<T>, some: (part: number) => void) => p.then((v) => (some(1), v));
  const pic = (name: string, weight: number) => count(pictures.loadAsync(`${name}.webp`), next(weight));
  const file = (name: string, weight: number, size: number) => {
    const some = next(weight);
    return count(bytes(name, size, some), some);
  };
  const [all, goat, c, n, light, shade, earth, bumps] = await Promise.all([
    file('street.bin', 0.35, 2_520_000),
    file('goat.bin', 0.05, 60_000),
    pic('stuff-c', 0.1),
    pic('stuff-n', 0.1),
    pic('street', 0.1),
    pic('shade', 0.1),
    pic('earth-c', 0.1),
    pic('earth-n', 0.1),
  ]);
  // The light was written from the top down.
  light.flipY = shade.flipY = false;
  light.generateMipmaps = false;
  light.minFilter = LinearFilter;
  for (const t of [earth, bumps]) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = 8;
  }
  const stuff = layers(c.image as HTMLImageElement),
    relief = layers(n.image as HTMLImageElement);
  c.dispose();
  n.dispose();
  return { ...openedStreet(all), stuff, relief, light, shade, earth, bumps, goat: openedGoat(goat) };
}

/** What each tone is in a theme. */
function tones(look: Look): Record<string, Lab> {
  const t = (l: Lab) => (look.dark ? mix(l, pure(0.2, 0.05, look.hue), 0.42) : l);
  return {
    cream: t(pure(0.86, 0.085, 85)),
    sky: t(pure(0.7, 0.11, 232)),
    rose: t(pure(0.73, 0.13, 25)),
    mint: t(pure(0.82, 0.06, 160)),
    bone: t(pure(0.9, 0.03, 80)),
    lilac: t(pure(0.74, 0.1, 300)),
    wood: t(pure(0.52, 0.07, 52)),
    zinc: t(pure(0.75, 0.016, 250)),
    rust: t(pure(0.56, 0.1, 42)),
    dark: t(pure(0.2, 0.03, look.hue)),
    pale: t(pure(0.92, 0.02, 80)),
    concrete: t(pure(0.74, 0.02, 70)),
    plinth: t(mix(look.main, pure(0.4, 0.08, 40), 0.45)),
    gold: t(look.gold),
    main: t(look.main),
    wall: look.wall,
    wallfoot: mix(look.wall, look.ink, 0.45),
    tyreA: look.dark ? mix(look.paper, look.ink, 0.3) : look.paper,
    tyreB: look.dark ? mix(look.gold, look.ink, 0.35) : look.gold,
    blue: t(pure(0.62, 0.14, 240)),
    white: t(pure(0.95, 0.01, 90)),
    glass: t(pure(0.3, 0.04, 250)),
    black: t(pure(0.24, 0.01, 280)),
    red: t(pure(0.58, 0.19, 28)),
    bark: t(pure(0.62, 0.045, 45)),
    leafA: t(pure(0.56, 0.14, 128)),
    leafB: t(pure(0.63, 0.15, 121)),
    leafC: t(pure(0.48, 0.12, 134)),
    pole: t(pure(0.56, 0.035, 60)),
    wire: look.ink,
    bench: t(mix(look.gold, pure(0.5, 0.1, 40), 0.35)),
    tankA: t(pure(0.58, 0.14, 245)),
    tankB: t(pure(0.32, 0.02, 260)),
  };
}

/** For paint that is not in the file: the name on the wall and its diamonds. */
export const decal = (g: BufferGeometry, c: Lab, layer: number) => {
  const n = g.getAttribute('position').count,
    p = g.getAttribute('position'),
    uv = new Float32Array(n * 2),
    lm = new Uint16Array(n * 2).fill(65535),
    t = new Float32Array(n * 3),
    v = paint(c);
  for (let i = 0; i < n; i++) {
    uv.set([p.getX(i) * 0.42 + 40, p.getY(i) * 0.42 + 40], i * 2);
    t.set([v.r, v.g, v.b], i * 3);
  }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setAttribute('lm', new BufferAttribute(lm, 2, true));
  g.setAttribute('stuff', new BufferAttribute(new Float32Array(n).fill(layer), 1));
  g.setAttribute('tint', new BufferAttribute(t, 3));
  return g;
};

const NOISE3 = `float s2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(s2(i),s2(i+vec2(1,0)),f.x),mix(s2(i+vec2(0,1)),s2(i+vec2(1,1)),f.x),f.y);}`;

export function streetMaterial(s: Street, look: Look, light: Vector3) {
  return toon(
    { color: 0xffffff, side: DoubleSide },
    {
      rim: 0.2,
      uniforms: {
        uStuff: { value: s.stuff },
        uRelief: { value: s.relief },
        uLit: { value: s.light },
        uOwn: { value: s.info.own.map((c) => new Vector3(...c)) },
        uTo: { value: light },
        uDust: { value: paint(mix(look.earth[1], look.earth[0], 0.4)) },
        uSunny: { value: paint(look.dark ? mix(look.haze, hex('#FFC861'), 0.4) : look.glow) },
        uLeafy: { value: look.dark ? 0.08 : 0.26 },
      },
      vertexHead: `attribute vec2 lm;attribute float stuff;attribute vec3 tint;varying vec2 vLm,vMap;varying vec3 vTint,vFlat;flat varying int vStuff;`,
      before: `vLm=lm;vMap=uv;vTint=tint;vFlat=normal;vStuff=int(stuff+.5);`,
      vertex: `if(vStuff==${LAYER.leaf}){float k=sin(uTime*1.7+position.x*1.3+position.z*1.9);transformed.x+=k*.035;transformed.y+=.02*sin(uTime*2.3+position.x*3.);}`,
      head: `precision highp sampler2DArray;uniform sampler2DArray uStuff,uRelief;uniform sampler2D uLit;uniform vec3 uOwn[7];uniform vec3 uTo,uDust,uSunny;uniform float uLeafy;
        varying vec2 vLm,vMap;varying vec3 vTint,vFlat;flat varying int vStuff;float sky_=1.,sun_=1.;vec3 rel_=vec3(0.);${NOISE3}`,
      color: `
        vec3 li=vLm.x>.995?vec3(.80,.0,.0):texture2D(uLit,vLm).rgb;
        if(vLm.x<=.995)li*=li;
        sky_=li.r*1.3;
        if(vLm.x>.995)sky_=vStuff==${LAYER.leaf}?${look.dark ? '.5' : '.9'}:.80;
        sun_=vStuff==${LAYER.leaf}?.55:clamp(${look.dark ? 'li.b' : 'li.g'}/max(dot(normalize(vFlat),uTo)*(gl_FrontFacing?1.:-1.),.06),0.,1.);
        vec3 c=vTint;
        if(vStuff<7){
          vec3 at=vec3(vMap,float(vStuff));
          vec3 e=texture(uStuff,at).rgb;e*=e*3.;
          vec3 r=texture(uRelief,at).rgb;
          float own=r.b;
          rel_=vec3(r.xy*2.-1.,1.);
          if(vStuff==${LAYER.leaf}){if(own<.42)discard;c*=e*${look.dark ? '.62' : '1.02'};rel_=vec3(0.);}
          else{
            if(vStuff==${LAYER.zinc})own*=smoothstep(.42,.66,sn(vMap*1.1+3.)+.25*sn(vMap*5.));
            vec3 paint_=c*mix(vec3(dot(e,vec3(.3333))),e,.35);
            if(vStuff==${LAYER.zinc})paint_=c*(.86+.28*sn(vec2(vMap.x*26.,vMap.y*1.2)))*(.9+.2*sn(vMap*2.3));
            c=mix(paint_,e*uOwn[vStuff],own);
            if(vStuff==${LAYER.plaster}){
              // Low on the wall the rain and the ball have taken the plaster off.
              vec3 a2=vec3(vMap*1.25+.37,${LAYER.chip}.);
              vec3 r2=texture(uRelief,a2).rgb;
              float worn=smoothstep(.54,.66,sn(vMap*1.7+9.)*.75+.42*smoothstep(1.5,.1,vAt.y));
              float k=r2.b*worn;
              vec3 e2=texture(uStuff,a2).rgb;e2*=e2*3.;
              c=mix(c,e2*uOwn[${LAYER.chip}]*1.15,k);
              c*=1.-.35*worn*smoothstep(.0,.5,r2.b)*(1.-r2.b)*2.;
              rel_.xy=mix(rel_.xy*1.6,(r2.xy*2.-1.)*1.3,max(k,worn*.6));
              // Rain runs down from the eaves.
              float run=sn(vec2(vMap.x*17.,vMap.y*.7));
              c*=1.-.20*smoothstep(.55,.9,run)*smoothstep(1.2,3.,vAt.y);
            }
          }
        }else c*=.93+.12*sn(vMap*9.);
        // Red dust climbs up everything that stands here.
        if(vStuff!=${LAYER.leaf})c=mix(c,uDust*.9,smoothstep(.75,.0,vAt.y+(sn(vAt.xz*2.+vAt.y*3.)-.5)*.5)*.5);
        diffuseColor.rgb=c;`,
      bend: `if(vStuff==${LAYER.leaf})normal*=faceDirection;
        else if(rel_.z>0.){vec3 q0=dFdx(vViewPosition),q1=dFdy(vViewPosition);vec2 s0=dFdx(vMap),s1=dFdy(vMap);vec3 a=cross(q1,normal),b=cross(normal,q0);vec3 T=a*s0.x+b*s1.x,B=a*s0.y+b*s1.y;float d=max(dot(T,T),dot(B,B));if(d>0.){float k=inversesqrt(d);normal=normalize(normal+(T*k*rel_.x+B*k*rel_.y)*-.9*(gl_FrontFacing?1.:-1.));}}`,
      sunlit: 'sun_',
      open: 'sky_',
      light: `if(vStuff==${LAYER.leaf})outgoingLight+=diffuseColor.rgb*uSunny*uLeafy*pow(clamp(dot(-eye,sunV)*.5+.5,0.,1.),2.)*1.4;`,
    },
  );
}

/** The street in the colours of a theme. */
export function streetMesh(s: Street, look: Look, material: ReturnType<typeof toon>) {
  const g = new BufferGeometry(),
    of = tones(look),
    cs = s.info.tones.map((n) => paint(of[n] ?? look.paper)),
    t = new Float32Array(s.tone.length * 3);
  for (let i = 0; i < s.tone.length; i++) {
    const c: Color = cs[s.tone[i]];
    t[i * 3] = c.r;
    t[i * 3 + 1] = c.g;
    t[i * 3 + 2] = c.b;
  }
  for (const [k, a] of Object.entries(s.shape.attributes)) g.setAttribute(k, a);
  g.setAttribute('tint', new BufferAttribute(t, 3));
  g.setIndex(s.shape.index);
  const m = new Mesh(g, material);
  m.name = 'town';
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}
