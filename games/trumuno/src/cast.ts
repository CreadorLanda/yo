// Everyone on the pitch, drawn together. A body is one skin over twenty-one bones; the bones of everybody are on one small picture,
// that the graphics chip reads, so that each kind of body is one call however many there are.
import {
  BufferGeometry,
  Color,
  DataTexture,
  type CanvasTexture,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  FloatType,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  NearestFilter,
  PlaneGeometry,
  Quaternion,
  RepeatWrapping,
  RGBADepthPacking,
  RGBAFormat,
  Vector3,
  Vector4,
  type Material,
} from 'three';
import { mix, type Lab } from '../../sdk/color';
import { paint, type Look } from './look';
import type { Hat, People, Sex, Spot3 } from './people';
import { J, newPose, stand, type Pose } from './rig';
import { clamp, damp, smooth } from './shape';
import { toon } from './toon';
import type { Wear } from './who';
import { canvasTexture } from './world';

/** How high the hips were when the movements were written: what goes up and down is for legs that long. */
const HIPS = 0.77;
export type Mood = 'calm' | 'happy' | 'shout' | 'sad';
export class Actor {
  readonly at = new Vector3();
  yaw = 0;
  /** The body turned as a whole: over to a side in a dive, or head over heels. */
  roll = 0;
  flip = 0;
  readonly pose: Pose = newPose();
  readonly want: Pose = newPose();
  quick = 16;
  mood: Mood = 'calm';
  readonly hand = new Vector3();
  readonly foot = new Vector3();
  readonly head = new Vector3();
  readonly chest = new Vector3();
  readonly hips = new Vector3();
  blink = 0;
  size = 1;
  /** Eyes shut, smile, shout, and sorrow, from 0 to 1. */
  readonly face = new Float32Array(4);
  constructor(
    readonly n: number,
    /** Changes from one play to the next: `Cast.dress`. */
    public wear: Wear,
  ) {
    stand(this.pose, n, n);
    this.want.set(this.pose);
    this.blink = 1 + n * 0.37;
  }
  tick(dt: number) {
    const k = 1 - Math.exp(-this.quick * dt);
    for (let i = 0; i < 25; i++) this.pose[i] += (this.want[i] - this.pose[i]) * k;
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 1.4 + Math.random() * 3;
    const m = this.mood,
      f = this.face;
    f[0] = damp(f[0], this.blink < 0 ? 1 : m === 'sad' ? 0.3 : m === 'shout' ? 0.05 : 0.16, 60, dt);
    f[1] = damp(f[1], m === 'happy' ? 0.75 : m === 'calm' ? 0.12 : 0, 9, dt);
    f[2] = damp(f[2], m === 'shout' ? 1 : 0, 11, dt);
    f[3] = damp(f[3], m === 'sad' ? 1 : 0, 7, dt);
  }
}

const BONES = 21,
  /** Three for each bone, and what somebody wears after them. */
  WIDE = BONES * 3 + 16;
/**
 * Hair gives way to what is worn over it: 1 under all that is above a line, 2 only along it, and 3 under the bow of headphones. The
 * line, in degrees from the middle of the head up, is another one in front than behind.
 */
const GIVES: Partial<Record<Hat, readonly [how: number, front: number, back: number]>> = {
  cap: [1, 27, 2],
  back: [1, 2, 27],
  straw: [1, 27, 20],
  beanie: [1, 24, -8],
  helmet: [1, 24, -20],
  band: [2, 24, -4],
  goggles: [2, 33, 2],
  phones: [3, 0, 0],
};
/** What stands on the hair, and what is beside it. */
const ON_TOP: readonly Hat[] = ['crown', 'party', 'bow', 'cat'];
const E = new Euler(),
  Q = new Quaternion(),
  V = new Vector3(),
  W = new Vector3(),
  ONE = new Vector3(1, 1, 1),
  DOWN = new Vector3(0, -1, 0),
  SAME = new Quaternion();
type Order = 'XYZ' | 'YXZ' | 'XZY';
const turned = (o: Quaternion, x: number, y: number, z: number, order: Order = 'YXZ') => o.setFromEuler(E.set(x, y, z, order));

/** One of the two bodies: how long its limbs are, and how it stood when it was made. */
class Frame {
  readonly at: Vector3[];
  /** Takes each bone from where it was made to where the movements begin: straight down. */
  readonly back: Matrix4[];
  readonly long: Record<'upper' | 'fore' | 'thigh' | 'shin', number>;
  /** From the ground to the hips. */
  readonly tall: number;
  /** From one joint to the next, by the number of the second. */
  readonly step: Vector3[];
  readonly id: Record<string, number>;
  constructor(bones: string[], joints: Record<string, Spot3>) {
    const id = (this.id = Object.fromEntries(bones.map((b, i) => [b, i])));
    this.at = bones.map((b) => new Vector3(...joints[b]));
    const far = (a: string, b: string) => this.at[id[a]].distanceTo(this.at[id[b]]);
    this.long = { upper: far('upperL', 'foreL'), fore: far('foreL', 'handL'), thigh: far('thighL', 'shinL'), shin: far('shinL', 'footL') };
    this.tall = this.long.thigh + this.long.shin + joints.footL[1] + joints.hips[1] - joints.thighL[1];
    const next: Record<string, string> = { upper: 'fore', fore: 'hand', thigh: 'shin', shin: 'foot' };
    this.back = bones.map((b, i) => {
      const s = b.slice(-1),
        limb = b.slice(0, -1),
        from = limb === 'hand' ? 'fore' : limb,
        to = next[from];
      Q.identity();
      if (to && 'LR'.includes(s)) Q.setFromUnitVectors(DOWN, V.subVectors(this.at[id[to + s]], this.at[id[from + s]]).normalize());
      // Half as far as the arm.
      if (limb === 'delt') Q.setFromUnitVectors(DOWN, V.subVectors(this.at[id['fore' + s]], this.at[i]).normalize()).slerp(SAME, 0.5);
      return new Matrix4().compose(this.at[i], Q, ONE).invert();
    });
    const above: Record<string, string> = { belly: 'hips', chest: 'belly', neck: 'chest', head: 'neck', clavL: 'chest', clavR: 'chest', upperL: 'clavL', upperR: 'clavR', thighL: 'hips', thighR: 'hips' };
    this.step = bones.map((b, i) => (above[b] ? new Vector3().subVectors(this.at[i], this.at[id[above[b]]]) : new Vector3()));
  }
}

