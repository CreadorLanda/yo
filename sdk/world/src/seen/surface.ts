import { CustomBlending, DoubleSide, FrontSide, OneFactor, ShaderMaterial, Vector4, ZeroFactor, type IUniform } from 'three';
import { EDGES, END, LIGHT, LIT, OUT, SKY, WIND } from './glsl.ts';

export type Uniforms = Record<string, IUniform>;

/**
 * How one of the instances is: its colour, and in one number how much of it is there (what is after the point), its luck
 * (0 to 255), and how much brighter it is than it comes (in sixteenths, 256 each).
 */
export const own = (seed: number, there: number, bright: number) =>
  Math.round(Math.min(1, Math.max(0, seed)) * 255) + Math.round(Math.min(60, Math.max(0, bright)) * 16) * 256 + Math.min(1, Math.max(0, there)) * 0.999;

const POINTS = /* glsl */ `
attribute vec4 color,more;
#ifdef SWAYS
  attribute vec4 cut;
  varying vec4 vCut;
#endif
uniform vec4 uOwn;
#include <batching_pars_vertex>
${WIND}
varying vec3 vAt,vN,vIn;
varying vec4 vC,vM,vOwn;
vec3 light(vec3 c){return c*(c*(c*.305306011+.682171111)+.012522878);}
void main(){
  mat4 place=modelMatrix;
  vec4 mine=uOwn;
  #ifdef USE_BATCHING
    float id=getIndirectIndex(gl_DrawID);
    place=modelMatrix*getBatchingMatrix(id);
    #ifdef USE_BATCHING_COLOR
      mine=getBatchingColor(id);
    #endif
  #elif defined(USE_INSTANCING)
    place=modelMatrix*instanceMatrix;
    #ifdef USE_INSTANCING_COLOR
      mine.rgb=instanceColor;
    #endif
  #endif
  float whole=floor(mine.w);
  float luck=mod(whole,256.)/255.;
  mat3 m=mat3(place);
  vec3 big=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  vec4 at=place*vec4(position,1.);
  #ifdef SWAYS
    vCut=vec4(cut.xy,floor(cut.z*255.+.5),cut.w);
    if(more.y>0.)at.xyz+=blow(at.xyz,more.y*more.y*sqrt(big.y),luck);
  #endif
  gl_Position=projectionMatrix*viewMatrix*at;
  #ifndef DEPTH
    vAt=at.xyz;
    vN=m*(normal/big);
    vIn=position*sqrt(big)+luck*7.;
    vec3 c=light(color.rgb);
    vOwn=vec4(mine.rgb*1.08,more.x);
    #ifdef SWAYS
      // No two of them have the same green.
      float k=luck-.5;
      c*=1.+vec3(.3,.12,-.2)*k;
    #else
      c*=1.+(luck-.5)*.07;
    #endif
    float g=more.w*255.;
    float glow=g>127.5?(g-128.)/127.*GLOWS:g/127.;
    // Behind a dark window somebody lights a lamp, and not everybody does.
    if(g>127.5&&dot(c,vec3(.33))<.25){
      glow*=step(.22,fract(luck*7.3+dot(floor(position*.9),vec3(.37,.61,.23))));
      c=mix(c,vec3(1.,.6,.24),glow);
    }
    vC=vec4(c,color.a);
    vM=vec4(more.z,glow,floor(whole/256.)/16.,fract(mine.w)*1.002);
  #endif
}`;

const LOOKED = /* glsl */ `
varying vec3 vAt,vN,vIn;
varying vec4 vC,vM,vOwn;
/** The colour of the thing goes over its own up to a sharp line, wherever between two points that is. */
vec3 dyed(){
  float w=fwidth(vOwn.w)*.8+.002;
  return vC.rgb*mix(vec3(1.),vOwn.rgb,smoothstep(.5-w,.5+w,vOwn.w));
}
uniform float uEdge;
${SKY}${OUT}${LIGHT}${LIT}${EDGES}`;

