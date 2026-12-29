import {
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  DataUtils,
  DoubleSide,
  DynamicDrawUsage,
  FloatType,
  FrontSide,
  Frustum,
  Group,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  NearestFilter,
  RedFormat,
  RGBAFormat,
  ShaderMaterial,
  Sphere,
  Vector2,
  Vector3,
  Vector4,
  type PerspectiveCamera,
} from 'three';
import { GROUNDS, type Ground as Kind, type Land } from '../format.ts';
import { drift, heightOf, resurface, surface, type Surface3 } from '../land.ts';
import type { Detail, Ground } from '../seen.ts';
import { lch, linear, mix, tone, type Lab } from './color.ts';
import { EDGES, END, LIGHT, LIT, OUT, SKY, WIND } from './glsl.ts';
import type { WorldLight } from './light.ts';
import { luck } from './noise.ts';
import { CUT_OUT, type Uniforms } from './surface.ts';

/** Two colours that go into each other, and a third one here and there; how thick the grass grows, how high, and what else lies there. */
type Soil = { colors: [Lab, Lab, Lab]; grass: number; tall: number; flowers: number; stones: number; shells: number };
const c = lch;
export const SOILS: Record<Kind, Soil> = {
  grass: { colors: [c(0.635, 0.122, 130), c(0.7, 0.122, 122), c(0.57, 0.108, 140)], grass: 1, tall: 1, flowers: 0.12, stones: 0.05, shells: 0 },
  dry: { colors: [c(0.77, 0.098, 88), c(0.7, 0.088, 80), c(0.68, 0.095, 108)], grass: 0.85, tall: 1.35, flowers: 0.02, stones: 0.14, shells: 0 },
  sand: { colors: [c(0.885, 0.058, 84), c(0.85, 0.064, 78), c(0.91, 0.042, 88)], grass: 0, tall: 0, flowers: 0, stones: 0.05, shells: 0.35 },
  red: { colors: [c(0.62, 0.122, 44), c(0.57, 0.12, 39), c(0.69, 0.11, 54)], grass: 0.05, tall: 0.6, flowers: 0, stones: 0.4, shells: 0 },
  earth: { colors: [c(0.56, 0.07, 56), c(0.51, 0.066, 50), c(0.63, 0.07, 64)], grass: 0.1, tall: 0.6, flowers: 0, stones: 0.4, shells: 0 },
  stone: { colors: [c(0.7, 0.024, 78), c(0.64, 0.024, 70), c(0.75, 0.026, 88)], grass: 0.03, tall: 0.5, flowers: 0, stones: 0.12, shells: 0 },
  path: { colors: [c(0.78, 0.068, 72), c(0.73, 0.072, 66), c(0.83, 0.058, 78)], grass: 0.03, tall: 0.45, flowers: 0, stones: 0.5, shells: 0 },
  snow: { colors: [c(0.965, 0.012, 245), c(0.935, 0.022, 250), c(0.98, 0.006, 240)], grass: 0, tall: 0, flowers: 0, stones: 0.02, shells: 0 },
  mud: { colors: [c(0.42, 0.05, 52), c(0.37, 0.046, 46), c(0.47, 0.05, 62)], grass: 0.04, tall: 0.7, flowers: 0, stones: 0.12, shells: 0 },
  moss: { colors: [c(0.56, 0.11, 136), c(0.62, 0.118, 126), c(0.49, 0.09, 145)], grass: 0.45, tall: 0.5, flowers: 0.1, stones: 0.1, shells: 0 },
  flowers: { colors: [c(0.645, 0.122, 128), c(0.71, 0.12, 120), c(0.58, 0.108, 138)], grass: 0.75, tall: 0.95, flowers: 1, stones: 0.03, shells: 0 },
  tiles: { colors: [c(0.885, 0.028, 84), c(0.85, 0.03, 78), c(0.52, 0.018, 60)], grass: 0, tall: 0, flowers: 0, stones: 0, shells: 0 },
};

/** Points along the side of one patch of ground, and how many cells away the first ones lose half of theirs. */
const PATCH = 8;
const REACH = 48;

/** For each detail: how far grass goes, how many tufts there are in a tile, and how far away the ground is drawn whole. */
const HOWS = [
  { far: 0, tufts: 0, reach: 30 },
  { far: 10, tufts: 20, reach: 36 },
  { far: 17, tufts: 34, reach: 44 },
  { far: 22, tufts: 34, reach: REACH },
] as const;
const TILE = 3;
const PLOT = 4;

/** What every part of the ground asks: how high it is, what it is made of, and in which colours. */
const GROUND = /* glsl */ `
uniform highp sampler2D uHigh;
uniform sampler2D uKind,uShape;
/** One side of all of it, its cells, one side of the land in the file, and its cells. */
uniform vec4 uLand;
uniform vec2 uWater;
uniform vec3 uSoil[36];
uniform vec4 uGrows[12];
float high(ivec2 at){return texelFetch(uHigh,clamp(at,ivec2(0),ivec2(int(uLand.y))),0).r;}
/** On the same two triangles as what is drawn and walked on. */
float highAt(vec2 p){
  vec2 q=(p/uLand.x+.5)*uLand.y;vec2 i=floor(q),f=q-i;ivec2 at=ivec2(i);
  float ne=high(at+ivec2(1,0)),sw=high(at+ivec2(0,1));
  if(f.x+f.y<=1.){float nw=high(at);return nw+(ne-nw)*f.x+(sw-nw)*f.y;}
  float se=high(at+ivec2(1,1));return se+(sw-se)*(1.-f.x)+(ne-se)*(1.-f.y);
}
float kindAt(vec2 cell){return floor(texelFetch(uKind,ivec2(clamp(cell,vec2(0.),vec2(uLand.w))),0).r*255.+.5);}`;

/** The colour of each kind of ground at a place. */
const SOIL = /* glsl */ `
vec3 soil(float k,vec2 p,vec4 n1,vec4 n2,vec4 n3,float near,inout float bump,inout float wet){
  int i=int(k+.5)*3;
  vec3 a=uSoil[i],b=uSoil[i+1],d=uSoil[i+2];
  float m=n2.r*.62+n3.r*.38;
  vec3 c=mix(a,b,smoothstep(.36,.64,m));
  c=mix(c,d,smoothstep(.55,.8,n2.a*.55+n1.a*.45)*.7);
  if(k<1.5||(k>8.5&&k<10.5)){
    c*=1.+(n3.g-.5)*.4*near+(n3.r-.5)*.13;
  }else if(k<2.5){
    float r=sin(dot(p,vec2(5.2,2.3))+n3.r*7.+n2.a*9.);
    c*=1.+r*.035*near;bump+=r*.35*near;
  }else if(k<4.5||(k>5.5&&k<6.5)){
    vec4 s=texture(uNoise,p*.37);
    float grit=smoothstep(.62,.8,s.b)*step(.58,s.g+s.r*.25);
    c*=1.+(n3.g-.5)*.22*near;
    c=mix(c,d*1.1,grit*.34*near);bump+=(n3.g-.5)*1.4*near;
  }else if(k<5.5){
    vec4 s=texture(uNoise,p*.045+n2.rg*.03);
    float crack=smoothstep(.0,.1,s.b);
    c*=mix(.66,1.,crack)*(1.+(s.a-.5)*.3);bump+=(1.-crack)*-1.2;
  }else if(k<7.5){
    c*=1.+(n3.r-.5)*.06;bump+=(n3.r-.5)*.8*near;
  }else if(k<8.5){
    c*=1.+(n3.r-.5)*.3;wet=max(wet,.6*smoothstep(.4,.6,m));
  }else{
    // Small stones laid by hand, white ones and dark ones, in the waves of the pavements by the sea.
    vec4 s=texture(uNoise,p*.42);
    float joint=smoothstep(.02,.16,s.b);
    float wave=sin(p.x*1.75+sin(p.y*1.75)*1.25+(s.r-.5)*.16);
    float w=fwidth(wave)*.7+.03;
    // No two stones have the same white.
    c=mix(c,d*(1.+(s.a-.5)*.6),smoothstep(.5-w,.5+w,wave)*.9);
    c*=mix(.7,1.,mix(1.,joint,near))*(1.+(s.r-.5)*.24+(n3.g-.5)*.1);bump+=(joint-1.)*.8*near;
  }
  return c;
}`;