const HEAD = /* glsl */ `
attribute vec4 bone,weigh,is,hem;
attribute float who;
#ifdef MOODS
attribute vec4 mood0,mood1,mood2,mood3;
#endif
uniform highp sampler2D uMany;
uniform vec4 uSkull;
#ifdef SEEN
uniform sampler2D uFace;
#endif
flat varying int vWho,vIs;
varying vec3 vRest,vRn;
varying vec2 vOn;
varying float vSky;
varying vec3 vHem;
varying vec3 vT0,vT1,vT2;
vec4 many(int x){return texelFetch(uMany,ivec2(x,int(who+.5)),0);}
mat4 boned(){
  vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.);
  for(int i=0;i<4;i++){
    float w=weigh[i];
    if(w<=0.)continue;
    int k=int(bone[i]+.5)*3;
    a+=many(k)*w;b+=many(k+1)*w;c+=many(k+2)*w;
  }
  return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);
}
vec3 faced(vec3 p){
  #ifdef MOODS
  vec4 m=many(${BONES * 3 + 7});
  p+=(mood0.xyz*m.x+mood1.xyz*m.y+mood2.xyz*m.z+mood3.xyz*m.w)*.05;
  #endif
  return p;
}
/** Hair, where something lies on it: as near to the head as it takes. */
vec3 pressed(vec3 p){
  vec4 g=many(${BONES * 3 + 15});
  if(g.x<.5)return p;
  vec3 d=p-uSkull.xyz;float r=length(d);d/=r;
  float to=(g.x<1.5?.84:.93)*uSkull.w*1.02/length(d/vec3(.0705,.112,d.z<0.?.103:.112))+.002,much;
  if(g.x>2.5)much=smoothstep(.062,.040,length(vec2(d.y*r+.030,d.z*r+.004)));
  else{
    float h=asin(clamp(d.y,-1.,1.))-radians(mix(g.z,g.y,.5+.5*d.z/max(length(d.xz),1e-4)));
    much=g.x<1.5?smoothstep(-.30,.02,h):smoothstep(.26,.10,abs(h));
  }
  return uSkull.xyz+d*mix(r,min(r,to),much);
}
/** What goes on a head was made for another one: hair, hats, glasses and earrings, each in its own way. */
vec3 placed(vec3 p){
  int k=int(is.w+.5);
  if(k==0){
    #ifdef SEEN
    // A beard is as thick as it is long.
    float b=many(${BONES * 3 + 8}).w;
    if(int(is.x+.5)==11&&b>.5&&b!=3.)p+=normal*clamp(1.-2.*texture2D(uFace,uv).g,0.,1.)*(b>4.5?mix(.0045,.0135,smoothstep(-.070,-.092,p.y-many(${BONES * 3 + 11}).w)):b>3.5?.0045:b<1.5&&p.y-many(${BONES * 3 + 11}).w<-.07?0.:.0030);
    #endif
    return p;
  }
  if(k==3){vec4 e=many(${BONES * 3 + 13});return vec3(p.x*e.w,p.yz+e.yz);}
  if(k==4){vec3 l=many(${BONES * 3 + 14}).xyz;return p+vec3(p.x<0.?-l.x:l.x,l.yz);}
  if(k==1)p=pressed(p);
  else{
    float up=many(${BONES * 3 + 9}).a,aside=many(${BONES * 3 + 10}).a;
    // The bow of headphones is as wide as the hair that it goes over, and its ends stay on the ears.
    if(many(${BONES * 3 + 15}).x>2.5){float h=p.y-uSkull.y;p.x*=1.+aside*14.*smoothstep(-.02,.05,h);p.y+=up*smoothstep(0.,.09,h);}
    else p+=vec3(aside,up,0.);
  }
  return p*many(${BONES * 3 + 11}).xyz+many(${BONES * 3 + 12}).xyz;
}
/** Of two things only one is worn: the other is nowhere. */
bool worn(){vec4 w=many(${BONES * 3 + 8});int a=int(is.y+.5);return a==0||(a==1&&w.x<.5)||(a==2&&w.x>.5)||(a==3&&w.y<.5)||(a==4&&w.y>.5);}
`;
const MOVE = /* glsl */ `
mat4 mine=boned();
vWho=int(who+.5);vIs=int(is.x+.5);vRest=position;vRn=normal;vOn=uv;vSky=is.z/255.;vHem=hem.xyz;
vT0=mine[0].xyz;vT1=mine[1].xyz;vT2=mine[2].xyz;
objectNormal=mat3(mine)*objectNormal;
`;
const PLACE = `transformed=worn()?(mine*vec4(placed(faced(position)),1.)).xyz:vec3(0.,-60.,0.);`;

