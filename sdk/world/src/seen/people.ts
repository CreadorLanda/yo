import {
  BatchedMesh,
  type BufferGeometry,
  DataTexture,
  DynamicDrawUsage,
  FloatType,
  FrontSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  RGBAFormat,
  ShaderMaterial,
  Vector3,
  type PerspectiveCamera,
} from 'three';
import { writeLook, type PersonLook } from '../look.ts';
import type { Body, Cast, Detail, Mood, Move, Now, People } from '../seen.ts';
import { BONES, colorsOf, HAIR, IS, makeBody, PRINT } from './body.ts';
import { clothTexture, TILE } from './cloth.ts';
import { linear, tone } from './color.ts';
import { EDGES, END, LIGHT, LIT, OUT, SKY } from './glsl.ts';
import type { WorldLight } from './light.ts';
import { fewer } from './fewer.ts';
import { Rig } from './rig.ts';
import type { Uniforms } from './surface.ts';

/** Everybody has a row in one picture of numbers: three points for each bone, and then what is theirs. */
const WIDE = 128;
const OWN = BONES * 3;

const f = (n: number) => n.toFixed(1);

const POINTS = /* glsl */ `
attribute vec4 color,more,bone,weigh;
#include <batching_pars_vertex>
uniform highp sampler2D uPeople;
varying vec3 vAt,vN,vRest;
varying vec4 vC;
varying vec2 vUv;
flat varying vec2 vIs;
#ifdef CAST
varying vec4 vMore;
#endif
flat varying int vWho;
vec3 light(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
void main(){
  int who=int(getIndirectIndex(gl_DrawID)+.5);
  vec4 X=vec4(0.),Y=vec4(0.),Z=vec4(0.);
  for(int i=0;i<4;i++){
    float w=weigh[i];
    if(w<=0.)continue;
    int b=int(bone[i]+.5)*3;
    X+=w*texelFetch(uPeople,ivec2(b,who),0);
    Y+=w*texelFetch(uPeople,ivec2(b+1,who),0);
    Z+=w*texelFetch(uPeople,ivec2(b+2,who),0);
  }
  vec4 p=vec4(position,1.);
  vec3 at=vec3(dot(X,p),dot(Y,p),dot(Z,p));
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
  #ifndef DEPTH
    vAt=at;
    vN=vec3(dot(X.xyz,normal),dot(Y.xyz,normal),dot(Z.xyz,normal));
    vRest=position;
    vC=vec4(light(color.rgb),color.a);
    vUv=uv;
    vIs=more.xy;
    #ifdef CAST
    vMore=more;
    #endif
    vWho=who;
  #endif
}`;

/**
 * The face is painted on the head by the graphics card, out of lines and rounds, so that it is sharp from near and
 * from far and goes from any mood to any other.
 */