const LAND_POINTS = /* glsl */ `
attribute vec4 patch0;
${GROUND}
uniform vec3 uEye;
varying vec3 vAt;
void main(){
  float s=patch0.z;
  vec2 cell=patch0.xy+position.xy*s;
  float unit=uLand.x/uLand.y;
  vec2 p=(cell/uLand.y-.5)*uLand.x;
  float r=patch0.w*s*unit;
  float k=smoothstep(.8*r,.98*r,distance(p,uEye.xz));
  ivec2 at=ivec2(cell),o=ivec2(mod(position.xy,2.))*int(s);
  float h=high(at);
  if(k>0.&&o.x+o.y>0){
    // Between two points of the next level it lies on the line between them, so that nothing jumps and no crack opens.
    ivec2 q=o.x>0&&o.y>0?ivec2(o.x,-o.y):o;
    h=mix(h,.5*(high(at+q)+high(at-q)),k);
  }
  vAt=vec3(p.x,h,p.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(vAt,1.);
}`;

const LAND_LOOK = /* glsl */ `
varying vec3 vAt;
${SKY}${OUT}${LIGHT}${LIT}${EDGES}${GROUND}${SOIL}
uniform float uFloats,uBeach;
void main(){
  vec2 p=vAt.xz;
  if(uFloats>.5&&max(abs(p.x),abs(p.y))>uLand.z*.5)discard;
  vec3 v=cameraPosition-vAt;
  float far=length(v);v/=far;
  float near=smoothstep(34.,7.,far);
  vec4 n1=texture(uNoise,p*.0113),n2=texture(uNoise,p*.061),n3=texture(uNoise,p*.37);
  vec4 shape=texture(uShape,p/uLand.x+.5);
  vec2 g=(shape.rg-.502)*4.;
  vec3 n=normalize(vec3(-g.x,1.,-g.y));

  // What is under this point: the four corners of its cell, with an edge between two kinds that no ruler drew.
  float unit=uLand.z/uLand.w;
  vec2 warp=(n2.ra-.5)*.8/max(unit,.6)+(n3.ra-.5)*.46/max(unit,.6);
  vec2 q=(p/uLand.z+.5)*uLand.w+warp;
  vec2 i=floor(q),f=q-i;
  f=f*f*(3.-2.*f);
  vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
  vec4 k=vec4(kindAt(i),kindAt(i+vec2(1.,0.)),kindAt(i+vec2(0.,1.)),kindAt(i+1.));
  float bump=0.,wet=0.;
  vec3 alb;
  if(k.x==k.y&&k.y==k.z&&k.z==k.w)alb=soil(k.x,p,n1,n2,n3,near,bump,wet);
  else{
    // The same kind twice counts once.
    if(k.y==k.x){w.x+=w.y;w.y=0.;}
    if(k.z==k.x){w.x+=w.z;w.z=0.;}else if(k.z==k.y){w.y+=w.z;w.z=0.;}
    if(k.w==k.x){w.x+=w.w;w.w=0.;}else if(k.w==k.y){w.y+=w.w;w.w=0.;}else if(k.w==k.z){w.z+=w.w;w.w=0.;}
    w+=(vec4(n3.g,n3.r,1.-n3.g,1.-n3.r)-.5)*.22*step(.001,w);
    float most=max(max(w.x,w.y),max(w.z,w.w));
    w=max(w-most+.24,0.);w/=w.x+w.y+w.z+w.w;
    alb=vec3(0.);
    for(int j=0;j<4;j++)if(w[j]>.002)alb+=w[j]*soil(k[j],p,n1,n2,n3,near,bump,wet);
    // An edge is worn, and a little darker where one lies over the other.
    alb*=1.-.13*(1.-smoothstep(.5,.95,max(max(w.x,w.y),max(w.z,w.w))))*near;
  }
  // Earth shows where it is steep, and stone where it is steeper.
  float steep=1.-n.y+(n3.r-.5)*.12;
  #ifndef LITE
  // Grass does not hang down a wall: what is far below the ground a step up from it is rock.
  // What is drawn is asked too: on a needle or in a crack both sides are as high, and the slope of the map says that it is flat.
  float drawn=1.-abs(normalize(cross(dFdx(vAt),dFdy(vAt))).y);
  if(steep<.4&&max(steep,drawn)>.12){
    float over=max(max(highAt(p+vec2(.8,0.)),highAt(p-vec2(.8,0.))),max(highAt(p+vec2(0.,.8)),highAt(p-vec2(0.,.8))))-vAt.y;
    steep=max(steep,.4*smoothstep(.45,1.05,over+(n3.g-.5)*.7));
  }
  #endif
  float rocky=smoothstep(.17,.27,steep);
  vec3 bare=vec3(0.);
  if(rocky>0.){
    #ifdef LITE
    // Its beds, and nothing finer.
    bare=mix(uSoil[12],uSoil[15],smoothstep(.26,.46,steep)*.6)*(.74+.52*smoothstep(.3,.7,texture(uNoise,vec2(p.x*.011+p.y*.013,vAt.y*.085)).r));
    #else
    // Rock was laid down in beds, one over the other, and cracks go down through them. It is looked at from its two sides.
    vec2 two=n.xz*n.xz;two/=two.x+two.y+1e-4;
    vec4 bed=texture(uNoise,vec2(p.x*.011+p.y*.013,vAt.y*.085+n2.r*.05));
    vec4 r1=texture(uNoise,vec2(p.y,vAt.y*.55)*.07)*two.x+texture(uNoise,vec2(p.x,vAt.y*.55)*.07)*two.y;
    vec4 r2=texture(uNoise,vec2(p.y,vAt.y)*.31)*two.x+texture(uNoise,vec2(p.x,vAt.y)*.31)*two.y;
    float crack=texture(uNoise,vec2(p.y*.16,vAt.y*.021)).b*two.x+texture(uNoise,vec2(p.x*.16,vAt.y*.021)).b*two.y;
    bare=mix(uSoil[12],mix(uSoil[15],uSoil[13],smoothstep(.42,.66,bed.a)*.75),smoothstep(.26,.46,steep));
    bare*=(.74+.52*smoothstep(.3,.7,bed.r))*(.8+.42*r1.r)*(.9+.2*r2.g*near+.1*(1.-near));
    bare*=mix(.62,1.,smoothstep(.0,.09,crack));
    // Moss where it is not quite upright, and black streaks where water comes down.
    bare=mix(bare,uSoil[27]*.72,smoothstep(.56,.7,r1.a)*smoothstep(.75,.45,steep)*.7);
    bare*=1.-.32*smoothstep(.6,.74,texture(uNoise,vec2((p.x+p.y)*.05,vAt.y*.008)).r);
    bump+=(r2.g-.5)*1.6*near*rocky;
    #endif
  }
  alb=mix(alb,bare,rocky);
  // The beach, and what the water has just left.
  // A beach is where the water always was, and not where a flood gets to.
  float over=vAt.y-uBeach+(n2.r-.5)*.55;
  if(uWater.y>.5){
    alb=mix(alb,mix(uSoil[6],uSoil[7],n3.r),smoothstep(.75,.3,over)*(1.-smoothstep(.24,.36,steep)));
    float damp=smoothstep(.26,.04,vAt.y-uWater.x+(n3.r-.5)*.1);
    alb*=1.-.36*damp;wet=max(wet,damp*.5);
  }
  float ao=mix(.55,1.,shape.b)*mix(1.,.5,shape.a*shape.a);
  n=normalize(n+vec3(n3.g-.5,0.,n3.a-.5)*.16*near+vec3(dFdx(bump),0.,dFdy(bump))*-.35*near);
  float s;
  vec3 c=lit(alb,n,v,vAt,ao,wet,0.,s);
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),1.);
${END}
}`;