const PAINT_HEAD = /* glsl */ `
uniform highp sampler2D uMany;
uniform sampler2D uCloth,uFace,uDigits,uBand;
uniform vec3 uDust,uFill;
flat varying int vWho,vIs;
varying vec3 vRest,vRn;
varying vec2 vOn;
varying float vSky;
varying vec3 vHem;
varying vec3 vT0,vT1,vT2;
float gloss_;
vec3 bump_;
vec4 many(int x){return texelFetch(uMany,ivec2(${BONES * 3}+x,vWho),0);}
float edge_(float d){float w=fwidth(d)+1e-5;return clamp(.5-d/w,0.,1.);}
float hash_(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
/** Curls: from -1 to 1, and nowhere twice the same. */
float grain_(vec3 p){
  vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  vec2 e=vec2(0.,1.);
  return 2.*mix(mix(mix(hash_(i),hash_(i+e.yxx),f.x),mix(hash_(i+e.xyx),hash_(i+e.yyx),f.x),f.y),mix(mix(hash_(i+e.xxy),hash_(i+e.yxy),f.x),mix(hash_(i+e.xyy),hash_(i+1.),f.x),f.y),f.z)-1.;
}
`;
const PAINT = /* glsl */ `
vec4 A=many(0),B=many(1),C=many(2),D=many(3),F=many(4),G=many(5),K=many(6),O=many(8),P1=many(9),P2=many(10);
bool hard_=vIs==4||vIs==10||(vIs>=19&&vIs<=23)||vIs>=25;
vec3 c=A.rgb;gloss_=0.;bump_=vec3(0.);
bool girl=A.a>.5;
float far_=distance(vAt,cameraPosition);
if(vIs==11){
  // The face: shade and lips, a beard for who has one, and hair cut close where it grows.
  vec4 t=texture2D(uFace,vOn);
  c*=t.r*2.;
  float lip=clamp(t.g*2.-1.,0.,1.);
  c=mix(c,c*vec3(1.28,.80,.84)+vec3(.030,.004,.006),lip);
  // Which of it grows: over the lip, round the mouth, or all of it.
  float up_=vRest.y-many(11).w,side_=abs(vRest.x),grows=O.w<.5?0.:O.w<1.5?smoothstep(-.072,-.066,up_)*smoothstep(.036,.030,side_):O.w<2.5?smoothstep(.040,.033,side_):1.;
  float beard=clamp(1.-t.g*2.,0.,1.)*grows*F.a;
  c=mix(c,F.rgb*1.1*(1.+.22*step(3.5,O.w)*grain_(vRest*210.)),clamp(max(t.b*K.a,beard),0.,1.)*.93);
  // Warm over the nose and the cheeks, cooler where the beard would be.
  c*=1.+.07*grain_(vRest*38.)+.05*grain_(vRest*130.);
  c*=mix(vec3(1.),vec3(1.07,.97,.95),smoothstep(.05,.0,abs(vRest.y-1.475))*smoothstep(.05,.10,vRest.z));
  gloss_=.55+.35*lip;
}else if(vIs==0){
  gloss_=.42;
  c*=1.+.08*grain_(vRest*24.)+.05*grain_(vRest*90.);
  // The palm of a hand and the sole of a foot are lighter, on everybody.
  float palm=smoothstep(.25,.75,-vRn.x*sign(vRest.x))*step(.36,abs(vRest.x))*step(.6,vRest.y);
  c=mix(c,min(c*vec3(1.55,1.38,1.28)+vec3(.045,.020,.012),max(c,vec3(.62,.42,.34))),palm*.8);
  // Long sleeves under the shirt of whoever keeps the goal.
  float s=vRest.x>0.?1.:-1.;
  if(O.x>.5&&vRest.y>.95){c=mix(D.rgb,B.rgb,.25)*.8;gloss_=0.;}
}else if(vIs==1||vIs==2){
  vec2 u=vec2(vOn.x*.5+(girl?.5:0.),vOn.y);
  vec3 f=texture2D(uCloth,u).rgb*2.-1.;
  if(dot(f,f)>.3)bump_=f;
  if(vIs==1){
    c=B.rgb;
    // Three widths of a finger from where it ends, and a seam.
    float cuff=(1.-vHem.y)*.06,neck=(1.-vHem.z)*.06,seam=1.-smoothstep(3.,9.,far_);
    c=mix(c,D.rgb,max(edge_(cuff-.017),edge_(neck-.017)));
    c*=1.-.32*seam*max(edge_(abs(cuff-.018)-.0011),edge_(abs(neck-.018)-.0011));
    if(O.z>.5){
      // The cloth round the chest.
      float y=vRest.y-1.150-.02*sin(atan(vRest.x,vRest.z)),h=.060;
      float in_=edge_(abs(y)-h)*edge_(vHem.x-.5)*step(abs(vRest.x),.19);
      vec3 band=texture2D(uBand,vec2(atan(vRest.x,vRest.z)*1.9099,y/(h*2.)+.5)).rgb;
      c*=1.-.45*smoothstep(.016,.0,abs(y+h+.004))*(1.-in_)*edge_(vHem.x-.5)*step(abs(vRest.x),.19);
      c=mix(c,band,in_);
    }
    // The number, on the back.
    if(G.a>.5&&vRn.z<-.2){
      vec2 p=vec2(-vRest.x/.215+.5,(vRest.y-1.128)/.215+.5);
      if(p.x>0.&&p.x<1.&&p.y>0.&&p.y<1.){
        float n=G.a-1.;
        c=mix(c,G.rgb,texture2D(uDigits,vec2((p.x+mod(n,8.))/8.,1.-(1.-p.y+floor(n/8.))/2.)).a);
      }
    }
  }else{
    c=C.rgb;
    float side=edge_(abs(vRest.z-(girl?.018:.004))-.016)*step(.12,abs(vRest.x));
    c=mix(c,D.rgb,side);
  }
  // Threads, for whoever comes near.
  float near_=smoothstep(5.,1.5,far_);
  c*=1.-near_*.10*(.5+.5*sin(vRest.y*2600.))*(.5+.5*sin(vRest.x*2600.));
  c*=.95+.09*grain_(vRest*9.);
}else if(vIs==3){
  float d=vOn.y*1.3;
  c=mix(C.rgb,B.rgb,.0);
  c=mix(c,D.rgb,edge_(abs(d-.30)-.022)+edge_(abs(d-.38)-.012));
  c*=.90+.10*sin(vOn.x*2.*6.2832*34.)*smoothstep(6.,2.,far_);
}else if(vIs==4){
  c=K.rgb;gloss_=.55;
  float sole=edge_(vRest.y-.013);
  float a=abs(fract(vOn.y)-.5);
  // Two strokes on each side, and the laces.
  float st=edge_(abs(fract((vOn.x+a*.35)*9.)-.5)-.16)*step(.42,vOn.x+a*.35)*step(vOn.x+a*.35,.66)*step(.10,a)*step(a,.30);
  c=mix(c,D.rgb,st);
  float lace=edge_(a-.075)*step(.36,vOn.x)*step(vOn.x,.66);
  c=mix(c,mix(K.rgb*.55,vec3(.85),step(.5,fract(vOn.x*26.))),lace);
  c=mix(c,vec3(.10,.09,.09),sole);
  gloss_*=1.-sole;
}else if(vIs==5){
  c=mix(D.rgb,vec3(.92),smoothstep(-.1,.5,vRn.z)*.75);
  c*=.86+.14*step(.5,fract(vRest.y*70.+vRest.x*40.));
}else if(vIs==6){
  c=F.rgb;
  vec3 r=vRest*190.+40.;
  float g=grain_(r),near_=smoothstep(12.,3.,far_);
  c*=mix(1.,.92+.42*g,near_);
  bump_=vec3(0.);
  gloss_=.10;
}else if(vIs==7){
  vec2 p=vOn*2.-1.;float d=length(p);
  c=mix(vec3(.80,.77,.74),vec3(.62,.42,.38),smoothstep(.55,1.,d)*.7);
  float w=fwidth(d)+.01;
  c=mix(c,vec3(.075,.032,.014),smoothstep(.45+w,.45-w,d));
  c=mix(c,vec3(.006),smoothstep(.20+w,.20-w,d)+.7*smoothstep(w,0.,abs(d-.44)));
  c=mix(c,vec3(1.),smoothstep(.10+w,.10-w,length(p-vec2(.16,.20))));
  // The lid lies over it.
  c*=.42+.58*smoothstep(.62,.10,p.y);
  gloss_=.5;
}else if(vIs==8){c=vec3(.86,.82,.76)*(.6+.4*smoothstep(-.1,.0,vRn.z));}
else if(vIs==9){c=D.rgb;c*=.94+.10*grain_(vRest*60.);}
else if(vIs==12){
  // Straight hair: each strand runs down, and shines across.
  vec3 q=vRest-vec3(0.,1.49,-.01);float a=atan(q.x,q.z),near_=smoothstep(12.,2.5,far_);
  float s=grain_(vec3(a*34.,vRest.y*5.,3.))+.6*grain_(vec3(a*90.,vRest.y*9.,7.));
  c=F.rgb*(1.+.34*s*near_);gloss_=.38;
  // Cut shorter and shorter towards the ears and the nape: more and more of the skin is seen through it.
  float cut_=many(14).w*smoothstep(1.575,1.450,vRest.y);
  c=mix(c,A.rgb*.8,cut_*(.55+.14*grain_(vRest*420.)*near_));gloss_*=1.-cut_;
}else if(vIs==13||vIs==14||vIs==24){
  c=vIs==13?P1.rgb:vIs==14?P2.rgb:vec3(.72,.36,.36);
  c*=(1.-smoothstep(4.,1.2,far_)*.09*(.5+.5*sin(vRest.y*2300.))*(.5+.5*sin(vRest.x*2300.)))*(.97+.07*grain_(vRest*40.));
}else if(vIs==15){
  float r=length(vRest.xz-vec2(0.,-.01));
  c=vec3(.66,.46,.20)*(.86+.16*sin(r*1500.)*smoothstep(7.,1.5,far_)+.10*sin(atan(vRest.x,vRest.z+.01)*64.)+.08*grain_(vRest*70.));
}else if(vIs==16||vIs==17){
  float a=atan(vRest.x,vRest.z+.01),n=smoothstep(9.,2.,far_);
  c=(vIs==16?P1.rgb:P2.rgb)*(1.-n*(.20*(.5+.5*sin(a*68.))+.12*(.5+.5*sin(vRest.y*1500.+3.*sin(a*68.)))));
}else if(vIs==18){c=P2.rgb*(.88+.30*grain_(vRest*260.));}
else if(vIs==19||vIs==25){c=P1.rgb;gloss_=.55;}
else if(vIs==20){c=P2.rgb;gloss_=.55;}
else if(vIs==21||vIs==26){c=vec3(.018,.017,.020);gloss_=vIs==26?1.:.25;}
else if(vIs==22){c=vec3(.78,.44,.06);gloss_=.9;}
else if(vIs==23){c=vec3(.06,.20,.27);gloss_=1.;}
else{c=vec3(.80,.46,.05);gloss_=.6;}
// They play on red earth, and it stays on them: most on the feet, and in stains on the shorts.
if(vIs==0||vIs==2||vIs==3||vIs==4){
  float low_=smoothstep(.42,.02,vRest.y),mud=.5+.5*grain_(vRest*vec3(17.,11.,17.)+float(vWho)*3.1);
  float take=low_*(.18+.55*smoothstep(.35,.85,mud))+(vIs==2?.30*smoothstep(.72,.95,.5+.5*grain_(vRest*7.+float(vWho)*5.3)):0.);
  c=mix(c,uDust*(.75+.4*mud),take);gloss_*=1.-take;
}
// The ends of the hair are loose.
if((vIs==6||vIs==18)&&far_<9.){float t=dot(normalize(vNormal),normalize(vViewPosition));if(abs(t)<.34&&grain_(vRest*330.)>abs(t)*4.6-.55)discard;}
c*=mix(.36,1.,vSky);
diffuseColor.rgb=c;
`;
/** The folds are known for a body that stands as it was made: they turn with its bones. */
const FOLD = /* glsl */ `
vec3 flat_=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
flat_*=sign(dot(flat_,vViewPosition));
if(dot(bump_,bump_)>.1)normal=normalize((viewMatrix*vec4(mat3(vT0,vT1,vT2)*bump_,0.)).xyz)*(gl_FrontFacing?1.:-1.);
// Where the cloth is pulled, its folds are not where they were.
if(vIs==1||vIs==2)normal=normalize(mix(flat_,normal,smoothstep(-.10,.30,dot(normal,flat_))));
if(vIs==6){vec3 r=vRest*190.+40.;normal=normalize(normal+.30*smoothstep(12.,3.,distance(vAt,cameraPosition))*vec3(grain_(r+7.),grain_(r+31.),grain_(r+53.)));}
if(vIs==0||vIs==11){float k=smoothstep(4.5,1.5,distance(vAt,cameraPosition));if(k>0.){vec3 r=vRest*620.;normal=normalize(normal+.075*k*vec3(grain_(r),grain_(r+17.),grain_(r+41.)));}}
`;
const SHINE = /* glsl */ `
// The bright edge is where the body turns away, and not wherever a fold does.
if(vIs==1||vIs==2)outgoingLight-=uRim*back*RIM*max(0.,edge-pow(1.-clamp(dot(flat_,eye),0.,1.),2.4));
if(vIs==6||vIs==12||vIs==18)outgoingLight-=uRim*edge*back*.34;
if(vIs==11||vIs==0)outgoingLight-=uRim*edge*back*.20;
vec3 fillV=normalize((viewMatrix*vec4(6.,9.,20.,0.)).xyz);
if(vIs==0||vIs==11){
  // Light goes into skin and comes out red a little further on.
  float w=dot(normal,fillV);
  outgoingLight+=diffuseColor.rgb*uFill*vec3(.30,.07,.03)*smoothstep(-.45,.05,w)*smoothstep(.65,.05,w)*vSky;
  vec3 h=normalize(fillV+eye);float n_=clamp(dot(normal,h),0.,1.);
  outgoingLight+=uFill*gloss_*vSky*(pow(n_,14.)*.055+pow(n_,48.)*.055);
}else if(hard_){vec3 h=normalize(fillV+eye);outgoingLight+=uFill*gloss_*pow(clamp(dot(normal,h),0.,1.),40.)*.25;}
// A shirt with the sun behind it lets some of it through.
if(vIs==1||vIs==2)outgoingLight+=diffuseColor.rgb*uRim*.34*pow(clamp(-dot(flat_,sunV),0.,1.),1.5)*vSky;
if(gloss_>0.){
  vec3 h=normalize(sunV+eye);
  float open_=clamp(dot(normal,sunV)*3.,0.,1.)*vSky;
  outgoingLight+=uRim*gloss_*(pow(clamp(dot(normal,h),0.,1.),hard_||vIs==7?60.:18.)*open_*.55+pow(1.-clamp(dot(normal,eye),0.,1.),4.)*.10*vSky);
}`;