const FACE = /* glsl */ `
float mark(float d,float w){return clamp(.5-d/w,0.,1.);}
vec3 face(vec3 skin,vec2 p,float w,out float wet){
  wet=0.;
  #define OWN(n) texelFetch(uPeople,ivec2(${OWN}+n,vWho),0)
  vec4 e=OWN(2),b=OWN(3),m=OWN(4),t=OWN(5),k=OWN(6),g=OWN(7);
  vec3 hair=OWN(9).rgb;
  vec3 c=skin;
  float dark=clamp(1.-dot(skin,vec3(.6)),0.,1.);
  vec3 blood=mix(vec3(.80,.18,.14),vec3(.42,.055,.045),dark);
  float side=p.x<0.?-1.:1.,a=abs(p.x);
  // The cheeks, and what is on them.
  vec2 q=vec2(a-.128,p.y+.075);
  c=mix(c,blood,(.13+.3*t.z)*exp(-dot(q,q)*620.));
  if(g.x>.01){
    vec2 u=vec2(p.x,p.y)/.0165;vec2 i=floor(u);
    vec2 h=fract(sin(vec2(dot(i,vec2(12.7,41.3)),dot(i,vec2(69.5,18.1))))*437.5);
    float d=length(fract(u)-.5-(h-.5)*.6)*.0165-.0021*(.6+.7*h.x);
    float where=smoothstep(.155,.12,a)*smoothstep(-.115,-.085,p.y)*smoothstep(-.02,-.045,p.y)*step(.28,h.y);
    c=mix(c,skin*vec3(.52,.4,.34),g.x*.62*where*mark(d,w));
  }
  if(g.y>.01)c=mix(c,skin*.22,mark(length(p-vec2(.062,-.098))-.0052,w));

  // ---- the eyes
  float open=(side>0.?e.x:e.y);
  vec2 big=k.xy;
  q=vec2(a-.086,p.y+.012);
  q.y+=q.x*.1*k.z;
  float squint=g.w;
  float x2=q.x*q.x/(big.x*big.x);
  float up=mix(-.5*big.y,1.12*big.y,open)-x2*big.y*.42*(1.-.3*open);
  float low=mix(-1.1,-.18,squint)*big.y-x2*big.y*(.1+.34*squint);
  float round0=(length(q/big)-1.)*min(big.x,big.y);
  float eye=max(round0,max(q.y-up,low-q.y));
  if(open>.13){
    float in0=mark(eye,w);
    vec3 white=vec3(1.3,1.27,1.22);
    // Under the lid it is darker.
    white*=mix(.62,1.,smoothstep(.0,-.022,q.y-up));
    vec2 o=vec2(q.x*side,q.y)-vec2(e.z*.0135-side*.0035,e.w*.0125-.003);
    float r=big.x*.84;
    float d=length(o)-r;
    vec3 iris=mix(vec3(.045,.018,.009),vec3(.27,.115,.045)*(.7+g.z*1.6),smoothstep(.25,-.95,o.y/r)*.9);
    iris=mix(iris,vec3(.012,.006,.005),mark(length(o)-r*.55,w+.003));
    iris=mix(iris,vec3(.02,.008,.006),smoothstep(-.0065,-.001,d));
    vec3 col=mix(white,iris,mark(d,w));
    col=mix(col,vec3(1.7),mark(length(o-vec2(-.0095,.0135))-.0088,w));
    col=mix(col,vec3(1.),.72*mark(length(o-vec2(.011,-.0125))-.0042,w));
    c=mix(c,col,in0);
    wet=in0;
  }
  // The line of the lashes, thicker to the outside; and the line of an eye that is shut.
  float thick=.0042+.0024*k.z+.0025*smoothstep(-.6,1.,q.x/big.x);
  float shut=1.-smoothstep(.1,.3,open);
  float lid=mix(abs(eye),abs(q.y-(mix(-.34,.02,squint)*big.y+mix(1.,-1.,squint)*(x2-.5)*big.y*.36)),shut);
  float along=mix(smoothstep(-.1*big.y,.45*big.y,q.y),smoothstep(1.06,.98,abs(q.x)/big.x),shut);
  c=mix(c,vec3(.028,.012,.01),along*mark(lid-thick*mix(1.,.86,shut),w));
  if(k.z>.4){
    float s=1.;
    for(int i=0;i<3;i++){
      float n=float(i);
      vec2 r0=vec2(big.x*(.62+.17*n),big.y*mix(mix(.86,.62,n*.5)-.16*n,-.3-.06*n,shut));
      vec2 dir=normalize(vec2(.55+.38*n,mix(.95-.36*n,-.35,shut)));
      vec2 z=q-r0;float h=clamp(dot(z,dir),0.,.0165-.002*n);
      s=min(s,length(z-dir*h)-.0028*(1.-h/.02));
    }
    c=mix(c,vec3(.028,.012,.01),mark(s,w));
  }

  // ---- the brows
  float lift=side>0.?b.x:b.y;
  float s=(a-.089)/.037;
  float yb=-.012+big.y+.031+lift*.021+.0085*(1.-s*s)*(1.+b.w)-b.z*s*.0135;
  float fat=k.w*(1.-.5*smoothstep(-.1,1.05,s))*smoothstep(-1.16,-.9,s);
  c=mix(c,hair*.55+vec3(.006),step(abs(s),1.2)*.94*mark(max(abs(p.y-yb)-fat,(abs(s)-1.06)*.037),w));

  // ---- the mouth
  float W=m.y;
  float mx=p.x-m.w*.004;
  float r2=clamp(mx*mx/(W*W),0.,1.);
  float yc=-.121+m.z*.0165*(r2-.42);
  float o=m.x*.06;
  float top=yc+o*mix(.52,.16,smoothstep(.024,.036,W))*(1.-r2),bot=yc-o*pow(max(1.-r2,0.),.62);
  float gap=max(max(p.y-top,bot-p.y),abs(mx)-W);
  vec3 lip=mix(skin*vec3(.62,.42,.4),blood,.32);
  float line0=max(abs(p.y-yc)-.0043*(1.-.5*r2),abs(mx)-W);
  c=mix(c,skin*vec3(.3,.17,.15),mark(line0,w)*smoothstep(.12,.02,m.x));
  if(m.x>.015){
    c=mix(c,lip,mark(gap-.0052,w));
    vec3 in1=vec3(.115,.014,.018);
    in1=mix(in1,vec3(.62,.13,.12),t.y*mark(length(vec2(mx*.82,p.y-bot+.009))-.0235,w+.003));
    float teeth=max(top-.0125*(.6+.4*(1.-r2))-p.y,p.y-top);
    vec3 bite=vec3(1.3,1.27,1.2);
    if(t.w>.5)bite=mix(bite,vec3(.115,.014,.018),mark(abs(mx)-.0019,w));
    in1=mix(in1,bite,t.x*mark(teeth,w));
    c=mix(c,in1,mark(gap,w));
  }
  // The little hollow under the lip, and tears that run.
  c*=1.-.13*exp(-pow((p.y-yc+o+.021)*70.,2.)-mx*mx*2200.);
  if(t.w<0.){
    float u=-t.w;
    for(int i=0;i<2;i++){
      float v=fract(u+float(i)*.5);
      vec2 z=vec2(a-.098-.012*v,p.y+.058+.12*v*v);
      float d=length(vec2(z.x,z.y-.004))-.0075*smoothstep(0.,.2,v)*(1.-.4*v);
      float in2=mark(d,w)*smoothstep(1.,.85,v);
      c=mix(c,vec3(.62,.82,.98),in2*.75);
      wet=max(wet,in2);
    }
  }
  return c;
}`;

