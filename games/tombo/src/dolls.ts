import type { Cast, PersonLook } from '@zwosocial/world';
import { BufferAttribute, BufferGeometry, CanvasTexture, LinearMipmapLinearFilter, RepeatWrapping, TextureLoader, type Texture } from 'three';
import { panos, PRINTS } from './pano';

/**
 * The kandengues: everybody as a doll of cloth. Who somebody is comes from the character that they made in Zwo: the same skin,
 * hair of that kind, and their two colours. The shapes are made in Blender (`blender/export.py`) and the cloth is painted here.
 */

/** How much larger than they were drawn (`UP` in export.py). */
const UP = 1.12;
const bones = (k: number): Cast['bones'] => ({
  root: 0.42 * k, spine: 0.49 * k, chest: 0.62 * k, neck: 0.785 * k, head: 1.065 * k,
  shoulderX: 0.165 * k, shoulderY: 0.705 * k, upper: 0.185 * k, fore: 0.14 * k,
  hipX: 0.105 * k, hipY: 0.345 * k, thigh: 0.134 * k, shin: 0.13 * k, ankle: 0.085 * k, toeZ: 0.13 * k,
});

/** What of the hair of a person is on the doll, by the numbers of `HAIRS` in the kit. */
const CUTS = ['puffs', 'afro', 'braids', 'knots', 'wrap', 'cap', 'crest', 'high'] as const;
type Cut = (typeof CUTS)[number];
const HAIR: readonly Cut[] = ['afro', 'afro', 'high', 'afro', 'afro', 'puffs', 'crest', 'braids', 'braids', 'braids', 'knots', 'braids', 'braids', 'wrap', 'braids', 'braids', 'afro', 'high', 'puffs', 'crest'];
export const cutOf = (look: PersonLook): Cut => (look.wear === 1 || look.wear === 2 ? 'cap' : (HAIR[look.hair] ?? 'afro'));

const SKINS = ['#4a2c20', '#5a3524', '#6e4329', '#8a5636', '#9c653f', '#b98055', '#d0a07a', '#e6c3a2'];
const HAIRS = ['#17110f', '#2a1a12', '#4a2c1c', '#6f3b22', '#a2542a', '#c99a4b', '#b9c0c6', '#3f58a8'];
const BONE = '#f4ead8';
const SHOES = ['#e4572e', '#2b2d42', '#ffb90f', '#17a398', '#c8322b', '#5b3df5', '#f4ead8', '#1f7a4d'];
const one = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const linear = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [one(((n >> 16) & 255) / 255), one(((n >> 8) & 255) / 255), one((n & 255) / 255)];
};

type Shape = { p: Int16Array; n: Int8Array; uv: Uint16Array; cloth: Int16Array; more: Uint8Array; tri: Uint16Array };

/** `dolls.bin`: how much there is of each shape, and then all of them, one after the other. */
export function opened(b: ArrayBuffer): Shape[] {
  const long = new Uint32Array(b, 0, 1)[0],
    { shapes } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, long))) as { shapes: [number, number][] };
  let at = 4 + long;
  const take = (bytes: number) => b.slice(at, (at += bytes));
  return shapes.map(([points, corners]) => {
    const it = {
      p: new Int16Array(take(points * 6)),
      n: new Int8Array(take(points * 3)),
      uv: new Uint16Array(take(points * 4)),
      cloth: new Int16Array(take(points * 4)),
      more: new Uint8Array(take(points * 5)),
      tri: new Uint16Array(take(corners * 6)),
    };
    at += -at & 3;
    return it;
  });
}