/** The pattern of the cloth that people wear at every feast in the south: what goes round and round, in four colours. */
const band = () =>
  canvasTexture(256, 128, (g) => {
    const [black, red, gold, bone] = ['#17110f', '#b3261e', '#f2b01e', '#f4ead8'];
    const box = (c: string, x: number, y: number, w: number, h: number) => ((g.fillStyle = c), g.fillRect(x, y, w, h));
    const poly = (c: string, ...p: number[]) => {
      g.fillStyle = c;
      g.beginPath();
      for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.fill();
    };
    box(black, 0, 0, 256, 128);
    for (const y of [0, 120]) box(gold, 0, y, 256, 8);
    for (const y of [10, 114]) box(bone, 0, y, 256, 4);
    for (const x of [0, 128]) {
      // Squares that turn into one another, and teeth between them.
      for (const [i, c] of [red, black, bone, black, gold].entries()) {
        const r = 46 - i * 10;
        poly(c, x + 64, 64 - r, x + 64 + r, 64, x + 64, 64 + r, x + 64 - r, 64);
      }
      for (const s of [-1, 1]) {
        poly(gold, x + 64 - 64, 64, x + 64 - 64 + 22 * 0, 64 + s * 46, x + 64 - 40, 64 + s * 46);
        poly(red, x + 128, 64, x + 128, 64 + s * 46, x + 128 - 24, 64 + s * 46);
      }
      for (let k = 0; k < 4; k++) box(bone, x + 4 + k * 0, 34 + k * 17, 6, 6);
    }
  });