const BODY = /* glsl */ `
uniform highp sampler2D uPeople;
uniform highp sampler2DArray uCloth;
uniform vec3 uWhite,uInk;
varying vec3 vAt,vN,vRest;
varying vec4 vC;
varying vec2 vUv;
flat varying vec2 vIs;
flat varying int vWho;
uniform float uEdge;
${SKY}${OUT}${LIGHT}${LIT}${EDGES}${FACE}
float tile(float n){return n<.5?${TILE[0]}:n<1.5?${TILE[1]}:n<2.5?${TILE[2]}:n<3.5?${TILE[3]}:n<4.5?${TILE[4]}:n<5.5?${TILE[5]}:n<6.5?${TILE[6]}:${TILE[7]};}
void main(){
  vec4 mine=texelFetch(uPeople,ivec2(${OWN},vWho),0),other=texelFetch(uPeople,ivec2(${OWN + 1},vWho),0);
  vec3 v=cameraPosition-vAt;
  float far=length(v);v/=far;
  // Somebody whose network fell is there and not there, and so is whoever stands in the lens.
  float there=min(1.-other.a*.72,smoothstep(.42,.95,far));
  if(there<.99&&grainy(gl_FragCoord.xy)+.5>there)discard;
  vec3 n=normalize(vN);
  vec3 alb=vC.rgb;
  float ao=vC.a,gloss=0.,rim=uEdge,is=vIs.x,of=vIs.y;
  float skin=0.,soft=0.;
  vec3 more=vec3(0.);
  if(is<.5||(is>3.5&&is<4.5)){
    skin=1.;
    if(is>1.&&vRest.z>.03){
      float wet;
      float w=max(length(fwidth(vUv))*.75,.0006);
      alb=face(alb,vUv,w,wet);
      gloss=wet*.35;
      skin=1.-wet;
    }
  }else if(is<1.5){
    soft=1.;
  }else if(is<2.5){
    soft=1.;
    if(of<7.5){
      vec4 t=texture(uCloth,vec3(vUv/tile(of),of));
      vec3 two=of>5.5?alb:other.rgb;
      alb=alb*clamp(1.-t.r-t.g-t.b,0.,1.)+two*t.r+uWhite*t.g+uInk*t.b;
      alb*=mix(1.,t.a*1.33,smoothstep(14.,4.,far));
    }else{
      // The number: large on the back, and small on the heart.
      bool behind=abs(vUv.x)<.2;
      vec2 q=behind?vec2(-vUv.x,vUv.y-.835)/.17:vec2((vUv.x>0.?.408-vUv.x:-.408-vUv.x)-.052,vUv.y-.9)/.062;
      float n0=floor(mine.a+.5),two=n0>9.5?1.:0.;
      q.x/=.86;
      float at=q.x+(two>.5?.62:.5);
      float which=two>.5?(at<.62?floor(n0/10.):mod(n0,10.)):n0;
      vec2 u=vec2(two>.5?(at<.62?at+.19:at-.43):at,q.y+.5);
      if(u.x>.02&&u.x<.98&&u.y>.02&&u.y<.98&&at>-.2&&at<1.45)alb=mix(alb,other.rgb,textureGrad(uCloth,vec3(u,8.+which),dFdx(vUv)*6.,dFdy(vUv)*6.).r);
      alb*=mix(1.,.93+.07*sin(vUv.y*900.),smoothstep(5.,2.,far));
    }
  }else if(is<3.5){
    // Hair: many thin things that shine along their length, or curl.
    float close=smoothstep(12.,3.,far);
    if(of>1.5){
      float y=vUv.y/.024,x=fract(vUv.x*22.);
      float z=abs(fract(y+abs(x-.5)*.7)-.5)*2.;
      alb*=1.+close*(.55*z-.32);
      ao*=mix(1.,.62+.38*z,close);
      n=normalize(n+vec3(0.,(fract(y+abs(x-.5)*.7)-.5)*.9*close,0.));
    }else if(of>.5){
      // From the side that it is seen from, so that no curl is drawn out into a line.
      vec3 b=abs(cross(dFdx(vRest),dFdy(vRest)));b/=b.x+b.y+b.z+1e-9;b=smoothstep(.2,.55,b);b/=b.x+b.y+b.z+1e-5;
      vec4 t=texture(uNoise,vRest.zy*4.)*b.x+texture(uNoise,vRest.xz*4.)*b.y+texture(uNoise,vRest.xy*4.)*b.z;
      alb*=1.+close*((t.b-.4)*.55+(t.g-.5)*.4);
      n=normalize(n+vec3(t.g-.5,t.b-.42,t.r-.5)*.6*close);
      ao*=mix(1.,.72+.45*t.b,close);
    }else{
      float s=texture(uNoise,vec2(vUv.x*4.6,vUv.y*.34)).g;
      alb*=1.+(s-.5)*1.1*close;
      vec3 T=normalize(vec3(0.,-1.,0.)+n*dot(n,vec3(0.,1.,0.))+vec3(.001));
      float h=dot(T,normalize(v+uSun));
      more=(alb*2.4+.07)*pow(max(1.-h*h,0.),20.)*(.4+1.1*s)*.8;
      alb*=1.15;
    }
    rim*=1.25;
  }else gloss=of/255.;
  if(soft>.5){
    // Cloth is never quite smooth.
    vec4 t=texture(uNoise,vRest.xy*1.3+vRest.z*.7);
    n=normalize(n+vec3(t.r-.5,t.a-.5,t.r-t.a)*.3);
    alb*=1.+(t.a-.5)*.13;
  }
  float s;
  vec3 c=lit(alb,n,v,vAt,ao,gloss,rim,s);
  float d=dot(n,uSun),edge=1.-clamp(dot(n,v),0.,1.);
  if(skin>.01){
    // Blood under the skin where the light ends, and the shine of its surface.
    c+=skin*alb*vec3(.95,.24,.1)*uSunCol*(smoothstep(-.35,.1,d)*smoothstep(.55,.08,d)*.42*mix(.35,1.,s));
    float e=max(dot(n,normalize(v+uSun)),0.);
    c+=skin*uSunCol*(pow(e,26.)*.105*s*smoothstep(0.,.3,d));
    c+=skin*ambient(reflect(-v,n))*(edge*edge*.16+.012)*ao;
  }
  c+=soft*alb*ambient(n)*edge*edge*.32;
  // A little light from where they are looked at, or a face against the sun would be lost.
  c+=alb*uAround*((.2+.16*skin)*max(dot(n,v),0.)*ao);
  c+=more*uSunCol*(s*.8+.2)*mix(.3,1.,smoothstep(-.2,.5,d));
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),1.);
${END}
}`;
void [PRINT, IS, HAIR, f];

