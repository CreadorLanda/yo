import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Camera,
  Data3DTexture,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoBlending,
  PlaneGeometry,
  Points,
  RepeatWrapping,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type PerspectiveCamera,
} from 'three';
import type { Land, Sky } from '../format.ts';
import type { Air, Detail } from '../seen.ts';
import { lch, linear } from './color.ts';
import { END, LIGHT, OUT, SKY, WIND } from './glsl.ts';
import type { WorldLight } from './light.ts';
import { luck } from './noise.ts';

/** What clouds are made of: soft lumps in space that meet themselves at the edges. Red is large, green is small. */
function lumps(size = 32): Data3DTexture {
  const next = luck(41);
  const cells = (n: number) => Float32Array.from({ length: n * n * n * 3 }, () => next());
  const near = (p: Float32Array, n: number, x: number, y: number, z: number) => {
    const [i, j, k] = [Math.floor(x * n), Math.floor(y * n), Math.floor(z * n)];
    let best = 9;
    for (let c = -1; c <= 1; c++)
      for (let b = -1; b <= 1; b++)
        for (let a = -1; a <= 1; a++) {
          const o = ((((k + c + n) % n) * n + ((j + b + n) % n)) * n + ((i + a + n) % n)) * 3;
          const d = (i + a + p[o] - x * n) ** 2 + (j + b + p[o + 1] - y * n) ** 2 + (k + c + p[o + 2] - z * n) ** 2;
          if (d < best) best = d;
        }
    return 1 - Math.min(1, Math.sqrt(best));
  };
  const [a, b, c, d] = [cells(3), cells(6), cells(12), cells(10)];
  const data = new Uint8Array(size ** 3 * 4);
  for (let z = 0; z < size; z++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const [u, v, w] = [(x + 0.5) / size, (y + 0.5) / size, (z + 0.5) / size];
        const o = ((z * size + y) * size + x) * 4;
        data[o] = 255 * Math.min(1, near(a, 3, u, v, w) * 0.62 + near(b, 6, u, v, w) * 0.28 + near(c, 12, u, v, w) * 0.1);
        data[o + 1] = 255 * near(d, 10, u, v, w);
        data[o + 3] = 255;
      }
  const t = new Data3DTexture(data, size, size, size);
  t.format = RGBAFormat;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * The clouds are real ones: light goes through them and is lost on its way. That is too much work for each picture, so
 * they are painted once on the inside of the sky, with how thick they are, how much of the sun gets there and how much
 * of the sky, and get their colours later.
 */
const CLOUDS = /* glsl */ `
precision highp sampler3D;
varying vec2 u;
uniform sampler3D lumps;
uniform vec3 sun;
uniform float much,tall;
float thick(vec3 p,bool fine){
  float h=(p.y-1.)/tall;
  if(h<0.||h>1.)return 0.;
  float w=texture(lumps,vec3(p.x*.055,.31,p.z*.055)).r;
  float s=texture(lumps,vec3(p.x*.21,p.y*.42,p.z*.21)).r;
  // Flat below and in heaps above.
  float form=smoothstep(0.,.1,h)*smoothstep(1.,.25+.4*w,h);
  float d=s*form-(1.-much*(.62+.62*w))*.78;
  if(d<=0.)return 0.;
  if(fine)d-=(1.-texture(lumps,p*vec3(.83,1.3,.83)).g)*.12*(1.-d*2.);
  return clamp(d*4.2,0.,1.);
}
void main(){
  float a=(u.x-.5)*6.2831853,h=u.y*u.y*.98+.004,c=sqrt(1.-h*h);
  vec3 d=vec3(sin(a)*c,h,-cos(a)*c);
  // The earth is round: far away the clouds come down to it.
  float flat0=h+.055;
  float t0=1./flat0,t1=(1.+tall)/flat0;
  const int N=34;
  float dt=(t1-t0)/float(N);
  float left=1.,lit=0.,open=0.,all=0.;
  float t=t0+dt*fract(sin(dot(u,vec2(127.1,311.7)))*43758.5);
  for(int i=0;i<N;i++){
    vec3 p=vec3(d.x*t,t*flat0,d.z*t);
    float k=thick(p,true);
    if(k>.003){
      float dark=0.;
      for(int j=1;j<5;j++)dark+=thick(p+sun*(float(j)*float(j)*.028),false);
      float step0=1.-exp(-k*min(dt,.35)*9.);
      float l=exp(-dark*1.15)*(1.-.55*exp(-k*5.));
      lit+=left*step0*l;open+=left*step0*clamp((p.y-1.)/tall*1.25+.1,0.,1.);all+=left*step0;
      left*=1.-step0;
      if(left<.02)break;
    }
    t+=dt;
  }
  float n=max(all,1e-4);
  gl_FragColor=vec4((1.-left)*smoothstep(.0,.05,h),lit/n*1.35,open/n,1.);
}`;

const HASH = /* glsl */ `float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`;
const DOME = /* glsl */ `
varying vec3 d;
${SKY}${OUT}${HASH}
uniform sampler2D uNoise,clouds;
uniform vec3 lit,dim,disc,uSun,uRim;
uniform vec4 how;
uniform vec3 more;
uniform float uTime;
vec4 cloud(vec2 u){return texture(clouds,vec2(u.x,u.y));}
void main(){
  vec3 v=normalize(d);
  vec3 c=sky(v);
  float h=v.y;
  float e=acos(clamp(dot(v,uDisc),-1.,1.));
  float a=0.;
  vec3 over=vec3(0.);
  if(h>0.){
    float around=atan(v.x,-v.z)*.15915494+.5,up=sqrt(clamp((h-.004)/.98,0.,1.));
    // They drift, and before they have gone far the same ones come again in their place, one going as the other comes.
    float t=uTime*.011,k=abs(fract(t)*2.-1.);
    float along=.0085;
    vec4 x=cloud(vec2(around+(fract(t)-.5)*along,up)),y=cloud(vec2(around+(fract(t+.5)-.5)*along,up));
    vec4 q=mix(x,y,k);
    a=q.r;
    float s=max(dot(v,uDisc),0.);
    over=mix(dim,lit,clamp(q.g*.85+q.b*.3,0.,1.));
    // Against the sun their edges are of light.
    over+=uGlow*(pow(s,5.)*.35+pow(s,28.)*1.4*(1.-a)*q.g);
    over=mix(over,c,smoothstep(.16,.0,h)*.8);
  }
  if(how.x>.01&&h>-.02){
    // Stars, a few of them large, and the river of small ones across the sky.
    vec2 g=vec2(atan(v.x,-v.z),asin(clamp(h,-1.,1.)))*vec2(52.,58.);
    for(int l=0;l<2;l++){
      vec2 i=floor(g),o=fract(g)-.5-(vec2(hash(i+3.),hash(i+7.))-.5)*.8;
      float r=hash(i);
      float big=step(r,.085)*(.16+1.2*pow(hash(i+5.),5.));
      float w=max(fwidth(g.y),.02);
      c+=vec3(1.,.97,.92)*how.x*big*exp(-dot(o,o)/(w*w*(.35+1.1*pow(hash(i+9.),3.))))*(.72+.28*sin(uTime*(1.4+r*20.)+r*90.))*(1.-a)*smoothstep(.0,.26,h);
      g=g*1.73+17.;
    }
    vec3 way=normalize(vec3(.55,.42,.72));
    float band=dot(v,way);
    vec4 n=texture(uNoise,vec2(atan(v.x,v.z)*.4,h*.8)),n2=texture(uNoise,vec2(atan(v.x,v.z)*1.3,h*2.3));
    c+=uRim*how.x*.13*exp(-band*band*22.)*(.25+n.r*n.a*2.4)*(.6+n2.r*.8)*(1.-a)*smoothstep(.02,.4,h);
  }
  // The sun, or the moon with its seas.
  float r=how.y;
  if(r>0.){
    float edge=smoothstep(r+.0016,r-.0016,e);
    vec3 face=disc;
    if(how.z>.5){
      vec3 x=normalize(cross(vec3(0.,1.,0.),uDisc)),y=cross(uDisc,x);
      vec2 q=vec2(dot(v,x),dot(v,y))/r;
      vec4 n=texture(uNoise,q*.16+.37);
      face*=1.-.3*smoothstep(.46,.66,n.r*.7+n.a*.35)-.06*n.g;
      face*=.86+.14*sqrt(max(1.-dot(q,q),0.));
      if(more.x>.5){
        // In a dream there is a ring around it.
        vec2 p=mat2(.9,.42,-.42,.9)*q;p.y*=3.4;
        float l=length(p);
        float ring=smoothstep(1.28,1.4,l)*smoothstep(2.05,1.8,l)*(.55+.45*smoothstep(.2,.8,sin(l*26.)*.5+.5));
        ring*=1.-edge*step(0.,p.y);
        c=mix(c,disc*1.02,ring*.62*(1.-a));
      }
    }
    c=mix(c,face*(how.z>.5?1.06:1.25),edge*(1.-a*.82));
  }
  c=mix(c,over,a*how.w);
  c+=more.y*vec3(.75,.82,1.)*(.25+.75*a);
  gl_FragColor=vec4(soften(c),1.);
${END}
}`;

const BELOW = /* glsl */ `
varying vec3 vAt;
${SKY}${OUT}${LIGHT}
uniform vec3 lit,dim;
uniform float uTime;
float heap(vec2 p){vec4 a=texture(uNoise,p*.0021+uTime*.00035),b=texture(uNoise,p*.0083-uTime*.0005),d=texture(uNoise,p*.031+uTime*.0009);return a.r*.62+b.r*.22+b.a*.14+d.r*.09;}
void main(){
  vec2 p=vAt.xz;
  float far=length(p-cameraPosition.xz);
  float h=heap(p);
  vec2 s=uSun.xz*16.;
  float l=clamp((h-heap(p+s))*3.4+.55,0.,1.);
  vec3 c=mix(dim,lit,l*.75+smoothstep(.42,.75,h)*.35);
  float a=smoothstep(.36,.56,h);
  c=mix(uMid*.8+uLow*.2,c,a);
  c=air(c,vec3(p.x,uHaze.w,p.y));
  gl_FragColor=vec4(soften(c),1.);
${END}
}`;

const FULL = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const V = new Vector3();

export class WorldAir implements Air {
  readonly node = new Group();
  thunder: ((far: number) => void) | null = null;
  private readonly target: WebGLRenderTarget;
  private readonly dome: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly more = new Vector3();
  private birds: Mesh<InstancedBufferGeometry, ShaderMaterial> | null = null;
  private specks: Points<BufferGeometry, ShaderMaterial> | null = null;
  private rain: Mesh<InstancedBufferGeometry, ShaderMaterial> | null = null;
  private bolt: Mesh<BufferGeometry, ShaderMaterial> | null = null;
  private below: Mesh | null = null;
  private strike = { at: 3.5, shown: -9, far: 0 };
  private readonly storm: boolean;

  constructor(sky: Sky, light: WorldLight, beyond: Land['beyond'], water: number | null) {
    const { is, shared, gl, calm } = light;
    this.storm = light.look === 'storm';
    const much = Math.min(1, Math.max(0, this.storm ? 0.95 : sky.clouds * 0.9 + (is.cloud.much - 0.45) * 0.4));
    this.target = this.paint(gl, light, much);
    const color = (lab: Parameters<typeof linear>[0]) => new Vector3(...linear(lab));
    const clouds = { lit: { value: color(is.cloud.lit) }, dim: { value: color(is.cloud.dim) } };
    this.more.set(light.look === 'dream' ? 1 : 0, 0, 0);
    this.dome = new Mesh(
      new SphereGeometry(1, 40, 24),
      new ShaderMaterial({
        side: BackSide,
        depthWrite: false,
        uniforms: {
          ...shared,
          ...clouds,
          clouds: { value: this.target.texture },
          disc: { value: color(is.disc) },
          how: { value: new Vector4(is.stars, (is.wide * Math.PI) / 180, is.dark || light.look === 'dream' ? 1 : 0, this.storm ? 1 : 0.97) },
          more: { value: this.more },
        },
        // As far away as anything can be, whatever the camera thinks.
        vertexShader: 'varying vec3 d;void main(){d=position;mat4 v=viewMatrix;v[3]=vec4(0.,0.,0.,1.);gl_Position=(projectionMatrix*v*vec4(position*10.,1.)).xyww;}',
        fragmentShader: DOME,
      }),
    );
    this.dome.frustumCulled = false;
    // After everything solid, so that only the sky that shows is worked out.
    this.dome.renderOrder = 5;
    this.node.add(this.dome);

    const dream = light.look === 'dream';
    if (!is.dark && !this.storm) this.node.add((this.birds = flock(light, calm)));
    this.node.add((this.specks = specks(light, is.dark && !this.storm ? 'fire' : dream ? 'dream' : 'dust')));
    if (this.storm) {
      this.node.add((this.rain = rain(light)));
      this.bolt = new Mesh(
        new BufferGeometry(),
        new ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, vertexShader: 'attribute float w;varying float u;void main(){u=w;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying float u;uniform float k;void main(){float a=1.-abs(u);gl_FragColor=vec4(vec3(.85,.9,1.)*(a*a*.5+smoothstep(.62,.8,a)*1.6)*k,1.);}' }),
      );
      this.bolt.frustumCulled = false;
      this.bolt.renderOrder = 6;
      this.bolt.visible = false;
      this.node.add(this.bolt);
    }
    if (beyond === 'nothing' && water === null) {
      this.below = new Mesh(new PlaneGeometry(2600, 2600).rotateX(-Math.PI / 2), new ShaderMaterial({ uniforms: { ...shared, ...clouds }, vertexShader: 'varying vec3 vAt;void main(){vec3 p=position+vec3(cameraPosition.x,-46.,cameraPosition.z);vAt=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}', fragmentShader: BELOW, depthWrite: true }));
      this.below.frustumCulled = false;
      this.below.renderOrder = 4;
      this.node.add(this.below);
    }
  }

  private paint(gl: WorldLight['gl'], light: WorldLight, much: number) {
    const t = new WebGLRenderTarget(1280, 400, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter });
    t.texture.wrapS = RepeatWrapping;
    const noise = lumps();
    const m = new ShaderMaterial({ vertexShader: FULL, fragmentShader: CLOUDS, uniforms: { lumps: { value: noise }, sun: { value: light.disc.clone().setY(Math.max(light.disc.y, 0.12)).normalize() }, much: { value: much }, tall: { value: this.storm ? 0.75 : 0.62 } }, depthTest: false, depthWrite: false, blending: NoBlending });
    const quad = new Mesh(new PlaneGeometry(2, 2), m);
    quad.frustumCulled = false;
    const scene = new Scene();
    scene.add(quad);
    const [was, clear] = [gl.getRenderTarget(), gl.autoClear];
    gl.setRenderTarget(t);
    gl.autoClear = true;
    gl.render(scene, new Camera());
    gl.setRenderTarget(was);
    gl.autoClear = clear;
    quad.geometry.dispose();
    m.dispose();
    noise.dispose();
    return t;
  }

  update(t: number, _dt: number, camera: PerspectiveCamera) {
    const size = (this.specks?.material.uniforms.scale.value !== undefined && this.specks) || null;
    if (size) {
      const h = camera.view?.fullHeight ?? (typeof innerHeight === 'number' ? innerHeight * devicePixelRatio : 800);
      size.material.uniforms.scale.value = h / (2 * Math.tan((camera.fov * Math.PI) / 360));
    }
    if (!this.storm) return;
    const s = this.strike;
    if (t > s.at) {
      s.shown = t;
      s.far = 260 + Math.random() * 500;
      s.at = t + 4 + Math.random() * 9;
      if (this.bolt) {
        V.set(0, 0, -1).transformDirection(camera.matrixWorld);
        const a = Math.atan2(V.x, V.z) + (Math.random() - 0.5) * 1.5;
        this.bolt.geometry.dispose();
        this.bolt.geometry = boltOf(camera.position.x + Math.sin(a) * s.far, camera.position.z + Math.cos(a) * s.far, s.far);
      }
      this.thunder?.(s.far);
    }
    const u = t - s.shown;
    // A flash, dark again, and a second one.
    const k = u < 0 || u > 0.75 ? 0 : Math.max(Math.exp(-u * 16), u > 0.16 ? Math.exp(-(u - 0.16) * 7) * 0.8 : 0);
    this.more.y = k * 0.5;
    if (this.bolt) {
      this.bolt.visible = k > 0.02;
      this.bolt.material.uniforms.k.value = k;
    }
  }
  detail(is: Detail) {
    if (this.birds) this.birds.visible = is > 0;
    if (this.specks) this.specks.visible = is > 0;
    if (this.rain) this.rain.geometry.instanceCount = [260, 500, 900, 1200][is];
  }
  drop() {
    this.target.dispose();
    this.node.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      (m.material as ShaderMaterial | undefined)?.dispose();
    });
    this.node.removeFromParent();
  }
}