/** A number for the back of a shirt, in its place on the picture of them: eight in a line. */
const digit = (g: CanvasRenderingContext2D, n: number, cell: number) => {
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '900 104px system-ui, sans-serif';
  g.save();
  g.translate((cell % 8) * 128 + 64, Math.floor(cell / 8) * 128 + 68);
  g.scale(n > 9 ? 0.78 : 1, 1);
  g.fillText(String(n), 0, 0);
  g.restore();
};

export class Cast {
  readonly group = new Group();
  readonly all: Actor[] = [];
  /** How near somebody is who is drawn with every point, in metres. */
  near = 8.5;
  private frames: Record<Sex, Frame>;
  private sex: Sex[] = [];
  /** What is drawn of each one: from near, and from far. */
  private drawn: [near: number[], far: number[]][] = [];
  private data: Float32Array;
  private many: DataTexture;
  /** A mesh for each shape, and who is drawn with it now. */
  private kinds: { mesh: Mesh; who: InstancedBufferAttribute; n: number }[] = [];
  /** The shapes of each thing, by its name: near and far. */
  private shapes = new Map<string, number[]>();
  private digits: CanvasTexture;
  /** What nothing in the scene leads to: textures of the shaders, and the materials of the shadows. */
  private besides: { dispose(): void }[];
  /** A number that is on nobody else has a place of its own on that picture. */
  private odd = -1;
  private blob: InstancedMesh;
  private hidden = new Matrix4().makeScale(0, 0, 0);