/** A body and what is on its head, as one. */
function sewn(all: readonly Shape[]): BufferGeometry {
  const many = all.reduce((n, s) => n + s.p.length / 3, 0),
    P = new Float32Array(many * 3),
    N = new Int8Array(many * 4),
    C = new Uint8Array(many * 4).fill(255),
    M = new Float32Array(many * 4),
    B = new Uint8Array(many * 4),
    W = new Uint8Array(many * 4),
    U = new Float32Array(many * 2),
    I = new Uint16Array(all.reduce((n, s) => n + s.tri.length, 0));
  let [at, to] = [0, 0];
  for (const s of all) {
    const n = s.p.length / 3;
    for (let i = 0; i < n; i++) {
      const k = at + i;
      for (let j = 0; j < 3; j++) [P[k * 3 + j], N[k * 4 + j]] = [s.p[i * 3 + j] / 10000, s.n[i * 3 + j]];
      const [a, b, much, is, open] = s.more.subarray(i * 5, i * 5 + 5);
      C[k * 4 + 3] = open;
      M.set([is, s.cloth[i * 2] / 4096, s.cloth[i * 2 + 1] / 4096, 0], k * 4);
      B.set([a, b], k * 4);
      W.set([much, 255 - much], k * 4);
      U.set([s.uv[i * 2] / 65535, s.uv[i * 2 + 1] / 65535], k * 2);
    }
    for (let i = 0; i < s.tri.length; i++) I[to + i] = s.tri[i] + at;
    at += n;
    to += s.tri.length;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(P, 3));
  g.setAttribute('normal', new BufferAttribute(N, 4, true));
  g.setAttribute('color', new BufferAttribute(C, 4, true));
  g.setAttribute('more', new BufferAttribute(M, 4));
  g.setAttribute('bone', new BufferAttribute(B, 4));
  g.setAttribute('weigh', new BufferAttribute(W, 4, true));
  g.setAttribute('uv', new BufferAttribute(U, 2));
  g.setIndex(new BufferAttribute(I, 1));
  return g;
}