/** Grass, flowers, small stones and shells: one tile of them, laid again and again around whoever looks. */
const GRASS_POINTS = /* glsl */ `
attribute vec4 spot,what;
attribute vec3 tile0;
${WIND}${GROUND}
uniform sampler2D uNoise;
uniform vec4 uFeet[12];
uniform vec3 uMiddle;
uniform float uGoes;
varying vec3 vAt,vN;
varying vec4 vC;
varying vec4 vCut;
vec4 look(vec2 p){return textureLod(uNoise,p,0.);}
void main(){
  // Turned by quarters, so that nobody finds the tile.
  float t=floor(tile0.z*4.);
  vec2 q=spot.xy;
  q=t<1.?q:t<2.?vec2(-q.y,q.x):t<3.?-q:vec2(q.y,-q.x);
  vec2 p=tile0.xy+q;
  float kind=what.x,big=0.;
  float unit=uLand.z/uLand.w;
  vec2 cell=(p/uLand.z+.5)*uLand.w;
  vec4 n2=look(p*.061),n3=look(p*.37);
  vec2 warp=(n2.ra-.5)*.8/max(unit,.6)+(n3.ra-.5)*.46/max(unit,.6);
  vec2 on=cell+warp;
  float k=kindAt(floor(on+.5));
  vec4 grows=uGrows[int(k+.5)];
  vec4 shape=textureLod(uShape,p/uLand.x+.5,0.);
  vec2 g=(shape.rg-.502)*4.;
  vec3 up=normalize(vec3(-g.x,1.,-g.y));
  float patchy=smoothstep(.2,.62,n2.r*.6+n3.a*.55);
  float want=kind<.5?grows.x*mix(.55,1.,patchy):kind<1.5?grows.z*smoothstep(.35,.6,n2.a+.12*(grows.z-.5)):grows.w;
  if(spot.w<want)big=1.;
  float h=highAt(p);
  if(uWater.y>.5)big*=kind<1.5?smoothstep(.45,.95,h-uWater.x+(n2.r-.5)*.4):step(uWater.x-.4,h);
  big*=smoothstep(.25,.12,1.-up.y)*(1.-smoothstep(.12,.5,shape.a));
  if(max(abs(p.x),abs(p.y))>uLand.z*.5+(uWater.y>.5?uLand.x*.1:0.))big=0.;
  float far=distance(p,uMiddle.xz);
  big*=1.-smoothstep(uGoes*.72,uGoes,far+spot.w*uGoes*.12);
  // Half of them give way to the others, that grow wider: past there a tile has only that half.
  float thin=smoothstep(uGoes*.3,uGoes*.46,far);
  if(spot.w>.5)big*=1.-thin;
  if(big<=.01){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 at=vec3(p.x,h,p.y);
  float tall=spot.z*(kind<.5?grows.y*mix(.7,1.25,patchy):1.)*mix(.35,1.,big);
  int s=int(k+.5)*3;
  float m=n2.r*.62+n3.r*.38;
  vec3 a=mix(uSoil[s],uSoil[s+1],smoothstep(.36,.64,m));
  a=mix(a,uSoil[s+2],smoothstep(.55,.78,n2.a*.55+look(p*.0113).a*.45));
  if(kind<1.5){
    vec3 o=vec3(position.x*tall*(kind<.5?.72+.34*thin:.5),position.y*tall-.03,position.z*tall*(kind<.5?.72+.34*thin:.5));
    at+=o;
    float y=position.y;
    // The wind, and whoever walks through.
    at+=blow(at,y*.52*tall/.3*.62,spot.w);
    for(int i=0;i<12;i++){
      if(uFeet[i].w<=0.)continue;
      vec2 d=p-uFeet[i].xz;float l=length(d);
      float push=smoothstep(uFeet[i].w,uFeet[i].w*.25,l)*smoothstep(.9,.2,abs(h-uFeet[i].y));
      at.xz+=d/(l+.05)*push*y*tall*.95;at.y-=push*y*tall*.62;
    }
    float wave=gust(p);
    vC=vec4(a*(1.+(what.y-.5)*.22)*mix(.78,1.24+.16*wave*uWind.z,y),mix(.62,1.,y)*shape.b);
    if(kind>.5){
      int f=int(what.y*3.);
      vC.rgb=y>.02?(f==0?vec3(.93,.9,.82):f==1?vec3(.95,.62,.13):vec3(.83,.24,.36)):vC.rgb;
      if(what.y>.93)vC.rgb=vec3(.55,.4,.85);
    }
    vN=normalize(up+vec3(position.x,0.,position.z)*.35);
    vCut=vec4(uv,kind<.5?7.:4.,1.);
  }else{
    float r=spot.z*mix(.5,1.,what.y);
    at+=position*r;at.y-=r*.12;
    vC=vec4(kind<2.5?mix(uSoil[15],uSoil[17],what.y)*mix(vec3(1.),a*1.6,.45):mix(vec3(.93,.83,.74),vec3(.92,.62,.52),step(.5,what.y)),mix(.6,1.,position.y*.5+.5));
    vN=normalize(position+up*.3);
    vCut=vec4(0.);
  }
  vAt=at;
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
}`;
const GRASS_LOOK = /* glsl */ `
varying vec3 vAt,vN;
varying vec4 vC,vCut;
uniform sampler2D uLeaves;
${SKY}${OUT}${LIGHT}${LIT}
void main(){
  float there=1.;
  vec3 alb=vC.rgb;
  if(vCut.w>.5){
    float n=floor(vCut.z+.5);
    vec4 t=texture(uLeaves,(vec2(mod(n,4.),floor(n*.25+.01))+vCut.xy*.94+.03)*vec2(.25,.5));
    float w=fwidth(t.r);
    there=clamp((t.r-.5+.04*log2(max(length(fwidth(vCut.xy))*128.,1.)))/max(w,.02)+.5,0.,1.);
    if(there<ALONE)discard;
    alb*=1.+(t.g-.52)*(n>6.5?.55:.9);
  }
  vec3 n=normalize(vN),v=normalize(cameraPosition-vAt);
  float s;
  vec3 c=lit(alb,n,v,vAt,vC.a,0.,0.,s);
  float t=clamp(dot(-v,uSun),0.,1.);
  c+=alb*(alb*vec3(1.4,1.3,.5)+.04)*uSunCol*(uMood.w*(t*t*t*1.3+.08)*mix(.2,1.,s)*vC.a*vCut.w);
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),there);
${END}
}`;