const BODY = /* glsl */ `
${LOOKED}
void main(){
  vec3 n=normalize(vN),v=cameraPosition-vAt;
  float far=length(v);v/=far;
  vec3 alb=dyed();
  float gloss=vM.x;
  alb*=1.+brush(vIn,n)*.2*(1.-gloss);
  // Edges that were touched for years, and dust in the corners.
  float k=bend(n,vAt)*smoothstep(46.,8.,far);
  alb*=1.+.2*smoothstep(4.,30.,k)*(1.-gloss)-.26*smoothstep(-3.,-24.,k);
  float s;
  vec3 c=lit(alb,n,v,vAt,vC.a,gloss,uEdge,s);
  c=mix(c,alb*2.1+.06,vM.y);
  c+=(alb+.12)*vM.z*(.35+.65*pow(1.-clamp(dot(n,v),0.,1.),2.));
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),FADES);
${END}
}`;

/** A bunch of leaves is cut out of its card by how far inside a leaf each point is. */
const CUT = /* glsl */ `
varying vec4 vCut;
uniform sampler2D uLeaves;
vec4 bunch(out float a){
  float n=floor(vCut.z+.5);
  vec4 t=texture(uLeaves,(vec2(mod(n,4.),floor(n*.25+.01))+vCut.xy*.94+.03)*vec2(.25,.5));
  // From far away the thin parts would be lost, and the tree with them.
  float w=fwidth(t.r);
  float far=length(fwidth(vCut.xy))*128.;
  a=clamp((t.r-.5+.035*log2(max(far,1.)))/max(w,.02)+.5,0.,1.);
  return t;
}`;

/** What is half there is there in some points and not in others, and those are never in rows. For anything that comes or goes. */
const PARTS = /* glsl */ `
void partly(float much){
  if(much<.999&&much<=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
}`;

const LEAF = /* glsl */ `
${CUT}
${LOOKED}
${PARTS}
uniform vec4 uWho;
/** Leaves open around the line from the eye to whoever the picture is about, and right in front of the eye. */
float opens(){
  vec3 to=uWho.xyz-cameraPosition,at=vAt-cameraPosition;
  float t=dot(at,to)/max(dot(to,to),.01);
  float beside=length(at-to*clamp(t,0.,1.));
  float r=.35+.95*clamp(t,0.,1.);
  float hides=(1.-smoothstep(r*.9,r*1.14,beside))*(1.-smoothstep(.74,.92,t))*uWho.w;
  return min(1.-hides,smoothstep(.6,1.1,length(at)));
}
void main(){
  partly(opens());
  float there=1.;
  vec4 leaf=vec4(.5);
  if(vCut.w>.5){
    leaf=bunch(there);
    // A card that is seen from its side is only a line, so it is not seen at all.
    there*=smoothstep(.06,.3,abs(dot(normalize(cross(dFdx(vAt),dFdy(vAt))),normalize(cameraPosition-vAt))));
    if(there<ALONE)discard;
  }
  vec3 n=normalize(vN),v=cameraPosition-vAt;
  float far=length(v);v/=far;
  vec3 alb=dyed();
  if(vCut.w>.5){
    float near=smoothstep(60.,16.,far);
    alb*=1.+near*((leaf.g-.52)*1.25+(leaf.b-.5)*.26);
    alb.rb*=1.+(leaf.b-.5)*vec2(.22,-.1)*near;
  }else alb*=1.+brush(vIn,n)*mix(.14,.5,vM.x);
  float s;
  vec3 c=lit(alb,n,v,vAt,vC.a,0.,uEdge*.55,s);
  // Light that comes through from the other side is yellower and more of a green.
  float t=clamp(dot(-v,uSun),0.,1.);
  c+=alb*(alb*vec3(1.5,1.35,.5)+.05)*uSunCol*(uMood.w*(t*t*t*1.5+.3*clamp(-dot(n,uSun)+.25,0.,1.))*mix(.25,1.,s)*vC.a);
  c=mix(c,alb*2.1+.06,vM.y);
  c+=(alb+.12)*vM.z*.6;
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),there);
${END}
}`;