const PAINT = /* glsl */ `
uniform sampler2D uSewn,uPano;
float mark_(float d,float w){return clamp(.5-d/w,0.,1.);}
float hash_(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
/** A normal, moved by a picture of bumps that lies on the shape along uv. */
vec3 bumped(vec3 n,vec2 b,vec2 uv){
  vec3 px=dFdx(vAt),py=dFdy(vAt);vec2 ux=dFdx(uv),uy=dFdy(uv);
  vec3 a=cross(py,n),c=cross(n,px);
  vec3 t=a*ux.x+c*uy.x,s=a*ux.y+c*uy.y;
  float k=max(dot(t,t),dot(s,s));
  if(k<1e-12)return n;
  k=inversesqrt(k);
  return normalize(n+t*k*b.x+s*k*b.y);
}
/** Threads that go over and under each other, so many in a metre. How high, and which way it leans. */
vec3 weave(vec3 r,float far){
  vec2 q=(abs(r.x)>abs(r.z)*1.2?r.zy:r.xy)*250.;
  float near=smoothstep(4.6,1.4,far);
  if(near<=0.)return vec3(0.);
  vec2 i=floor(q),u=fract(q)-.5;
  float over=mod(i.x+i.y,2.);
  vec2 z=over>.5?u:u.yx;
  float h=(1.-4.*z.y*z.y)*(.75+.25*cos(z.x*3.1416))+hash_(i)*.25;
  vec2 lean=over>.5?vec2(z.x*.5,z.y*1.5):vec2(z.y*1.5,z.x*.5);
  return vec3(lean,h-.75)*near;
}
/** The face is sewn: two shiny eyes, brows of yarn, and a mouth of thread. */
void sewnFace(vec3 r,float far,inout vec3 c,inout vec3 n,inout float gloss,inout float skin,inout float soft,vec3 yarn){
  if(r.z<.05)return;
  vec2 p=vec2(atan(r.x,r.z*1.13)*.402,r.y-1.196);
  float w=max(length(fwidth(p))*.8,.0007);
  vec4 e=EYES,b=BROWS,m=MOUTH,t=CHEEKS;
  float side=p.x<0.?-1.:1.,a=abs(p.x);
  // Rounds of felt on the cheeks, with their stitches.
  vec2 q=(vec2(a-.232,p.y+.083))/vec2(.049,.039);
  float d=(length(q)-1.)*.043;
  vec3 felt=mix(c*vec3(1.6,.75,.62)+vec3(.12,.01,.01),vec3(.62,.12,.09),.55);
  c=mix(c,felt*(1.+.16*t.z),mark_(d,w));
  float an=atan(q.y,q.x)*2.55;
  c=mix(c,felt*1.55+.05,mark_(abs(d+.0055)-.0013,w)*smoothstep(.12,.28,abs(fract(an)-.5)));
  // The eyes.
  float open=clamp(side>0.?e.x:e.y,0.,1.2);
  vec2 big=vec2(.052,.074)*mix(1.,1.07,smoothstep(1.,1.16,open));
  q=vec2(a-.134,p.y-.014);
  float eye=(length(q/big)-1.)*big.x;
  float up=mix(-.25,1.05,smoothstep(.05,.95,open))*big.y-q.x*q.x*4.;
  float low=mix(-1.1,-.12,SQUINT)*big.y-q.x*q.x*mix(0.,9.,SQUINT);
  float in0=mark_(max(eye,max(q.y-up,low-q.y)),w);
  float shut=1.-smoothstep(.16,.32,open);
  vec2 o=vec2(q.x*side,q.y)-vec2(e.z*.010,e.w*.010);
  vec3 bead=mix(vec3(.010,.006,.007),vec3(.11,.055,.030),smoothstep(-.1,-1.,q.y/big.y)*.8);
  bead=mix(bead,vec3(1.15),mark_(length((o-vec2(-.014,.028))/vec2(1.,1.18))-.0150,w));
  bead=mix(bead,vec3(.85),mark_(length(o-vec2(.017,-.030))-.0075,w));
  c=mix(c,bead,in0*(1.-shut));
  gloss=mix(gloss,.62,in0*(1.-shut));
  skin*=1.-in0;soft*=1.-in0;
  // It stands out like a bead.
  if(in0>.01&&shut<.9)n=bumped(n,-q/big*vec2(side,1.)*.55*in0,p);
  // Shut, or laughing: a line of thread.
  float lid=abs(q.y+.004-(.5-q.x*q.x/(big.x*big.x))*.022*(SQUINT*2.-1.));
  c=mix(c,vec3(.015,.010,.010),shut*mark_(max(lid-.0052,a>0.?abs(q.x)-big.x*.95:1.),w));
  float edge=abs(q.y-up)-.0038;
  c=mix(c,vec3(.015,.010,.010),(1.-shut)*smoothstep(.97,.86,open)*mark_(max(edge,(length(q/big)-1.02)*big.x),w));
  // The brows, twisted as yarn is.
  float lift=side>0.?b.x:b.y;
  float s=(a-.136)/.047;
  float y=p.y-(.014+big.y+.036+lift*.020+.012*(1.-s*s)-b.z*s*.018);
  float fat=.0098*(1.-.35*s*s);
  float brow=mark_(max(abs(y)-fat,(abs(s)-1.)*.047),w);
  c=mix(c,yarn*(.75+.7*abs(sin((s*3.2+y*52.)*3.1416))),brow);
  // The mouth.
  float W=m.y*1.42,x=p.x-m.w*.004,z=clamp(x*x/(W*W),0.,1.);
  float yc=-.112+m.z*.022*(z-.42),g=m.x*.072;
  float top=yc+g*.32*(1.-z),bot=yc-g*pow(max(1.-z,0.),.6);
  float gap=max(max(p.y-top,bot-p.y),abs(x)-W);
  vec3 red=vec3(.20,.022,.030);
  float line0=max(abs(p.y-yc)-.0056,abs(x)-W);
  float stitch=.7+.55*abs(sin((x*62.+p.y*38.)*3.1416));
  c=mix(c,red*stitch,mark_(line0,w)*smoothstep(.12,.03,m.x));
  if(m.x>.02){
    c=mix(c,red*stitch,mark_(gap-.0062,w));
    vec3 in1=vec3(.055,.006,.010);
    in1=mix(in1,vec3(.70,.16,.15),t.y*mark_(length(vec2(x*.8,p.y-bot+.010))-.032,w+.002));
    in1=mix(in1,vec3(.92,.88,.80),t.x*mark_(max(top-.016*(1.-z)-p.y,p.y-top),w));
    c=mix(c,in1,mark_(gap,w));
  }
}
void paint(vec4 more,vec2 uv,vec3 r,float far,inout vec3 c,inout vec3 n,inout float open,inout float gloss,inout float soft,inout float skin){
  int is=int(more.x+.5);
  vec3 yarn=MINE(4).rgb;
  vec4 mine=is==0||is==10?MINE(0):is==1?MINE(1):is==2?MINE(2):is==3?MINE(3):is==4||is==9?MINE(5):is==5?vec4(.89,.80,.66,0.):is==6?MINE(4):is==8?MINE(6):MINE(7);
  c=mine.rgb;
  // A print, where the cloth has one.
  if(mine.a>.5){
    vec2 q=more.yz;
    float k=floor(mine.a-.5);
    vec2 in0=fract(q);
    vec2 gx=dFdx(q),gy=dFdy(q);
    vec3 t=textureGrad(uPano,vec2((k+in0.x*.984+.008)/${PRINTS.length}.,in0.y),gx/vec2(${PRINTS.length}.,1.),gy/vec2(${PRINTS.length}.,1.)).rgb;
    vec3 two=MINE(2).rgb,three=MINE(7).rgb;
    vec3 a=is==2?MINE(1).rgb:two;
    c=c*clamp(1.-t.r-t.g-t.b,0.,1.)+a*t.r+three*t.g+vec3(.89,.80,.66)*t.b;
  }
  if(is==6){
    // Yarn: a few threads that go round each other.
    float close=smoothstep(9.,2.5,far);
    float f=texture2D(uNoise,r.xy*3.1+r.z*2.3).g;
    c*=mix(1.,.72+.62*f,close);
    n=normalize(n+(vec3(f,texture2D(uNoise,r.yz*3.7).r,texture2D(uNoise,r.zx*3.3).b)-.5)*.5*close);
    open=mix(open,open*open,.6);
    return;
  }
  if(is==7){gloss=.55;soft=0.;return;}
  bool flat0=is==5;
  skin=is==0||is==10?1.:0.;
  if(uv.x>0.&&uv.y>0.){
    vec4 t=texture2D(uSewn,uv);
    vec2 b=(t.rg-.5)*2.;
    n=bumped(n,vec2(b.x,b.y)*1.15,uv);
    c=mix(c,vec3(.90,.82,.68),smoothstep(.25,.6,t.b));
  }
  if(is==10)sewnFace(r,far,c,n,gloss,skin,soft,yarn);
  if(!flat0&&soft>.5){
    vec3 k=weave(r,far);
    c*=1.+k.z*.34;
    n=normalize(n+vec3(k.x,k.y,k.x*.5)*.20);
    // Cloth fades a little here and there.
    c*=.94+.13*texture2D(uNoise,r.xy*.9+r.z).r;
  }
}`;