  constructor(
    look: Look,
    private people: People,
    wears: Wear[],
  ) {
    const N = wears.length;
    this.frames = { m: new Frame(people.bones, people.sexes.m.joints), f: new Frame(people.bones, people.sexes.f.joints) };
    this.data = new Float32Array(WIDE * N * 4);
    this.many = new DataTexture(this.data, WIDE, N, RGBAFormat, FloatType);
    this.many.minFilter = this.many.magFilter = NearestFilter;
    const digits = (this.digits = canvasTexture(1024, 256, (g) => {
      for (let i = 0; i < 12; i++) digit(g, i, i);
    }));
    const cloth = band();
    cloth.wrapS = RepeatWrapping;
    const uniforms = {
      uMany: { value: this.many },
      uCloth: { value: people.cloth },
      uFace: { value: people.face },
      uSkull: { value: new Vector4(...people.skull.at, people.skull.k) },
      uDigits: { value: digits },
      uBand: { value: cloth },
      uDust: { value: paint(mix(look.earth[1], look.earth[2], 0.35)) },
      uFill: { value: paint(look.fill).multiplyScalar(look.fillPower) },
    };
    const rim = look.dark ? 0.42 : 0.55;
    const skin = (moods: boolean): [Material, Material] => {
      const plain = (moods ? '#define MOODS\n' : '') + HEAD,
        vertexHead = `#define SEEN\n${plain}`,
        lit = toon(
          { color: 0xffffff, side: DoubleSide },
          { rim, uniforms, vertexHead, before: MOVE, vertex: PLACE, head: PAINT_HEAD, color: PAINT, bend: FOLD, light: SHINE.replace('RIM', rim.toFixed(3)) },
        ),
        dark = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
      dark.onBeforeCompile = (s) => {
        s.uniforms.uMany = uniforms.uMany;
        s.uniforms.uSkull = uniforms.uSkull;
        s.vertexShader = `${plain}\n${s.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>\nmat4 mine=boned();${PLACE}`);
      };
      dark.customProgramCacheKey = () => `cast-${moods}`;
      return [lit, dark];
    };
    const still = skin(false),
      alive = skin(true);
    this.besides = [this.many, digits, cloth, still[1], alive[1]];
    const kind = (shape: BufferGeometry) => {
      const g = new InstancedBufferGeometry(),
        [lit, dark] = shape.getAttribute('mood0') ? alive : still,
        who = new InstancedBufferAttribute(new Float32Array(N), 1);
      who.setUsage(DynamicDrawUsage);
      for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
      g.setIndex(shape.index);
      g.setAttribute('who', who);
      const mesh = new Mesh(g, lit);
      mesh.customDepthMaterial = dark;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = mesh.visible = false;
      this.group.add(mesh);
      return this.kinds.push({ mesh, who, n: 0 }) - 1;
    };
    const all = (name: string, shapes: BufferGeometry[]) => this.shapes.set(name, shapes.map(kind));
    for (const x of ['m', 'f'] as const) all(x, people.sexes[x].shapes);
    for (const h of people.heads) all(`face ${h.name}`, h.shapes);
    for (const h of people.hairs) all(`hair ${h.name}`, h.shapes);
    for (const h of people.wears) all(`hat ${h.name}`, h.shapes);
    for (const h of people.glasses) all(`glasses ${h.name}`, h.shapes);
    for (const h of people.earrings) all(`earrings ${h.name}`, h.shapes);