/** People that a game brought: the same light, and a paint of their own. */
const PAINTED = (paint: string) => /* glsl */ `
uniform highp sampler2D uPeople;
varying vec3 vAt,vN,vRest;
varying vec4 vC;
varying vec2 vUv;
varying vec4 vMore;
flat varying int vWho;
uniform float uEdge;
${SKY}${OUT}${LIGHT}${LIT}
#define ROW(n) texelFetch(uPeople,ivec2(n,vWho),0)
#define MINE(n) ROW(${OWN + 10}+n)
#define EYES ROW(${OWN + 2})
#define BROWS ROW(${OWN + 3})
#define MOUTH ROW(${OWN + 4})
#define CHEEKS ROW(${OWN + 5})
#define SQUINT ROW(${OWN + 7}).w
${paint}
void main(){
  vec3 v=cameraPosition-vAt;
  float far=length(v);v/=far;
  // Who stands between the lens and the others is seen through, for they are large.
  float there=min(1.-ROW(${OWN + 1}).a*.72,smoothstep(.7,2.,far));
  if(there<.99&&grainy(gl_FragCoord.xy)+.5>there)discard;
  vec3 n=normalize(vN),alb=vC.rgb;
  float ao=vC.a,gloss=0.,soft=1.,skin=0.,s;
  paint(vMore,vUv,vRest,far,alb,n,ao,gloss,soft,skin);
  vec3 c=lit(alb,n,v,vAt,ao,gloss,uEdge,s);
  float d=dot(n,uSun),edge=1.-clamp(dot(n,v),0.,1.);
  c+=skin*alb*vec3(.95,.24,.1)*uSunCol*(smoothstep(-.35,.1,d)*smoothstep(.55,.08,d)*.3*mix(.35,1.,s));
  // Fine hairs stand out of cloth, and take the light at its edge.
  c+=soft*alb*ambient(n)*edge*edge*.45;
  c+=alb*uAround*((.2+.1*skin)*max(dot(n,v),0.)*ao);
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),1.);
${END}
}`;

/** For each detail: from how far away somebody is drawn with fewer points. */
const NEAR = [4.5, 7, 9, 11];
/**
 * No more than so many of them at once, by detail, and from where each of the last two shapes is enough. Who is so close that
 * one sees their eyelashes is whole too, up to four of them: on a podium, or when friends stand together.
 */
const FIRST = [1, 1, 2, 2];
const CLOSE = { far: 4.6, most: 4 };
const LESS = [
  [5, 10],
  [6, 14],
  [7.5, 19],
  [8, 22],
];
/** What a body may have at the most, near and far, so that a change of clothes finds room: whoever has on the most that there is, all at once. */
export const ROOM = { points: 4200, corners: 16500, farPoints: 3600, farCorners: 18600, midPoints: 1900, midCorners: 9600, smallPoints: 1200, smallCorners: 6000 };