/** Everything that the dolls need, brought and ready for `open(file, { cast })`. */
export async function dolls(): Promise<Cast> {
  const [bytes, sheet] = await Promise.all([
    fetch('dolls.bin').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`dolls.bin: ${r.status}`)))),
    typeof document === 'undefined' ? null : new TextureLoader().loadAsync('sewn.webp'),
  ]);
  return castOf(opened(bytes), sheet);
}
export function castOf(all: readonly Shape[], sheet: Texture | null): Cast {
  const painted = sheet && panos(),
    print = painted && new CanvasTexture(painted);
  if (sheet) {
    sheet.flipY = false;
    sheet.anisotropy = 4;
  }
  if (print) {
    print.flipY = false;
    print.wrapT = RepeatWrapping;
    print.minFilter = LinearMipmapLinearFilter;
    print.anisotropy = 4;
  }
  const most = (k: number, of: (s: Shape) => number) => of(all[k]) + Math.max(...CUTS.map((_, c) => of(all[(c + 1) * 4 + k])));
  return {
    bones: bones(UP),
    // They are wide, and full of wool: the arms do not hang down.
    pose: { lar: 0.42, rar: 0.42, lap: 0.05, rap: 0.05 },
    stride: 0.7,
    room: [0, 1, 2, 3].map((k) => [most(k, (s) => s.p.length / 3), most(k, (s) => s.tri.length)] as const),
    shapes(look) {
      const c = (CUTS.indexOf(cutOf(look)) + 1) * 4;
      return [0, 1, 2, 3].map((k) => sewn([all[k], all[c + k]])) as unknown as ReturnType<Cast['shapes']>;
    },
    rows(look) {
      const luck = (look.skin * 7 + look.hair * 5 + look.top * 3 + look.shoes) % SHOES.length;
      // A print on the shirt, on the shorts or on neither, as their clothes are.
      const wax = [1, 7, 8, 13, 5, 3].includes(look.top) ? 1 + (look.top % PRINTS.length) : 0;
      const low = !wax && [4, 9, 3, 8].includes(look.bottom) ? 1 + (look.bottom % PRINTS.length) : 0;
      const pop = linear(SHOES[(luck + 2) % SHOES.length]);
      return [
        [...linear(SKINS[look.skin] ?? SKINS[2]), 0],
        [...linear(look.main), wax],
        [...linear(look.other), low],
        [...linear(luck % 3 ? BONE : look.other), 0],
        [...linear(HAIRS[look.hairColor] ?? HAIRS[0]), 0],
        [...linear(SHOES[look.shoes % SHOES.length]), 0],
        [...linear(look.other), 2],
        [...pop, 0],
      ];
    },
    uniforms: { uSewn: { value: sheet }, uPano: { value: print } },
    paint: PAINT,
  };
}