    this.blob = new InstancedMesh(
      new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        color: paint(mix(look.ink, look.earth[1], 0.25)),
        map: canvasTexture(64, 64, (g) => {
          const l = g.createRadialGradient(32, 32, 2, 32, 32, 31);
          l.addColorStop(0, 'rgba(255,255,255,.62)');
          l.addColorStop(0.5, 'rgba(255,255,255,.26)');
          l.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = l;
          g.fillRect(0, 0, 64, 64);
        }),
        polygonOffset: true,
        polygonOffsetFactor: -3,
      }),
      N * 2 + 1,
    );
    this.blob.frustumCulled = false;
    this.blob.renderOrder = 2;
    this.group.add(this.blob);

    wears.forEach((w, i) => {
      this.all.push(new Actor(i, w));
      this.dress(i, w);
    });
  }

  /** From the ground to the hips of somebody who stands. */
  tall(i: number) {
    return this.frames[this.sex[i]].tall;
  }

  /** Somebody else in the place of an actor, or the same one with something else on. */
  dress(i: number, w: Wear) {
    const { people, data } = this,
      at = (i * WIDE + BONES * 3) * 4,
      put = (k: number, c: Lab | Color, a = 0) => {
        const v = c instanceof Color ? c : paint(c);
        data.set([v.r, v.g, v.b, a], at + k * 4);
      },
      head = people.heads.find((h) => h.name === w.face)!,
      hair = people.hairs.find((h) => h.name === w.hair)!,
      { skull } = people;
    this.all[i].wear = w;
    this.sex[i] = head.sex;
    const got = (['near', 'far'] as const).map((_, far) =>
      [head.sex, `face ${w.face}`, `hair ${w.hair}`, w.hat && `hat ${w.hat}`, w.glasses && `glasses ${w.glasses}`, w.earrings && `earrings ${w.earrings}`].flatMap((name) => {
        const one = name ? this.shapes.get(name)?.[far] : undefined;
        return one === undefined ? [] : [one];
      }),
    );
    this.drawn[i] = [got[0], got[1]];
    let cell = w.number ?? -1;
    if (cell > 11) {
      if (this.odd !== cell) {
        this.odd = cell;
        const g = (this.digits.image as HTMLCanvasElement).getContext('2d')!;
        g.clearRect(4 * 128, 128, 128, 128);
        digit(g, cell, 12);
        this.digits.needsUpdate = true;
      }
      cell = 12;
    }
    // Dark skin has all the light that there is, and a pale one would have too much of it.
    const skin = paint(w.skin).multiplyScalar(1.22 - 0.26 * smooth(0.55, 0.85, w.skin[0]));
    put(0, skin, head.sex === 'f' ? 1 : 0);
    put(1, w.shirt);
    put(2, w.shorts);
    put(3, w.trim);
    put(4, w.hairColor, [0, 1, 1, 0.42, 0.9, 1][w.beard] ?? 0);
    put(5, w.digits, cell + 1);
    // Whoever has no hair is shaved, and it shows a little.
    put(6, w.shoe ?? skin, w.hair === 'bald' ? 0.4 : 1);
    data.set([w.keeper ? 1 : 0, w.shoe ? 1 : 0, w.keeper ? 1 : 0, w.beard], at + 8 * 4);
    put(9, w.main, w.hat && (ON_TOP.includes(w.hat) || w.hat === 'phones') ? (hair.up ?? 0) * 0.9 : w.hat === 'flower' ? 0.006 : 0);
    put(10, w.other, w.hat === 'flower' ? Math.max(0.008, (hair.side ?? 0) * 0.94) : w.hat === 'phones' ? (hair.side ?? 0) : 0);
    data.set([...head.size, head.eye[1]], at + 11 * 4);
    data.set([...head.move, 0], at + 12 * 4);
    data.set([0, head.eye[1] - skull.eye[1], head.eye[2] - skull.eye[2], head.eye[0] / skull.eye[0]], at + 13 * 4);
    // Of hair that is cut short at the sides and behind, that it is.
    data.set([...head.lobe, w.hair === 'short' ? 1 : 0], at + 14 * 4);
    data.set([...((w.hat && GIVES[w.hat]) ?? [0, 0, 0]), 0], at + 15 * 4);
  }

  private m = Array.from({ length: BONES }, () => new Matrix4());
  private q = Array.from({ length: 6 }, () => new Quaternion());
  /** Puts a bone at the end of a step from another one, turned. */
  private hang(to: number, from: number, step: Vector3, q: Quaternion) {
    return this.m[to].multiplyMatrices(this.m[from], this.t.compose(step, q, ONE));
  }
  private t = new Matrix4();
  private u = new Matrix4();
  private v = new Vector3();

  /** Writes every bone of every body. `eye`: whoever looks, so that only those who are near are drawn with every point. */
  update(ballAt?: Vector3, ballR = 0, eye?: Vector3) {
    const { m, t, u, v } = this,
      [q, r] = this.q;
    for (const k of this.kinds) k.n = 0;
    for (const k of this.all) {
      const p = k.pose,
        i = k.n,
        s = k.size,
        f = this.frames[this.sex[i]],
        b = f.id,
        give = f.tall / HIPS,
        here = k.at.y > -30;
      u.compose(V.set(k.at.x, k.at.y + f.tall * s, k.at.z), turned(q, 0, k.yaw, 0), W.set(s, s, s));
      if (k.roll || k.flip) u.multiply(t.makeRotationFromQuaternion(turned(q, k.flip, 0, k.roll)));
      m[b.hips].multiplyMatrices(u, t.compose(V.set(0, p[J.hy] * give, 0), turned(q, p[J.hp], p[J.ht], p[J.hr]), ONE));
      k.hips.setFromMatrixPosition(m[b.hips]);
      // The back bends in two places, and the neck too.
      this.hang(b.belly, b.hips, f.step[b.belly], turned(q, p[J.sp] * 0.42, p[J.sy] * 0.42, p[J.sr] * 0.42));
      this.hang(b.chest, b.belly, f.step[b.chest], turned(q, p[J.sp] * 0.58, p[J.sy] * 0.58, p[J.sr] * 0.58));
      k.chest.set(0, 0.06, 0).applyMatrix4(m[b.chest]);
      this.hang(b.neck, b.chest, f.step[b.neck], turned(q, p[J.np] * 0.4, p[J.ny] * 0.42, 0));
      this.hang(b.head, b.neck, f.step[b.head], turned(q, p[J.np] * 0.6, p[J.ny] * 0.58, 0));
      // Whoever is small has a larger head for their size.
      const big = 1 + clamp(1 - s, 0, 0.35) * 0.42;
      if (big > 1) m[b.head].scale(V.set(big, big, big));
      k.head.set(0, 0.1, 0.02).applyMatrix4(m[b.head]);
      let low = 9;
      for (const side of [0, 1]) {
        const x = side ? -1 : 1,
          S = side ? 'R' : 'L',
          A = side ? J.rap : J.lap,
          L = side ? J.rlp : J.llp;
        // The arm, whose shoulder goes up with it.
        turned(q, -p[A], 0, x * (p[A + 1] + 0.07), 'XZY');
        const high = Math.acos(clamp(V.copy(DOWN).applyQuaternion(q).y * -1, -1, 1)),
          lift = 0.5 * smooth(1.0, 2.9, high);
        this.hang(b['clav' + S], b.chest, f.step[b['clav' + S]], turned(r, 0, 0, x * lift));
        if (p[A + 3]) q.multiply(turned(r, 0, -x * p[A + 3], 0));
        // It is turned as the chest is, and hangs from where the shoulder went.
        v.copy(f.step[b['upper' + S]]).applyQuaternion(turned(r, 0, 0, x * lift)).add(f.step[b['clav' + S]]);
        this.hang(b['delt' + S], b.chest, v, r.copy(q).slerp(SAME, 0.5));
        this.hang(b['upper' + S], b.chest, v, q);
        this.hang(b['fore' + S], b['upper' + S], v.set(0, -f.long.upper, 0), turned(q, -p[A + 2], 0, 0));
        this.hang(b['hand' + S], b['fore' + S], v.set(0, -f.long.fore, 0), turned(q, -0.12, 0, x * -0.08));
        if (side) k.hand.set(0, -0.07, 0).applyMatrix4(m[b.handR]);
        // The leg.
        this.hang(b['thigh' + S], b.hips, f.step[b['thigh' + S]], turned(q, -p[L], 0, x * p[L + 1], 'XZY'));
        this.hang(b['shin' + S], b['thigh' + S], v.set(0, -f.long.thigh, 0), turned(q, p[L + 2], 0, 0));
        this.hang(b['foot' + S], b['shin' + S], v.set(0, -f.long.shin, 0), turned(q, -p[L + 3], 0, 0));
        // How low the heel and the toes are.
        const sole = -f.at[b['foot' + S]].y;
        for (const z of [-0.04, 0.13]) low = Math.min(low, V.set(0, sole, z).applyMatrix4(m[b['foot' + S]]).y);
        V.set(x * 0.01, -0.06, 0.05).applyMatrix4(m[b['foot' + S]]);
        if (side) k.foot.copy(V);
        const up = Math.max(0, V.y),
          z = 0.46 * s * (1 + up * 0.8),
          l = z * Math.max(0.1, 1 - up * 0.7);
        this.blob.setMatrixAt(i * 2 + side, k.at.y > 0.9 || k.at.y < -2 ? this.hidden : t.makeScale(l, 1, l).setPosition(V.x, 0.012 + 0.001 * side, V.z));
      }
      if (!here) continue;
      // The movements were written for other legs: nobody's feet go into the ground.
      if (low < 0 && low > -0.25) {
        for (const x of m) x.elements[13] -= low;
        for (const x of [k.hips, k.chest, k.head, k.hand, k.foot]) x.y -= low;
      }
      const d = this.data;
      let at = i * WIDE * 4;
      for (let j = 0; j < BONES; j++) {
        const e = t.multiplyMatrices(m[j], f.back[j]).elements;
        for (let row = 0; row < 3; row++) for (let col = 0; col < 4; col++) d[at++] = e[col * 4 + row];
      }
      d.set(k.face, at + 7 * 4);
      const away = eye ? eye.distanceTo(k.head) / s : 0,
        far = away > this.near ? 1 : 0;
      for (const n of this.drawn[i][far]) {
        const o = this.kinds[n];
        o.who.array[o.n++] = i;
      }
    }
    for (const k of this.kinds) {
      k.mesh.visible = k.n > 0;
      (k.mesh.geometry as InstancedBufferGeometry).instanceCount = k.n;
      k.who.needsUpdate = true;
    }
    this.many.needsUpdate = true;
    const n = this.all.length * 2;
    if (ballAt) {
      const y = Math.max(0, ballAt.y - ballR),
        z = ballR * 3.4 * (1 + y * 0.5) * Math.max(0, 1 - y * 0.35);
      this.blob.setMatrixAt(n, t.makeScale(z, 1, z).setPosition(ballAt.x, 0.015, ballAt.z));
    } else this.blob.setMatrixAt(n, this.hidden);
    this.blob.instanceMatrix.needsUpdate = true;
  }
  tick(dt: number) {
    for (const a of this.all) a.tick(dt);
  }
  gone() {
    for (const it of this.besides) it.dispose();
  }
}