const GLASS = /* glsl */ `
uniform float uTime;
${LOOKED}
void main(){
  vec3 n=normalize(vN),v=cameraPosition-vAt;
  float far=length(v);v/=far;
  if(!gl_FrontFacing)n=-n;
  float f=1.-clamp(dot(n,v),0.,1.);
  float f4=f*f;f4*=f4;
  float s=sunny(vAt,n);
  vec3 r=reflect(-v,n);
  vec3 alb=dyed();
  float e=max(dot(n,normalize(v+uSun)),0.);
  vec3 c=alb*(ambient(n)+uSunCol*.35*s+lamps(vAt,n,.6))*.8;
  c=mix(c,sky(r),.12+.6*f4)+uSunCol*(pow(e,180.)*1.6*s);
  float a=clamp(.3+.6*f4+pow(e,180.)+vM.y,0.,1.);
  if(vM.y>.25&&vM.y<.45){
    // Water that falls is strands of light, and they go down.
    vec4 t=texture(uNoise,vec2((vIn.x+vIn.z)*.9,vIn.y*.09+uTime*.42)),q=texture(uNoise,vec2((vIn.x-vIn.z)*2.1+.3,vIn.y*.21+uTime*.8));
    float k=smoothstep(.34,.72,t.r*.6+q.g*.4);
    a=clamp(a*(.55+.95*k),0.,1.);alb*=.82+.4*k;
  }
  c=mix(c,alb*2.1+.06,vM.y);
  c+=alb*vM.z;
  c=air(c,vAt);
  gl_FragColor=vec4(soften(c),a*vM.w);
${END}
}`;

const plain = () => ({ uOwn: { value: new Vector4(1, 1, 1, own(0.5, 1, 0)) } });
const glows = { GLOWS: 'uMood.x' };
/** `uMood` is said again for the points, which do not see the rest of the light. */
const withMood = (s: string) => s.replace('uniform vec4 uOwn;', 'uniform vec4 uOwn,uMood;');

/** Walls, wood, stone, metal, lamps: nearly everything is this one. */
export const bodySurface = (shared: Uniforms) =>
  new ShaderMaterial({
    uniforms: { ...shared, ...plain() },
    defines: { ...glows, FADES: '1.' },
    vertexShader: withMood(POINTS),
    fragmentShader: BODY,
    side: FrontSide,
    shadowSide: FrontSide,
  });
/** The same, seen through: what is vanishing, or coming back. */
export const ghostSurface = (shared: Uniforms) =>
  new ShaderMaterial({
    uniforms: { ...shared, ...plain() },
    defines: { ...glows, FADES: 'vM.w', SWAYS: '' },
    vertexShader: withMood(POINTS),
    fragmentShader: BODY,
    transparent: true,
    side: FrontSide,
  });
/**
 * How much of a leaf is at a point says which of its samples are drawn, and nothing more. It stays out of the alpha of
 * the canvas, or the page behind it would be seen around every leaf.
 */
export const CUT_OUT = { blending: CustomBlending, blendSrc: OneFactor, blendDst: ZeroFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor } as const;
/** `soft` is whether the picture has several looks at each point, for the edges of the leaves. */
export const leafSurface = (shared: Uniforms, soft = true) =>
  new ShaderMaterial({
    uniforms: { ...shared, ...plain() },
    alphaToCoverage: soft,
    ...CUT_OUT,
    defines: { ...glows, SWAYS: '', ALONE: soft ? '.02' : '.5' },
    vertexShader: withMood(POINTS),
    fragmentShader: LEAF,
    side: DoubleSide,
    shadowSide: DoubleSide,
  });
export const glassSurface = (shared: Uniforms) =>
  new ShaderMaterial({
    uniforms: { ...shared, ...plain() },
    defines: { ...glows },
    vertexShader: withMood(POINTS),
    fragmentShader: GLASS,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    forceSinglePass: true,
  });
/** For the shadows: only where it is. */
export const depthSurface = (shared: Uniforms, sways: boolean) =>
  new ShaderMaterial({
    uniforms: { ...shared, ...plain() },
    defines: { DEPTH: '', ...(sways ? { SWAYS: '' } : {}) },
    vertexShader: POINTS,
    fragmentShader: sways ? `${CUT}void main(){float a=1.;if(vCut.w>.5)bunch(a);if(a<.5)discard;gl_FragColor=vec4(1.);}` : 'void main(){gl_FragColor=vec4(1.);}',
  });