/** The same for one alone, whole, as in the mirror. */
export const WHOLE = { points: 10400, corners: 58500 };

/**
 * The body, or as much of it as there is room for. Looks come from other phones, and one that is too much for this one
 * would stop the world for everybody in it.
 */
function within(g: BufferGeometry, points: number, corners: number, cell: number): BufferGeometry {
  let it = g;
  // Larger cells each time, and less and less of its skin that has to be left: in the end, anything fits.
  for (let k = 0; it.getAttribute('position').count > points || it.getIndex()!.count > corners; k++) it = fewer(g, cell * 1.4 ** k, Math.max(0, 0.62 - 0.06 * k));
  return it;
}
/** The nearest shape: as round as it can be with this many triangles. Much hair and a hat leave less for the rest. */
const MOST = 5200;
function lighter(look: PersonLook): BufferGeometry {
  let it = makeBody(look, 1, 0.55);
  for (const fine of [0.38, 0.22]) if (it.getIndex()!.count > MOST * 3) it = makeBody(look, 1, fine);
  return it;
}
/** A braid is thin, and would be a flat ribbon long before straight hair changes at all. So hair keeps more of its shape than the rest. */
const holds = (g: BufferGeometry, rest: number) => (point: number) => (g.getAttribute('more').getX(point) === IS.hair ? 0.8 : rest);
/** Somebody in the four sizes that a world draws them in: near, far, further and smallest. */
export function bodiesOf(look: PersonLook): [BufferGeometry, BufferGeometry, BufferGeometry, BufferGeometry] {
  const [near, far] = [lighter(look), makeBody(look, 0)];
  return [
    within(near, ROOM.points, ROOM.corners, 0.012),
    within(far, ROOM.farPoints, ROOM.farCorners, 0.02),
    within(fewer(far, 0.034, holds(far, 0.62)), ROOM.midPoints, ROOM.midCorners, 0.05),
    within(fewer(far, 0.1, holds(far, 0.5)), ROOM.smallPoints, ROOM.smallCorners, 0.14),
  ];
}

type Eyes = readonly [wide: number, high: number, lash: number, brow: number, freckles: number, mole: number, gap: number, light: number, blush: number];
/** The eight faces: how large the eyes, the lashes, the brows, freckles, a mark, a gap in the teeth, how light the eyes, the cheeks. */
const FACES: readonly Eyes[] = [
  [0.0385, 0.0495, 0, 0.0062, 0, 0, 0, 0.35, 0],
  [0.0395, 0.0505, 1, 0.0048, 0, 0, 0, 0.4, 0.15],
  [0.038, 0.048, 0, 0.0056, 1, 0, 0, 0.75, 0.1],
  [0.041, 0.043, 0.3, 0.0058, 0, 0, 0, 0.3, 0],
  [0.0375, 0.0475, 0, 0.0092, 0, 0, 0, 0.2, 0],
  [0.039, 0.0485, 0.6, 0.005, 0, 1, 0, 0.35, 0.05],
  [0.0375, 0.051, 0.1, 0.0055, 0, 0, 0, 0.5, 0.75],
  [0.0385, 0.049, 0, 0.0058, 0, 0, 1, 0.45, 0.2],
];

/** Shadows are drawn from the smallest shapes: nobody counts the fingers of a shadow. */
class Bodies extends BatchedMesh {
  readonly plain: number[] = [];
  readonly near: number[] = [];
  override onBeforeShadow(...all: Parameters<BatchedMesh['onBeforeShadow']>) {
    this.plain.forEach((g, i) => g !== undefined && this.setGeometryIdAt(i, g));
    super.onBeforeShadow(...all);
    this.near.forEach((g, i) => g !== undefined && this.setGeometryIdAt(i, g));
  }
}