/** Birds far away, that go round together. */
function flock(light: WorldLight, calm: boolean) {
  const g = new InstancedBufferGeometry();
  // Two wings of two parts, bent, and a body between them.
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0.4, 0, 0, -0.42, 0.52, 0, 0.15, 0.5, 0, -0.06, 1.28, 0, -0.2, -0.52, 0, 0.15, -0.5, 0, -0.06, -1.28, 0, -0.2, 0.09, 0, 0.12, -0.09, 0, 0.12, 0.07, 0, -0.14, -0.07, 0, -0.14, 0.14, 0, -0.5, -0.14, 0, -0.5]), 3));
  g.setIndex([0, 8, 9, 8, 10, 9, 9, 10, 11, 10, 1, 11, 10, 12, 1, 11, 1, 13, 8, 2, 10, 2, 3, 10, 2, 4, 3, 9, 11, 5, 5, 11, 6, 5, 6, 7]);
  const n = 13;
  const next = luck(9);
  g.setAttribute('own', new InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 === 3 ? next() : (next() - 0.5) * 2)), 4));
  g.instanceCount = n;
  const m = new Mesh(
    g,
    new ShaderMaterial({
      uniforms: { ...light.shared, slow: { value: calm ? 0.4 : 1 } },
      side: DoubleSide,
      vertexShader: /* glsl */ `attribute vec4 own;uniform float uTime,slow;varying vec3 vAt;varying float tip;
      void main(){float t=uTime*.045*slow;float a=t+own.x*.13;
      vec3 c=vec3(sin(a)*(70.+own.z*7.),34.+own.y*5.+sin(uTime*.31+own.w*9.)*1.6,cos(a)*(58.+own.z*7.)-30.);
      float f=sin(uTime*(6.5+own.w*2.)+own.w*40.)*smoothstep(-.3,.4,sin(uTime*.37+own.w*20.));
      vec3 p=position*1.05;tip=smoothstep(.75,1.15,abs(position.x));p.y+=abs(p.x)*(f*.72+.12)-step(1.,abs(p.x))*f*.22;
      vec2 d=normalize(vec2(cos(a),-sin(a)));
      vec3 q=vec3(p.x*d.y+p.z*d.x,p.y-p.x*.22,-p.x*d.x+p.z*d.y);
      vAt=c+q;gl_Position=projectionMatrix*viewMatrix*vec4(vAt,1.);}`,
      fragmentShader: `varying vec3 vAt;varying float tip;${SKY}${OUT}${LIGHT}void main(){vec3 n=normalize(cross(dFdx(vAt),dFdy(vAt)));if(dot(n,cameraPosition-vAt)<0.)n=-n;vec3 c=mix(vec3(.86,.85,.82),vec3(.12,.11,.13),tip)*(ambient(n)+uSunCol*max(dot(n,uSun),0.));gl_FragColor=vec4(soften(air(c,vAt)),1.);${END}\n}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}

/** What floats in the air near whoever looks: fireflies at night, dust in the sun, and slow lights in a dream. */
function specks(light: WorldLight, kind: 'fire' | 'dust' | 'dream') {
  const n = { fire: 54, dust: 46, dream: 90 }[kind];
  const next = luck(3);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(Float32Array.from({ length: n * 3 }, () => next()), 3));
  g.setAttribute('own', new BufferAttribute(Float32Array.from({ length: n * 2 }, () => next()), 2));
  const [a, b] = kind === 'fire' ? [lch(0.93, 0.16, 104), lch(0.9, 0.16, 118)] : kind === 'dream' ? [lch(0.96, 0.08, 95), lch(0.88, 0.11, 340)] : [lch(0.98, 0.05, 88), lch(0.98, 0.04, 80)];
  const p = new Points(
    g,
    new ShaderMaterial({
      uniforms: { ...light.shared, scale: { value: 700 }, a: { value: new Vector3(...linear(a)) }, b: { value: new Vector3(...linear(b)) } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `attribute vec2 own;${WIND}uniform float scale;varying vec4 c;uniform vec3 a,b;
      const vec3 BOX=${kind === 'dream' ? 'vec3(34.,15.,34.)' : kind === 'fire' ? 'vec3(26.,3.4,26.)' : 'vec3(15.,6.,15.)'};
      void main(){float t=uTime*${kind === 'fire' ? '.42' : '.2'}+own.x*50.;
      vec3 p=position*BOX+vec3(sin(t*1.3)*.9,sin(t*.9+2.)*.5,cos(t*1.1)*.9)${kind === 'fire' ? '' : `+vec3(uWind.x,${kind === 'dream' ? '.22' : '.05'},uWind.y)*uTime*${kind === 'dream' ? '.35' : '.4'}*(.5+own.y)`};
      // They are the same ones wherever one goes: the box goes along.
      vec3 o=cameraPosition-vec3(BOX.x*.5,${kind === 'fire' ? '3.1' : kind === 'dream' ? '5.' : '2.6'},BOX.z*.5);
      p=o+mod(p-o,BOX);
      vec4 e=viewMatrix*vec4(p,1.);float d=-e.z;
      vec3 q=abs(p-o-BOX*.5)/(BOX*.5);
      float k=smoothstep(1.,.75,max(q.x,q.z))*smoothstep(1.,.7,q.y)*smoothstep(.5,1.8,d);
      k*=${kind === 'fire' ? 'pow(.5+.5*sin(uTime*(1.1+own.y)+own.x*40.),3.)' : kind === 'dream' ? '(.45+.55*pow(.5+.5*sin(uTime*.8+own.x*40.),2.))' : '(.25+.75*pow(.5+.5*sin(uTime*.9+own.x*40.),2.))*.5'};
      c=vec4(mix(a,b,own.y),k);
      gl_PointSize=min(${kind === 'fire' ? '.17' : kind === 'dream' ? '(.1+.3*own.x*own.x)' : '.05'}*scale/max(d,.3),140.);gl_Position=projectionMatrix*e;}`,
      fragmentShader: /* glsl */ `varying vec4 c;void main(){float r=length(gl_PointCoord*2.-1.);float k=max(1.-r,0.);gl_FragColor=vec4(c.rgb*(k*k*${kind === 'dust' ? '.6' : '.42'}+smoothstep(${kind === 'dream' ? '.3,.16' : '.26,.1'},r)*.95)*c.a,1.);}`,
    }),
  );
  p.frustumCulled = false;
  p.renderOrder = 42;
  return p;
}

function rain(light: WorldLight) {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  const next = luck(5);
  g.setAttribute('own', new InstancedBufferAttribute(Float32Array.from({ length: 1200 * 4 }, () => next()), 4));
  g.instanceCount = 1200;
  const m = new Mesh(
    g,
    new ShaderMaterial({
      uniforms: { ...light.shared },
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: /* glsl */ `attribute vec4 own;uniform float uTime;uniform vec4 uWind;varying vec2 q;varying float k;
      const vec3 BOX=vec3(26.,17.,26.);
      void main(){vec3 fall=vec3(uWind.x*3.4*uWind.z,-15.-own.w*4.,uWind.y*3.4*uWind.z);
      vec3 p=own.xyz*BOX+fall*uTime;vec3 o=cameraPosition-BOX*vec3(.5,.42,.5);p=o+mod(p-o,BOX);
      vec3 way=normalize(fall),side=normalize(cross(way,p-cameraPosition));
      float d=distance(p,cameraPosition);
      k=smoothstep(13.,8.,d)*smoothstep(.6,2.,d);q=position.xy;
      p+=way*position.y*(.55+own.w*.4)+side*position.x*(.0075+d*.0011);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: /* glsl */ `varying vec2 q;varying float k;uniform vec3 uAbove,uLow;void main(){float a=(1.-q.x*q.x)*sin(q.y*3.14)*k*.4;gl_FragColor=vec4(uAbove*.8+uLow*.55,a);${END.replace('gl_FragColor.rgb+=grainy(gl_FragCoord.xy)/255.;', '')}\n}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 43;
  return m;
}

/** A line that breaks on its way down, with arms. */
function boltOf(x: number, z: number, far: number): BufferGeometry {
  const p: number[] = [];
  const w: number[] = [];
  const i: number[] = [];
  const way = (ax: number, ay: number, bx: number, by: number, wide: number, n: number) => {
    const side = Math.atan2(x, z) + Math.PI / 2;
    const [sx, sz] = [Math.sin(side), Math.cos(side)];
    let off = 0;
    for (let k = 0; k <= n; k++) {
      const u = k / n;
      off += (Math.random() - 0.5) * far * 0.055 * (k ? 1 : 0);
      const [cx, cy] = [ax + (bx - ax) * u + off, ay + (by - ay) * u];
      for (const s of [-1, 1]) {
        const o = cx + s * wide * (1 - u * 0.6);
        p.push(x + sx * o, cy, z + sz * o);
        w.push(s);
      }
      const q = p.length / 3;
      if (k) i.push(q - 4, q - 3, q - 2, q - 3, q - 1, q - 2);
      if (wide > far * 0.008 && k > 2 && Math.random() < 0.4) way(cx, cy, cx + (Math.random() - 0.5) * far * 0.4, cy - far * 0.18, wide * 0.42, 6);
    }
  };
  way(0, far * 0.62, (Math.random() - 0.5) * far * 0.2, -4, far * 0.011, 13);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('w', new BufferAttribute(new Float32Array(w), 1));
  g.setIndex(i);
  return g;
}

/** The sky of a world, and what is in the air. */
export const makeAir = (sky: Sky, light: WorldLight, beyond: Land['beyond'], water: number | null) => new WorldAir(sky, light, beyond, water);