const WATER_POINTS = /* glsl */ `
uniform vec3 uMiddle;
uniform float uTime;
uniform vec2 uWater;
varying vec3 vAt;
void main(){
  vec2 p=position.xz+uMiddle.xz;
  float far=length(position.xz);
  float a=.045*sin(p.x*.62+uTime*1.05)+.035*sin(p.y*.83-uTime*.92+p.x*.21)+.022*sin((p.x+p.y)*1.35+uTime*1.6);
  vAt=vec3(p.x,uWater.x+a*smoothstep(90.,14.,far),p.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(vAt,1.);
}`;
const WATER_LOOK = /* glsl */ `
varying vec3 vAt;
${SKY}${OUT}${LIGHT}${LIT}
uniform float uTime;
uniform vec4 uLand;
uniform vec2 uWater;
uniform sampler2D uDeep,uShape;
uniform vec3 uShallow,uSea,uFoam;
uniform vec4 uRings[8];
uniform vec4 uWind;
void main(){
  vec2 p=vAt.xz;
  vec3 v=cameraPosition-vAt;
  float far=length(v);v/=far;
  vec2 u=p/uLand.x+.5;
  float inside=step(max(abs(u.x-.5),abs(u.y-.5)),.4995);
  float deep=mix(9.,uWater.x-texture(uDeep,u).r,inside);
  float under=inside*texture(uShape,u).a;
  if(deep<-.12)discard;
  // Waves are long across the wind and short along it, and others cross them, or from one side there would be none.
  vec2 o=vec2(dot(p,uWind.xy),dot(p,vec2(-uWind.y,uWind.x)));
  vec2 o2=vec2(dot(o,vec2(.42,.907)),dot(o,vec2(-.907,.42)));
  vec4 a=texture(uNoise,o*vec2(.052,.024)-uTime*vec2(.012,.002)),b=mix(texture(uNoise,o*vec2(.17,.066)-uTime*vec2(.03,.006)),texture(uNoise,o2*vec2(.21,.07)-uTime*vec2(.026,-.004)),.5),d=texture(uNoise,o*vec2(.44,.2)-uTime*vec2(.05,-.02));
  float calm=smoothstep(120.,6.,far);
  vec2 g=(a.ra-.5)*mix(.1,.26,calm)+(b.ga-.5)*mix(.13,.62,calm)+(d.gr-.5)*.36*calm*calm;
  float foam=0.;
  for(int i=0;i<8;i++){
    if(uRings[i].w<=0.)continue;
    float t=uTime-uRings[i].z;
    if(t>2.6)continue;
    vec2 q=p-uRings[i].xy;float l=length(q);
    float r=t*1.25+.12,e=(l-r)*7.;
    float k=exp(-e*e)*uRings[i].w*(1.-t/2.6);
    float r2=t*.8,e2=(l-r2)*8.;
    k+=.6*exp(-e2*e2)*uRings[i].w*(1.-t/2.6);
    g+=q/(l+.01)*k*.9;foam+=k*k*.55;
  }
  g*=.34*mix(1.,1.9,clamp(uWind.z-.6,0.,1.));
  vec3 n=normalize(vec3(g.x,1.,g.y));
  // What is far is seen so flat that a wave would throw half of the sky about.
  vec3 m=normalize(vec3(g.x,mix(1.,2.6,smoothstep(8.,60.,far)),g.y));
  float s=sunny(vAt,vec3(0.,1.,0.));
  float f=1.-clamp(dot(m,v),0.,1.);
  float fres=.03+.97*pow(f,4.6);
  // The colour of the water: what is under it, and then its own.
  float t=1.-exp(-max(deep,0.)*.62);
  vec3 own=mix(uShallow,uSea,smoothstep(.1,.98,t));
  own*=1.+(a.r-.5)*.2*calm;
  vec3 light=uSunCol*(.42+.58*s)*max(uSun.y,.25)*.72+ambient(vec3(0.,1.,0.))*.92;
  vec3 c=own*light+own*lamps(vAt,n,.6);
  vec3 r=reflect(-v,m);r.y=abs(r.y);
  c=mix(c,sky(r),fres*.82);
  // Light that goes through a small wave.
  c+=uShallow*uSunCol*(pow(clamp(dot(-v,uSun),0.,1.),4.)*.22*b.g*s*uMood.w);
  // The way of the sun on the sea, in thousands of points.
  float e=max(dot(normalize(vec3(g.x*1.9,1.,g.y*1.9)),normalize(v+uDisc)),0.);
  c+=uGlow*(pow(e,90.)*.75+pow(e,650.)*3.2*smoothstep(.42,.62,d.g))*mix(.35,1.,s);
  // Foam where it meets the land, in lines that come in.
  float way=deep*2.35-uTime*.42+(b.r-.5)*1.7;
  float line=smoothstep(.8,.97,sin(way*3.1416)*.5+.5+(d.g-.5)*.22)*smoothstep(1.15,.12,deep)*smoothstep(.0,.1,deep);
  float edge=smoothstep(.17,.03,deep+(d.r-.5)*.17+.05*sin(uTime*.9+b.r*7.));
  foam+=line*(.45+.5*d.g)+edge+smoothstep(.12,.5,under)*smoothstep(.42,.62,d.r+.12*sin(uTime*1.3))*.8;
  // Far out a white horse here and there.
  foam+=smoothstep(.66,.95,a.a*.6+b.g*.3+d.r*.3)*smoothstep(1.,1.9,uWind.z)*smoothstep(1.5,4.,deep)*.7*calm;
  foam=clamp(foam,0.,1.)*smoothstep(110.,30.,far);
  c=mix(c,uFoam*(uSunCol*(.35+.5*s)+ambient(vec3(0.,1.,0.))*.8),foam*.88);
  float there=mix(smoothstep(-.12,.02,deep)*.3,.97,smoothstep(.0,1.7,deep));
  there=max(max(there,fres*.9*smoothstep(-.02,.2,deep)),foam);
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),there);
${END}
}`;

const [V, W] = [new Vector3(), new Vector3()];