class Person implements Body {
  readonly rig: Rig;
  readonly hands = new Vector3();
  readonly top = new Vector3();
  look!: PersonLook;
  now: Now = { at: new Vector3(), turn: 0, doing: 'stand', speed: 0, rise: 0 };
  /** Which of their shapes is drawn: 0 is the finest. */
  level = 0;
  readonly ids: number[] = [-1, -1, -1, -1];
  constructor(
    private readonly home: Crowd,
    readonly row: number,
    look: PersonLook,
  ) {
    // Out of what they look like, so that a friend moves the same on every phone.
    const seed = [...JSON.stringify(look)].reduce((n, l) => (Math.imul(n, 33) ^ l.charCodeAt(0)) >>> 0, 5381) / 4294967296;
    this.rig = new Rig(seed, home.rows(row), home.cast);
    this.rig.onStep = (x, y, z, hard) => home.step?.(this, STEP.set(x, y, z), hard);
    this.dress(look);
  }
  /** What they have on, as text, and when they put it on. */
  private worn = '';
  private since = -9;
  /**
   * A body is a lot of work, and all the pictures wait for it. So whoever looks the same is left as they are, and of many
   * changes that come together only the last one is made, once a second at the most. In the mirror nobody waits.
   */
  dress(look: PersonLook) {
    this.look = look;
    if (this.home.only !== null) this.puts();
    else this.changes();
  }
  /** Puts on what they should have on, if it is another thing and it is time. Answers whether there was anything to do. */
  changes(): boolean {
    if (this.home.time - this.since < 1 || writeLook(this.look) === this.worn) return false;
    this.puts();
    return true;
  }
  private puts() {
    this.worn = writeLook(this.look);
    this.since = this.home.time;
    this.home.wear(this);
  }
  show(now: Now) {
    const n = this.now;
    n.at.copy(now.at);
    Object.assign(n, { turn: now.turn, doing: now.doing, speed: now.speed, rise: now.rise, slope: now.slope, floor: now.floor, eyes: now.eyes, holds: now.holds, size: now.size, gone: now.gone });
  }
  play(move: Move | null) {
    this.rig.play(move);
  }
  mood(is: Mood) {
    this.rig.feel(is);
  }
  talk(seconds: number) {
    this.rig.speak(seconds);
  }
  land(from: number) {
    this.rig.land(from);
  }
}
const STEP = new Vector3();
const M = new Matrix4();
const HIDDEN = new Matrix4().makeScale(0, 0, 0);

export class Crowd implements People {
  readonly node = new Group();
  step: People['step'] = null;
  private readonly data: Float32Array;
  private readonly rowsOf: DataTexture;
  private readonly mesh: Bodies;
  private readonly depth: ShaderMaterial;
  private readonly blobs: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly all: Person[] = [];
  private readonly free: number[] = [];
  private how: Detail = 3;

  constructor(
    light: WorldLight,
    readonly most: number,
    /** Always drawn in this detail, whatever is far: for a picture of somebody, where a world of sizes would only take time to make. */
    readonly only: 0 | 1 | null = null,
    /** Drawn as a game draws its own people. */
    readonly cast: Cast | null = null,
  ) {
    this.data = new Float32Array(WIDE * most * 4);
    const t = (this.rowsOf = new DataTexture(this.data, WIDE, most, RGBAFormat, FloatType));
    t.magFilter = t.minFilter = NearestFilter;
    t.needsUpdate = true;
    const own: Uniforms = {
      uPeople: { value: t },
      uCloth: { value: clothTexture() },
      uWhite: { value: new Vector3(...light.color('bone')) },
      uInk: { value: new Vector3(...light.color('ink')).multiplyScalar(0.6) },
    };
    const material = new ShaderMaterial({ uniforms: { ...light.shared, ...own, ...cast?.uniforms }, defines: cast ? { CAST: '' } : {}, vertexShader: POINTS, fragmentShader: cast ? PAINTED(cast.paint) : BODY, side: FrontSide, shadowSide: FrontSide });
    this.depth = new ShaderMaterial({ uniforms: { ...own }, defines: { DEPTH: '' }, vertexShader: POINTS, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' });
    this.mesh = new Bodies(most, 8, 24, material);
    this.mesh.sortObjects = false;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = this.depth;
    this.mesh.layers.set(2);
    this.mesh.renderOrder = -3;
    for (let i = most - 1; i >= 0; i--) this.free.push(i);

    const g = new InstancedBufferGeometry();
    const p = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    g.index = p.index;
    g.setAttribute('position', p.getAttribute('position'));
    const at = new InstancedBufferAttribute(new Float32Array(most * 3 * 4), 4);
    const how = new InstancedBufferAttribute(new Float32Array(most * 3 * 4), 4);
    at.setUsage(DynamicDrawUsage);
    how.setUsage(DynamicDrawUsage);
    g.setAttribute('at', at);
    g.setAttribute('how', how);
    g.instanceCount = 0;
    this.blobs = new Mesh(g, blobSurface(light.shared));
    this.blobs.frustumCulled = false;
    this.blobs.renderOrder = 3;
    this.blobs.layers.set(2);
    this.node.add(this.mesh, this.blobs);
  }
  rows(row: number) {
    return this.data.subarray(row * WIDE * 4, row * WIDE * 4 + BONES * 12);
  }

  join(look: PersonLook): Body {
    const row = this.free.pop();
    if (row === undefined) throw new Error(`There is room for ${this.most} people here, and no more.`);
    const it = new Person(this, row, look);
    this.all.push(it);
    return it;
  }
  leave(body: Body) {
    const it = body as Person;
    const i = this.all.indexOf(it);
    if (i < 0) return;
    this.all.splice(i, 1);
    this.mesh.setVisibleAt(it.row, false);
    this.free.push(it.row);
  }

  /** What they look like, from near and from far: two shapes, in the room that is theirs. */
  wear(it: Person) {
    const { mesh } = this;
    if (this.cast && this.only !== null) {
      const [near, ...rest] = this.cast.shapes(it.look);
      rest.forEach((g) => g.dispose());
      return this.wearOne(it, near);
    }
    if (this.only !== null) return this.wearOne(it, within(makeBody(it.look, this.only, 1, this.part), WHOLE.points, WHOLE.corners, 0.012));
    const all = this.cast ? this.cast.shapes(it.look) : bodiesOf(it.look);
    const room = this.cast?.room ?? [[ROOM.points, ROOM.corners], [ROOM.farPoints, ROOM.farCorners], [ROOM.midPoints, ROOM.midCorners], [ROOM.smallPoints, ROOM.smallCorners]];
    const { ids } = it;
    if (ids[0] < 0) {
      const had = this.places[it.row];
      if (had) had.forEach((id, k) => (ids[k] = id));
      else {
        const [p, c] = [0, 1].map((k) => room.reduce((n, r) => n + r[k], 0));
        if (mesh.unusedVertexCount < p || mesh.unusedIndexCount < c) {
          this.room = Math.min(this.most, Math.max(2, this.room * 2));
          mesh.setGeometrySize(p * this.room + 8, c * this.room + 24);
        }
        all.forEach((g, k) => (ids[k] = mesh.addGeometry(g, room[k][0], room[k][1])));
        this.places[it.row] = [...ids];
        // Rows and places in the call are the same number, whoever comes and goes.
        while (mesh.instanceCount <= it.row) {
          const id = mesh.addInstance(ids[0]);
          mesh.setMatrixAt(id, HIDDEN);
          mesh.setVisibleAt(id, false);
        }
      }
    }
    for (const [k, g] of all.entries()) {
      mesh.setGeometryAt(ids[k], g);
      g.dispose();
    }
    this.shape(it);
    this.color(it);
  }
  private wearOne(it: Person, body: BufferGeometry) {
    const { mesh } = this;
    if (it.ids[0] < 0) {
      const had = this.places[it.row];
      if (!had && mesh.unusedVertexCount < WHOLE.points) mesh.setGeometrySize(WHOLE.points * this.most + 8, WHOLE.corners * this.most + 24);
      it.ids.fill(had ? had[0] : mesh.addGeometry(body, WHOLE.points, WHOLE.corners));
      this.places[it.row] = [...it.ids];
      while (mesh.instanceCount <= it.row) mesh.setMatrixAt(mesh.addInstance(it.ids[0]), HIDDEN);
    }
    mesh.setGeometryAt(it.ids[0], body);
    body.dispose();
    this.shape(it);
    this.color(it);
  }
  private color(it: Person) {
    const { mesh, data } = this;
    mesh.setVisibleAt(it.row, true);
    const c = colorsOf(it.look);
    const e = FACES[it.look.face] ?? FACES[0];
    const o = (it.row * WIDE + OWN) * 4;
    data.set([...linear(c.main), it.look.number ?? 10], o);
    data.set([...linear(c.other), 0], o + 4);
    data.set([e[0], e[1], e[2], e[3]], o + 24);
    data.set([e[4], e[5], e[7], 0], o + 28);
    data.set([...linear(c.skin), 0], o + 32);
    data.set([...linear(tone(c.hair, c.hair[0] > 0.6 ? -0.12 : 0)), 0], o + 36);
    this.cast?.rows?.(it.look).slice(0, 8).forEach((row, k) => data.set(row, o + 40 + k * 4));
    this.rowsOf.needsUpdate = true;
  }
  /** All of them in one of the four sizes, for whoever wants to see it from near. */
  put(size: number) {
    for (const it of this.all) {
      it.level = size;
      this.shape(it);
    }
  }
  private shape(it: Person) {
    const id = it.ids[it.level];
    this.mesh.near[it.row] = id;
    this.mesh.plain[it.row] = it.ids[3];
    this.mesh.setGeometryIdAt(it.row, id);
  }
  private readonly places: Record<number, number[]> = {};
  /** Those who are nearest to the eye, which alone are drawn with all that they have. */
  private readonly first: { it: Person; far: number }[] = [];
  private room = 1;

  /** For small pictures of a face, which have no legs in them. */
  part: 'head' | undefined;
  /** Seconds that they have been drawn for. */
  time = 0;

  update(t: number, dt: number, camera: PerspectiveCamera) {
    const { data, mesh } = this;
    this.time += dt;
    // One body in each picture, when a whole room changes its clothes at once.
    this.all.some((it) => it.changes());
    const g = this.blobs.geometry;
    const [at, how] = [g.getAttribute('at') as InstancedBufferAttribute, g.getAttribute('how') as InstancedBufferAttribute];
    let n = 0;
    const lens = Math.tan((camera.fov * Math.PI) / 360) / 0.55;
    const { first } = this;
    first.length = 0;
    for (const it of this.all) {
      const far = (camera.position.distanceTo(it.now.at) * lens) / (it.now.size ?? 1);
      // Whoever is one of the first stays so until somebody is nearer by more than a little.
      if (far < NEAR[this.how] * (it.level ? 1 : 1.1)) first.push({ it, far: it.level ? far : far * 0.9 });
    }
    first.sort((a, b) => a.far - b.far);
    const close = this.how > 1 ? first.filter((f) => f.far < CLOSE.far).length : 0;
    first.length = Math.min(first.length, Math.max(FIRST[this.how], Math.min(CLOSE.most, close)));
    for (const it of this.all) {
      const { rig, now } = it;
      const size = now.size ?? 1;
      const far = (camera.position.distanceTo(now.at) * lens) / size;
      const [a, b] = LESS[this.how];
      const level = first.some((f) => f.it === it) ? 0 : far < a * (it.level > 1 ? 0.93 : 1) ? 1 : far < b * (it.level > 2 ? 0.93 : 1) ? 2 : 3;
      if (level !== it.level) {
        it.level = level;
        this.shape(it);
      }
      rig.update(dt, now, far < 45);
      it.hands.set(...rig.hands);
      it.top.set(...rig.top);
      mesh.setMatrixAt(it.row, M.makeScale(size * 1.25, size * 1.25, size * 1.25).setPosition(now.at.x, now.at.y - 0.12 * size, now.at.z));

      const o = (it.row * WIDE + OWN) * 4;
      const { face, look } = rig;
      const e = FACES[it.look.face] ?? FACES[0];
      const open = face.open * rig.blink;
      data[o + 7] = now.gone ?? 0;
      data.set([open, open, look[0], look[1]], o + 8);
      data.set([face.brow, face.brow, face.tilt, face.round], o + 12);
      data.set([face.mouth, face.wide, face.curve, 0], o + 16);
      data.set([face.teeth, face.tongue, face.blush + e[8] * 0.6, rig.tears ? -rig.tears : e[6]], o + 20);
      data[o + 31] = face.squint;

      // The dark under their feet, and the round that shows where they will come down.
      const gone = 1 - (now.gone ?? 0) * 0.7;
      const floor = now.floor ?? now.at.y;
      const up = Math.max(0, now.at.y - floor);
      const flying = now.doing === 'jump' || now.doing === 'fall' || up > 0.12;
      const s = now.slope;
      const [sx, sz] = s && s.y > 0.3 && !flying ? [-s.x / s.y, -s.z / s.y] : [0, 0];
      if (now.doing === 'swim' || now.floor === null) continue;
      // Where nothing that moves has a shadow of its own, this one is all there is.
      const only = this.how === 0 && this.only === null;
      const big = flying ? size * 0.36 : size * (only ? 0.62 : 0.4);
      at.setXYZW(n, now.at.x, floor + 0.022, now.at.z, big * (flying ? Math.max(0.55, 1 - up * 0.05) : 1));
      how.setXYZW(n++, sx, sz, gone * (flying ? 0.62 * Math.max(0.35, 1 - up * 0.06) : only ? 0.66 : 0.42), 0);
      if (flying) continue;
      for (const i of [0, 1]) {
        const f = rig.feetAt(i);
        const lift = Math.max(0, f[1] - floor - (sx * (f[0] - now.at.x) + sz * (f[2] - now.at.z)));
        if (lift > 0.3 * size) continue;
        at.setXYZW(n, f[0], f[1] - lift + 0.026, f[2], 0.15 * size * (1 + lift * 1.6));
        how.setXYZW(n++, sx, sz, gone * 0.66 * (1 - lift / (0.3 * size)), 0);
      }
    }
    void t;
    g.instanceCount = n;
    at.needsUpdate = how.needsUpdate = true;
    this.rowsOf.needsUpdate = true;
    mesh.visible = this.all.length > 0;
  }
  detail(is: Detail) {
    this.how = is;
  }
  drop() {
    const own = (this.mesh.material as ShaderMaterial).uniforms;
    (own.uCloth.value as DataTexture).dispose();
    this.rowsOf.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
    this.depth.dispose();
    this.mesh.dispose();
    this.blobs.geometry.dispose();
    this.blobs.material.dispose();
    this.node.removeFromParent();
  }
}

/** The dark that is under everything that stands: round, soft, and lying on the ground. */
const blobSurface = (shared: Uniforms) =>
  new ShaderMaterial({
    uniforms: { ...shared },
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -8,
    vertexShader: /* glsl */ `
      attribute vec4 at,how;varying vec2 q;varying float k;
      void main(){q=position.xz;vec3 p=at.xyz+vec3(position.x*at.w,0.,position.z*at.w);p.y+=how.x*position.x*at.w+how.y*position.z*at.w;
      vec4 e=viewMatrix*vec4(p,1.);k=how.z*smoothstep(60.,30.,-e.z);gl_Position=projectionMatrix*e;}`,
    fragmentShader: /* glsl */ `
      varying vec2 q;varying float k;uniform vec3 uBelow;
      void main(){float r=dot(q,q);float a=max(1.-r,0.);gl_FragColor=vec4(uBelow*.12,a*a*k);}`,
  });

/** Everybody who is in a world, up to `most` of them, drawn together. */
export const makePeople = (light: WorldLight, most: number, only: 0 | 1 | null = null, cast: Cast | null = null) => new Crowd(light, most, only, cast);