export class WorldGround implements Ground {
  readonly node = new Group();
  readonly surface: Surface3;
  private readonly textures: DataTexture[] = [];
  private readonly shape: DataTexture;
  private readonly own: Uniforms;
  private readonly land: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  /** All of the tufts for the tiles that are near, and half of them for the others. */
  private readonly grass: Mesh<InstancedBufferGeometry, ShaderMaterial>[] = [];
  private wet_ = 0;
  private flooded = 0;
  private plots: Uint8Array;
  private readonly water: Mesh | null = null;
  private readonly spans: { low: Float32Array; high: Float32Array }[] = [];
  private how: (typeof HOWS)[number] = HOWS[3];
  private rings = 0;
  private lastWet = new Map<string, number>();
  private readonly frustum = new Frustum();
  private readonly view = new Matrix4();
  private readonly ball = new Sphere();
  private t = 0;

  constructor(
    private readonly from: Land,
    private readonly light: WorldLight,
  ) {
    const s = (this.surface = surface(from));
    const n = s.cells;
    const keep = <T extends DataTexture>(t: T) => {
      t.needsUpdate = true;
      this.textures.push(t);
      return t;
    };
    const high = keep(new DataTexture(s.heights, n + 1, n + 1, RedFormat, FloatType));
    high.minFilter = high.magFilter = NearestFilter;
    const kind = keep(new DataTexture(from.paint, from.cells + 1, from.cells + 1, RedFormat));
    kind.minFilter = kind.magFilter = NearestFilter;
    kind.unpackAlignment = 1;
    this.shape = keep(shapeOf(s));
    const wet = from.water ?? -1e3;
    this.wet_ = this.flooded = wet;
    light.shared.uFlood.value = wet;
    const deep = keep(new DataTexture(Uint16Array.from(s.heights, (h) => deepAt(h, wet)), n + 1, n + 1, RedFormat, HalfFloatType));
    deep.minFilter = deep.magFilter = LinearFilter;
    deep.unpackAlignment = 2;

    const night = (lab: Lab): Lab => (light.dark ? mix(lab, light.is.above, 0.06) : lab);
    const colors = GROUNDS.flatMap((k) => SOILS[k].colors.map((l) => new Vector3(...linear(night(l)))));
    const grows = GROUNDS.map((k) => new Vector4(SOILS[k].grass, SOILS[k].tall, SOILS[k].flowers, Math.max(SOILS[k].stones, SOILS[k].shells)));
    this.own = {
      uHigh: { value: high },
      uKind: { value: kind },
      uShape: { value: this.shape },
      uDeep: { value: deep },
      uLand: { value: new Vector4(s.side, n, from.side, from.cells) },
      uWater: { value: new Vector2(wet, from.water === null ? 0 : 1) },
      uBeach: { value: wet },
      uSoil: { value: colors },
      uGrows: { value: grows },
      uEye: { value: new Vector3() },
      uFloats: { value: from.beyond === 'nothing' ? 1 : 0 },
      uFeet: { value: Array.from({ length: 12 }, () => new Vector4()) },
      uMiddle: { value: new Vector3() },
      uGoes: { value: 24 },
      uShallow: { value: new Vector3(...linear(light.is.water.near)) },
      uSea: { value: new Vector3(...linear(light.is.water.deep)) },
      uFoam: { value: new Vector3(...linear(light.is.water.foam)) },
      uRings: { value: Array.from({ length: 8 }, () => new Vector4()) },
    };
    const uniforms = { ...light.shared, ...this.own };

    // ---- the ground itself
    this.measure(s);
    const g = new InstancedBufferGeometry();
    const p: number[] = [];
    const i: number[] = [];
    for (let z = 0; z <= PATCH; z++) for (let x = 0; x <= PATCH; x++) p.push(x, z, 0);
    for (let z = 0; z < PATCH; z++)
      for (let x = 0; x < PATCH; x++) {
        const nw = z * (PATCH + 1) + x;
        const [ne, sw, se] = [nw + 1, nw + PATCH + 1, nw + PATCH + 2];
        i.push(nw, sw, ne, ne, sw, se);
      }
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    g.setIndex(i);
    const at = new InstancedBufferAttribute(new Float32Array(900 * 4), 4);
    at.setUsage(DynamicDrawUsage);
    g.setAttribute('patch0', at);
    this.land = new Mesh(g, new ShaderMaterial({ uniforms, vertexShader: LAND_POINTS, fragmentShader: LAND_LOOK, side: FrontSide }));
    this.land.frustumCulled = false;
    this.land.renderOrder = 0;
    this.node.add(this.land);

    if (from.water !== null) {
      this.water = new Mesh(round(), new ShaderMaterial({ uniforms, vertexShader: WATER_POINTS, fragmentShader: WATER_LOOK, transparent: true, depthWrite: false }));
      this.water.frustumCulled = false;
      this.water.renderOrder = 10;
      this.node.add(this.water);
    }
    if (from.beyond === 'hills' || from.beyond === 'sand') this.node.add(this.beyond(from));
    this.plots = this.plan(from);
    this.detail(3);
  }

  /** The lowest and the highest place of each patch, at each size, to know which ones are in the picture. */
  private measure(s: Surface3) {
    let many = s.cells / PATCH;
    let low = new Float32Array(many * many).fill(1e9);
    let high = new Float32Array(many * many).fill(-1e9);
    for (let j = 0; j <= s.cells; j++)
      for (let i = 0; i <= s.cells; i++) {
        const h = s.heights[j * (s.cells + 1) + i];
        for (const a of i % PATCH ? [Math.floor(i / PATCH)] : [i / PATCH - 1, i / PATCH])
          for (const b of j % PATCH ? [Math.floor(j / PATCH)] : [j / PATCH - 1, j / PATCH]) {
            if (a < 0 || b < 0 || a >= many || b >= many) continue;
            const k = b * many + a;
            low[k] = Math.min(low[k], h);
            high[k] = Math.max(high[k], h);
          }
      }
    this.spans.push({ low, high });
    while (many > 1 && many % 2 === 0) {
      const half = many / 2;
      const [l, h] = [new Float32Array(half * half), new Float32Array(half * half)];
      for (let b = 0; b < half; b++)
        for (let a = 0; a < half; a++) {
          const four = [0, 1, many, many + 1].map((o) => b * 2 * many + a * 2 + o);
          l[b * half + a] = Math.min(...four.map((k) => low[k]));
          h[b * half + a] = Math.max(...four.map((k) => high[k]));
        }
      [low, high, many] = [l, h, half];
      this.spans.push({ low, high });
    }
  }

  /** Which patches are drawn, and how fine: near ones whole, and each ring further out with half the points. */
  private lay(camera: PerspectiveCamera) {
    const { surface: s, spans, frustum, ball } = this;
    const at = this.land.geometry.getAttribute('patch0') as InstancedBufferAttribute;
    const unit = s.side / s.cells;
    const eye = W.setFromMatrixPosition(camera.matrixWorld);
    let n = 0;
    const put = (level: number, a: number, b: number) => {
      const size = PATCH * 2 ** level;
      const many = Math.round(s.cells / size);
      const [x, z] = [(a * size) / s.cells - 0.5, (b * size) / s.cells - 0.5];
      const [x0, z0, w] = [x * s.side, z * s.side, size * unit];
      const { low, high } = spans[level];
      const k = b * many + a;
      ball.center.set(x0 + w / 2, (low[k] + high[k]) / 2, z0 + w / 2);
      ball.radius = Math.hypot(w / 2, w / 2, (high[k] - low[k]) / 2);
      if (!frustum.intersectsSphere(ball)) return;
      const far = Math.hypot(Math.max(x0 - eye.x, 0, eye.x - x0 - w), Math.max(z0 - eye.z, 0, eye.z - z0 - w));
      if (level > 0 && far < this.how.reach * 2 ** (level - 1) * unit) {
        for (const [i, j] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ])
          put(level - 1, a * 2 + i, b * 2 + j);
        return;
      }
      if (n < at.count) at.setXYZW(n++, a * size, b * size, 2 ** level, this.how.reach);
    };
    const top = spans.length - 1;
    const many = Math.round(s.cells / (PATCH * 2 ** top));
    for (let b = 0; b < many; b++) for (let a = 0; a < many; a++) put(top, a, b);
    this.land.geometry.instanceCount = n;
    at.clearUpdateRanges();
    at.addUpdateRange(0, n * 4);
    at.needsUpdate = true;
  }

  /** How much grows in each square of four metres: 0 nothing, 1 only stones, 2 grass. Nothing is laid where nothing grows. */
  private growing(x: number, z: number): number {
    const { from, plots } = this;
    const n = Math.ceil(from.side / PLOT);
    const i = Math.min(n - 1, Math.max(0, Math.floor((x + from.side / 2) / PLOT)));
    const j = Math.min(n - 1, Math.max(0, Math.floor((z + from.side / 2) / PLOT)));
    return plots[j * n + i];
  }
  private plan(land: Land) {
    const n = Math.ceil(land.side / PLOT);
    const plots = new Uint8Array(n * n);
    const unit = land.side / land.cells;
    // An edge between two kinds goes a little further than the points it is painted on.
    const out = TILE * 0.75 + 0.8;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        let most = 0;
        const at = (k: number) => Math.min(land.cells, Math.max(0, k));
        for (let b = at(Math.floor((j * PLOT - out) / unit)); b <= at(Math.ceil(((j + 1) * PLOT + out) / unit)); b++)
          for (let a = at(Math.floor((i * PLOT - out) / unit)); a <= at(Math.ceil(((i + 1) * PLOT + out) / unit)); a++) {
            const k = b * (land.cells + 1) + a;
            if (land.water !== null && land.heights[k] < land.water - 0.6) continue;
            const s = SOILS[GROUNDS[land.paint[k]] ?? 'grass'];
            most = Math.max(most, s.grass > 0 || s.flowers > 0 ? 2 : s.stones + s.shells > 0 ? 1 : 0);
          }
        plots[j * n + i] = most;
      }
    return plots;
  }

  private sow(camera: PerspectiveCamera, around: Vector3) {
    const { grass, how, frustum, ball, surface: s } = this;
    if (!grass.length) return;
    // A little ahead of whoever is looked at, because that is where one looks.
    V.set(0, 0, -1).transformDirection(camera.matrixWorld).setY(0).normalize();
    const [mx, mz] = [around.x + V.x * how.far * 0.25, around.z + V.z * how.far * 0.25];
    (this.own.uMiddle.value as Vector3).set(mx, 0, mz);
    const r = Math.ceil(how.far / TILE);
    const [ox, oz] = [Math.round(mx / TILE), Math.round(mz / TILE)];
    const eye = W.setFromMatrixPosition(camera.matrixWorld);
    const edge = s.side / 2;
    const many = [0, 0];
    const tiles = grass.map((g) => g.geometry.getAttribute('tile0') as InstancedBufferAttribute);
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        const [x, z] = [(ox + i) * TILE, (oz + j) * TILE];
        const far = Math.hypot(x - mx, z - mz);
        if (far > how.far + TILE * 0.7 || Math.abs(x) > edge || Math.abs(z) > edge) continue;
        const grows = this.growing(x, z);
        if (!grows || (grows === 1 && far > how.far * 0.55)) continue;
        ball.center.set(x, heightOf(s, x, z) + 0.2, z);
        ball.radius = TILE * 0.85;
        // From high up nobody sees a blade of it.
        if (ball.center.distanceTo(eye) > how.far * 1.5 || !frustum.intersectsSphere(ball)) continue;
        const k = far > how.far * 0.46 + TILE * 0.71 ? 1 : 0;
        if (many[k] < tiles[k].count) tiles[k].setXYZ(many[k]++, x, z, Math.abs(Math.sin((ox + i) * 12.9898 + (oz + j) * 78.233) * 43758.5453) % 1);
      }
    grass.forEach((g, k) => {
      g.geometry.instanceCount = many[k];
      g.visible = many[k] > 0;
      tiles[k].clearUpdateRanges();
      tiles[k].addUpdateRange(0, many[k] * 3);
      tiles[k].needsUpdate = true;
    });
  }

  update(t: number, _dt: number, around: Vector3, feet: readonly Vector3[], camera: PerspectiveCamera) {
    this.t = t;
    camera.updateMatrixWorld();
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.view);
    (this.own.uEye.value as Vector3).setFromMatrixPosition(camera.matrixWorld);
    this.lay(camera);
    this.sow(camera, around);
    const f = this.own.uFeet.value as Vector4[];
    f.forEach((v, i) => (feet[i] ? v.set(feet[i].x, feet[i].y, feet[i].z, 0.62) : v.set(0, 0, 0, 0)));
    if (this.water) (this.water.material as ShaderMaterial).uniforms.uMiddle = { value: V.set(around.x, 0, around.z).clone() };
    // Whoever walks in the water leaves rings behind.
    const w = this.from.water === null ? null : this.wet_;
    if (w !== null)
      feet.forEach((p, i) => {
        if (p.y > w - 0.02 || heightOf(this.surface, p.x, p.z) > w - 0.03) return;
        const key = String(i);
        const last = this.lastWet.get(key) ?? 0;
        if (t - last < 0.42 && t >= last) return;
        this.lastWet.set(key, t);
        this.wet(p, 0.5);
      });
  }

  change(from?: readonly [number, number, number, number]) {
    const { surface: s, own, shape } = this;
    const land = this.from;
    const n = s.cells;
    const [i0, j0, i1, j1] = resurface(land, from ?? [0, 0, land.cells, land.cells]);
    const [out, wet] = [wideOf(s) * 2, land.water ?? -1e3];
    const wide = [Math.max(0, i0 - out), Math.max(0, j0 - out), Math.min(n, i1 + out), Math.min(n, j1 + out)] as const;
    shapeIn(s, shape.image.data as Uint8Array, wide);
    const deep = own.uDeep.value as DataTexture;
    const low = deep.image.data as Uint16Array;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) low[j * (n + 1) + i] = deepAt(s.heights[j * (n + 1) + i], wet);
    for (const t of [own.uHigh.value, own.uKind.value, shape, deep] as DataTexture[]) t.needsUpdate = true;
    this.spans.length = 0;
    this.measure(s);
    this.plots = this.plan(land);
    if (!this.grass.length) this.detail(HOWS.indexOf(this.how) as Detail);
  }
  flood(water: number) {
    const { own, surface: s } = this;
    (own.uWater.value as Vector2).x = water;
    this.wet_ = water;
    this.light.shared.uFlood.value = water;
    // How deep it is is known for some metres above and below: a river that rises asks for more of it now and then.
    if (Math.abs(water - this.flooded) < 4) return;
    this.flooded = water;
    const deep = own.uDeep.value as DataTexture;
    const low = deep.image.data as Uint16Array;
    for (let i = 0; i < low.length; i++) low[i] = deepAt(s.heights[i], water);
    deep.needsUpdate = true;
  }
  bare(at: Vector3, r: number) {
    const { surface: s, shape } = this;
    const data = shape.image.data as Uint8Array;
    const n = shape.image.width;
    const step = s.side / (n - 1);
    const [x, z, d] = [(at.x + s.side / 2) / step, (at.z + s.side / 2) / step, r / step];
    for (let j = Math.max(0, Math.ceil(z - d)); j <= Math.min(n - 1, z + d); j++)
      for (let i = Math.max(0, Math.ceil(x - d)); i <= Math.min(n - 1, x + d); i++) if (Math.hypot(i - x, j - z) <= d) data[(j * n + i) * 4 + 3] = 0;
    shape.needsUpdate = true;
  }
  under(at: Vector3, r: number) {
    const { surface: s, shape } = this;
    const data = shape.image.data as Uint8Array;
    const n = shape.image.width;
    const step = s.side / (n - 1);
    const h = heightOf(s, at.x, at.z);
    // What floats above it, or is far below, does not press on it.
    if (Math.abs(at.y - h) > 1.2) return;
    const reach = r + 0.55 + r * 0.25;
    const [x, z] = [(at.x + s.side / 2) / step, (at.z + s.side / 2) / step];
    const d = Math.ceil(reach / step) + 1;
    for (let j = Math.max(0, Math.floor(z - d)); j <= Math.min(n - 1, z + d); j++)
      for (let i = Math.max(0, Math.floor(x - d)); i <= Math.min(n - 1, x + d); i++) {
        const far = Math.hypot(i - x, j - z) * step;
        const k = Math.min(1, Math.max(0, 1 - (far - r) / (reach - r)));
        const o = (j * n + i) * 4 + 3;
        data[o] = Math.max(data[o], k * k * (3 - 2 * k) * 235);
      }
    shape.needsUpdate = true;
  }

  wet(at: Vector3, how: number) {
    const all = this.own.uRings.value as Vector4[];
    all[this.rings++ % all.length].set(at.x, at.z, this.t, Math.min(1.6, how));
  }

  detail(is: Detail) {
    const how = (this.how = HOWS[is]);
    this.own.uGoes.value = how.far;
    for (const g of this.grass.splice(0)) {
      this.node.remove(g);
      g.geometry.dispose();
      g.material.dispose();
    }
    if (!how.tufts || !GROUNDS.some((k, i) => (SOILS[k].grass || SOILS[k].stones || SOILS[k].flowers) && this.from.paint.includes(i))) return;
    const soft = this.light.smooth;
    const material = () =>
      new ShaderMaterial({
        uniforms: { ...this.light.shared, ...this.own },
        vertexShader: GRASS_POINTS,
        fragmentShader: GRASS_LOOK,
        side: DoubleSide,
        alphaToCoverage: soft,
        ...CUT_OUT,
        defines: { ALONE: soft ? '.02' : '.5' },
      });
    for (const most of [1, 0.5]) {
      const g = new Mesh(tuftsOf(how.tufts, most), material());
      g.frustumCulled = false;
      g.renderOrder = -1;
      this.grass.push(g);
      this.node.add(g);
    }
  }

  /** What is around the land, to where nobody can see any more: hills, or dunes. */
  private beyond(land: Land): Mesh {
    const hills = land.beyond === 'hills';
    const [around, out] = [96, 15];
    const p: number[] = [];
    const color: number[] = [];
    const i: number[] = [];
    const half = this.surface.side / 2;
    const base = Math.max(land.water ?? -1e9, average(land)) + 0.2;
    const [a, b] = hills ? [SOILS.grass.colors[0], SOILS.dry.colors[1]] : [SOILS.sand.colors[1], SOILS.sand.colors[2]];
    for (let j = 0; j <= out; j++)
      for (let k = 0; k < around; k++) {
        const w = (k / around) * Math.PI * 2;
        const u = j / out;
        const r = half * 0.9 * (1 + 0 * u) + u * u * 620;
        const [x, z] = [Math.sin(w) * r, Math.cos(w) * r];
        const n = drift(x / 90, z / 90, 11) * 0.6 + drift(x / 38, z / 38, 12) * 0.3 + drift(x / 17, z / 17, 13) * 0.1;
        const h = hills ? (n + 0.55) * (8 + 62 * u) * Math.min(1, u * 3) : Math.abs(n) * -14 * Math.min(1, u * 3) + 9 * Math.min(1, u * 4);
        p.push(x, base - 2.2 * (1 - Math.min(1, u * 5)) + h, z);
        const lab = tone(mix(a, b, Math.min(1, Math.max(0, 0.45 + n * 1.2))), -0.05 * (1 - u));
        const [cr, cg, cb] = linear(lab);
        color.push(cr, cg, cb);
      }
    for (let j = 0; j < out; j++)
      for (let k = 0; k < around; k++) {
        const [q, m] = [j * around + k, j * around + ((k + 1) % around)];
        i.push(q, q + around, m, m, q + around, m + around);
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    g.setAttribute('tone', new BufferAttribute(new Float32Array(color), 3));
    g.setIndex(i);
    g.computeVertexNormals();
    const m = new Mesh(
      g,
      new ShaderMaterial({
        uniforms: { ...this.light.shared },
        vertexShader: 'attribute vec3 tone;varying vec3 vAt,vN,vC;void main(){vAt=position;vN=normal;vC=tone;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 vAt,vN,vC;${SKY}${OUT}${LIGHT}
          void main(){vec3 n=normalize(vN);vec4 t=texture(uNoise,vAt.xz*.011),q=texture(uNoise,vAt.xz*.05);n=normalize(n+vec3(t.r-.5,0.,t.a-.5)*.8);
          vec3 c=vC*(1.+(t.a-.5)*.5+(q.r-.5)*.3);c=c*(uSunCol*clamp(dot(n,uSun)*.85+.15,0.,1.)+ambient(n));gl_FragColor=vec4(soften(air(c,vAt)),1.);${END}
          }`,
      }),
    );
    m.frustumCulled = false;
    return m;
  }

  drop() {
    for (const t of this.textures) t.dispose();
    this.node.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      (m.material as ShaderMaterial | undefined)?.dispose();
    });
    this.node.removeFromParent();
  }
}
/** A height as the water looks at it: what is far under it, or far above, is all the same. */
const deepAt = (h: number, wet: number) => DataUtils.toHalfFloat(Math.max(wet - 12, Math.min(wet + 12, h)));
const average = (land: Land) => land.heights.reduce((n, h) => n + h, 0) / land.heights.length;

/** Which way the ground looks at each point, how open it is there (a hollow is darker than a ridge), and what stands on it. */
function shapeOf(s: Surface3): DataTexture {
  const n = s.cells + 1;
  const data = new Uint8Array(n * n * 4);
  shapeIn(s, data, [0, 0, n - 1, n - 1]);
  const t = new DataTexture(data, n, n, RGBAFormat);
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  return t;
}
/** How far around itself a point looks to know whether it is in a hollow, in points. */
const wideOf = (s: Surface3) => Math.max(1, Math.round(1.8 / (s.side / s.cells)));
/** The same, only from one corner to another. What stands there is left as it is. */
function shapeIn(s: Surface3, data: Uint8Array, [i0, j0, i1, j1]: readonly [number, number, number, number]) {
  const [n, h, unit, wide] = [s.cells + 1, s.heights, s.side / s.cells, wideOf(s)];
  const hold = (v: number) => (v < 0 ? 0 : v >= n ? n - 1 : v);
  // Every height as the mean of what is around it, and then once more. The first time a little further out, for the second to have it.
  const [a0, b0, a1, b1] = [hold(i0 - wide), hold(j0 - wide), hold(i1 + wide), hold(j1 + wide)];
  const m = a1 - a0 + 1;
  const soft = new Float32Array(m * (b1 - b0 + 1));
  for (let j = b0; j <= b1; j++)
    for (let i = a0; i <= a1; i++) {
      let sum = 0;
      for (let b = -wide; b <= wide; b += wide) for (let a = -wide; a <= wide; a += wide) sum += h[hold(j + b) * n + hold(i + a)];
      soft[(j - b0) * m + i - a0] = sum / 9;
    }
  const byte = (v: number) => Math.min(255, Math.max(0, Math.round(v * 255)));
  for (let j = j0; j <= j1; j++)
    for (let i = i0; i <= i1; i++) {
      let sum = 0;
      for (let b = -wide; b <= wide; b += wide) for (let a = -wide; a <= wide; a += wide) sum += soft[(hold(j + b) - b0) * m + hold(i + a) - a0];
      const o = (j * n + i) * 4;
      data[o] = byte((h[j * n + hold(i + 1)] - h[j * n + hold(i - 1)]) / (8 * unit) + 0.502);
      data[o + 1] = byte((h[hold(j + 1) * n + i] - h[hold(j - 1) * n + i]) / (8 * unit) + 0.502);
      data[o + 2] = byte(0.86 + (h[j * n + i] - sum / 9) * 0.62);
    }
}

/** One tile of what grows: cards of grass in crosses, flowers on them, and a few small stones. `most` is how much of it. */
function tuftsOf(many: number, most: number): InstancedBufferGeometry {
  const next = luck(77);
  const [p, uv, spot, what, i]: number[][] = [[], [], [], [], []];
  const put = (x: number, y: number, z: number, u: number, v: number, at: number[], is: number[]) => {
    p.push(x, y, z);
    uv.push(u, v);
    spot.push(...at);
    what.push(...is);
    return p.length / 3 - 1;
  };
  const card = (a: number, at: number[], is: number[], lying = false) => {
    if (at[3] > most) return;
    const [cx, sx] = [Math.cos(a), Math.sin(a)];
    const q = lying
      ? [put(-0.5 * cx - 0.5 * sx, 0.72, -0.5 * sx + 0.5 * cx, 0, 0, at, is), put(0.5 * cx - 0.5 * sx, 0.72, 0.5 * sx + 0.5 * cx, 1, 0, at, is), put(0.5 * cx + 0.5 * sx, 0.82, 0.5 * sx - 0.5 * cx, 1, 1, at, is), put(-0.5 * cx + 0.5 * sx, 0.82, -0.5 * sx - 0.5 * cx, 0, 1, at, is)]
      : [put(-cx, 0, -sx, 0, 0, at, is), put(cx, 0, sx, 1, 0, at, is), put(cx, 1, sx, 1, 1, at, is), put(-cx, 1, -sx, 0, 1, at, is)];
    i.push(q[0], q[1], q[2], q[0], q[2], q[3]);
  };
  const half = TILE / 2;
  for (let k = 0; k < many; k++) {
    // Spread evenly, and then moved a little.
    const x = (((k * 0.7548776662) % 1) - 0.5) * TILE + (next() - 0.5) * 0.3;
    const z = (((k * 0.5698402909) % 1) - 0.5) * TILE + (next() - 0.5) * 0.3;
    const at = [x, z, 0.24 + next() * 0.17, (k + 0.5) / many];
    const is = [0, next(), 0, 0];
    const a = next() * Math.PI;
    card(a, at, is);
    if (k % 3 !== 2) card(a + 1.3, at, is);
  }
  for (let k = 0; k < Math.round(many * 0.32); k++) {
    const at = [(next() - 0.5) * TILE, (next() - 0.5) * TILE, 0.27 + next() * 0.13, next() * 0.98];
    card(next() * 6, at, [1, next(), 0, 0], true);
  }
  // Five sides and a top: nobody sees more of a stone as small as a thumb.
  const corners = [[0, 0.62, 0], ...Array.from({ length: 5 }, (_, k) => [Math.sin((k / 5) * 6.2832), -0.1, Math.cos((k / 5) * 6.2832)])];
  const faces = [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 1];
  for (let k = 0; k < Math.round(many * 0.17); k++) {
    const at = [(next() - 0.5) * TILE, (next() - 0.5) * TILE, 0.025 + next() ** 3 * 0.075, next()];
    const is = [2, next(), 0, 0];
    const [a, e] = [next() * 6, 0.7 + next() * 0.5];
    if (at[3] > most) continue;
    const base = corners.map(([x, y, z]) => put((x * Math.cos(a) - z * Math.sin(a)) * e, y, x * Math.sin(a) + z * Math.cos(a), 0, 0, at, is));
    for (const f of faces) i.push(base[f]);
  }
  void half;
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('spot', new BufferAttribute(new Float32Array(spot), 4));
  g.setAttribute('what', new BufferAttribute(new Float32Array(what), 4));
  g.setIndex(i);
  const tile = new InstancedBufferAttribute(new Float32Array(420 * 3), 3);
  tile.setUsage(DynamicDrawUsage);
  g.setAttribute('tile0', tile);
  g.instanceCount = 0;
  return g;
}

/** The sea: fine where one stands, and coarse out to the horizon. */
function round(): BufferGeometry {
  const [n, m] = [56, 30];
  const p: number[] = [0, 0, 0];
  const i: number[] = [];
  for (let j = 1; j <= m; j++) {
    const r = 0.9 * j + 1.6 * 1.235 ** j;
    for (let k = 0; k < n; k++) p.push(Math.sin((k / n) * Math.PI * 2) * r, 0, Math.cos((k / n) * Math.PI * 2) * r);
  }
  for (let k = 0; k < n; k++) i.push(0, 1 + k, 1 + ((k + 1) % n));
  for (let j = 0; j + 1 < m; j++)
    for (let k = 0; k < n; k++) {
      const [a, b] = [1 + j * n + k, 1 + j * n + ((k + 1) % n)];
      i.push(a, a + n, b, b, a + n, b + n);
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setIndex(i);
  return g;
}

/** The land of a world, its grass and its water. */
export const makeGround = (land: Land, light: WorldLight) => new WorldGround(land, light);
