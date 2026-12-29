// The place: a pitch of beaten earth between houses, with an imbondeiro and a
// wall where the others sit and watch.
import {
  BackSide,
  BufferGeometry,
  CanvasTexture,
  ClampToEdgeWrapping,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  AdditiveBlending,
  IcosahedronGeometry,
  type Texture,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { lch as pure, mix, type Lab } from '../../sdk/color';
import { hex, paint, type Look } from './look';
import { lerp, merge, random, type Part } from './shape';
import { shared, toon } from './toon';
import { weave } from './letters';
import { decal, LAYER, streetMaterial, streetMesh, type Street } from './street';
import { Painter, PATCH, RepeatWrapping } from './bake';

const M = (x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) =>
  new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Object3D().rotation.set(rx, ry, rz)), new Vector3(sx, sy, sz));

export const NOISE = `float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float f2(vec2 p){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*n2(p);p=mat2(.8,.6,-.6,.8)*p*2.03+7.1;a*=.5;}return r;}`;

/** Sizes everybody needs. The goal line is at z = 0 and the pitch comes towards the eye. */
export const GOAL = { w: 5, h: 2.1, d: 1.7, r: 0.055 };
export const PITCH = { w: 21, l: 34 };
export const WALL = { z: -4.6, h: 1.25 };

export class World {
  readonly group = new Group();
  /** Where the sun is seen, and where its light comes from: a bit higher, or the houses would leave the goal in the dark. */
  readonly sun = new Vector3();
  readonly light = new Vector3();
  readonly seats: { x: number; y: number; z: number; yaw: number }[] = [];
  /** Painted once: the clouds, and the earth with the shadows of what never moves. */
  private clouds = { value: null as Texture | null };
  private earth = { value: null as Texture | null };
  private kept: WebGLRenderTarget[] = [];

  constructor(
    look: Look,
    private street: Street,
    /** How much this phone is asked for, from 0 to 3. */
    private much = 3,
  ) {
    // Low and a little to the left, behind the goal: everyone is drawn by the light behind them.
    this.sun.set(...((look.dark ? [0.1, 0.335, -1] : [-0.115, 0.185, -1]) as [number, number, number])).normalize();
    this.light.set(...((look.dark ? [0.34, 0.8, -0.5] : [-0.3, 0.44, -0.9]) as [number, number, number])).normalize();
    shared.uSun.value.copy(this.sun);
    shared.uAir.value.set(look.dark ? 26 : 27, look.dark ? 130 : 165, look.dark ? 0.7 : 0.78);
    shared.uRim.value.copy(paint(look.rim));
    shared.uHaze.value.copy(paint(look.haze));
    shared.uHot.value.copy(paint(look.dark ? look.haze : look.glow));
    shared.uNight.value = look.dark ? 5 : 0;
    this.sky(look);
    this.ground(look);
    this.town(look, street);
    this.far(look);
    this.bits(look);
  }

  private sky(look: Look) {
    const g = new SphereGeometry(400, 32, 24),
      s = look.sky;
    const m = new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        ...shared,
        clouds: this.clouds,
        top: { value: paint(s.top) },
        mid: { value: paint(s.mid) },
        low: { value: paint(s.low) },
        under: { value: paint(s.under) },
        disc: { value: paint(look.disc) },
        glow: { value: paint(look.glow) },
        dark: { value: look.dark ? 1 : 0 },
        sunAt: { value: this.sun },
        lit: { value: paint(look.dark ? mix(s.mid, s.low, 0.45) : hex('#FFF6EA')) },
        dim: { value: paint(look.dark ? mix(s.top, s.mid, 0.7) : mix(s.mid, s.low, 0.35)) },
      },
      vertexShader:
        'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}',
      fragmentShader:
        `varying vec3 d;uniform vec3 top,mid,low,under,disc,glow,sunAt,lit,dim;uniform float dark,uTime;uniform sampler2D clouds;${NOISE}
        void main(){vec3 v=normalize(d);float h=v.y;vec3 c=mix(low,mid,smoothstep(.0,.24,h));c=mix(c,top,smoothstep(.16,.62,h));c=mix(c,under,smoothstep(.0,-.08,h));
        float s=max(dot(v,sunAt),0.);c+=glow*(pow(s,9.)*.24+pow(s,60.)*.34)*mix(1.,.55,dark);
        vec4 cl=texture2D(clouds,vec2(atan(v.x,-v.z)*.15915494+.5+uTime*.0004,sqrt(clamp(h,0.,.9)/.9)));float a=cl.r*step(0.,h);c=mix(c,mix(dim,lit,cl.g)+glow*pow(s,5.)*.30,a*mix(.82,.6,dark));
        if(dark>.5){vec2 g=vec2(atan(v.x,-v.z),v.y)*92.;vec2 i=floor(g);float r=h2(i);vec2 o=fract(g)-.5-(vec2(h2(i+3.),h2(i+7.))-.5)*.7;c+=step(r,.16)*exp(-dot(o,o)*110.)*(.35+.65*h2(i+5.))*(.75+.25*sin(uTime*2.+r*90.))*(1.-a)*smoothstep(.02,.3,h);}
        float r=mix(.052,.034,dark);float e=acos(clamp(dot(v,sunAt),-1.,1.));float mare=0.;if(dark>.5&&e<r+.004)mare=smoothstep(.45,.7,f2((v.xy-sunAt.xy)*64.+4.))*.16;c=mix(c,disc*(1.-mare),smoothstep(r+.0022,r-.0012,e)*(1.-a*.55));
        gl_FragColor=vec4(c,1.);#include <colorspace_fragment>
        gl_FragColor.rgb+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.;}`.replace('#include', '\n#include'),
    });
    const sky = new Mesh(g, m);
    sky.frustumCulled = false;
    sky.renderOrder = 1; // after what is solid, so that only the sky that shows is worked out
    this.group.add(sky);
    // The light spills over what stands in front of it.
    if (!look.dark) {
      const spill = new Mesh(
        new PlaneGeometry(150, 150),
        new ShaderMaterial({
          transparent: true,
          depthWrite: false,
          depthTest: false,
          blending: AdditiveBlending,
          uniforms: { c: { value: paint(look.glow) } },
          vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: 'varying vec2 u;uniform vec3 c;void main(){float r=length(u);float a=pow(max(1.-r,0.),2.8)*.27;gl_FragColor=vec4(c*a,a);}',
        }),
      );
      spill.position.copy(this.sun).multiplyScalar(170);
      spill.lookAt(0, 0, 20);
      spill.renderOrder = 60;
      spill.name = 'spill';
      this.group.add(spill);
    }
  }

  private ground(look: Look) {
    const g = new PlaneGeometry(150, 130, 1, 1).rotateX(-Math.PI / 2).translate(0, 0, 10);
    const m = toon(
      { color: 0xffffff },
      {
        rim: 0,
        uniforms: {
          earth: this.earth,
          plain: { value: paint(mix(look.earth[0], look.earth[1], 0.4)) },
          grain: { value: this.street.earth },
          bumps: { value: this.street.bumps },
        },
        sunlit: 'still',
        head: `uniform sampler2D earth,grain,bumps;uniform vec3 plain;float still=1.;vec2 rise=vec2(0.);${NOISE}`,
        // Earth that was scanned, at two sizes and turned, so that it is not seen to repeat: beaten where they run, gravel at the sides.
        color: `vec2 p=vAt.xz;vec2 q=vec2(p.x/${(PATCH.x * 2).toFixed(1)}+.5,(p.y-(${PATCH.z0.toFixed(1)}))/${PATCH.z.toFixed(1)});vec4 e=texture2D(earth,q);vec2 o=abs(q-.5);float inn=smoothstep(.5,.47,max(o.x,o.y));
        float far0=clamp(distance(vAt,cameraPosition)/34.,0.,1.);
        still=mix(1.,1.-e.a,inn);
        vec2 p1=p*.29,p2=mat2(.8,.6,-.6,.8)*p*.117+.31;
        vec3 a=texture2D(grain,p1).rgb,b=texture2D(grain,p2).rgb;
        float beaten=a.r*a.r*b.r*b.r*9.,loose=mix(a.g*a.g,b.g*b.g,.4)*3.;
        float out0=smoothstep(8.6,12.4,abs(p.x)+n2(p*.7)*2.4)+smoothstep(-1.4,-3.4,p.y+n2(p*.9)*1.4);
        float rough=clamp(out0+smoothstep(.55,.75,n2(p*.31+4.)*.8+n2(p*1.9)*.25)*.55,0.,1.);
        float d=mix(beaten,loose,rough);
        diffuseColor.rgb=mix(plain,e.rgb*e.rgb,inn)*mix(1.,clamp(d,.25,2.2),.78-.30*far0)*(1.+(n2(p*23.)-.5)*.10*(1.-far0));
        vec3 r1=texture2D(bumps,p1).rgb*2.-1.,r2=texture2D(bumps,p2).rgb*2.-1.;
        rise=mix(r1.xy+r2.xy*.8,vec2(r1.z,r2.z)*1.1,rough)*(1.-far0*.6);`,
        bend: `normal=normalize((viewMatrix*vec4(normalize(vec3(rise.x*.75,1.,rise.y*.75)),0.)).xyz);`,
      },
    );
    const f = new Mesh(g, m);
    f.receiveShadow = true;
    f.name = 'ground';
    this.group.add(f);
  }

  /** Paints what never changes. */
  bake(gl: WebGLRenderer, look: Look) {
    const p = new Painter(gl),
      [ea, eb, ec] = look.earth.map(paint),
      sky = p.target(2048, 512),
      // The light on flat ground, out of what comes with the street.
      tall = this.light.y,
      side = this.much < 2 ? 1024 : 2048,
      earth = p.target(side, side, true);
    sky.texture.wrapS = RepeatWrapping;
    // Clouds are drawn by hand: long, few, lit from below by the low sun.
    p.paint(
      sky,
      `varying vec2 u;uniform vec3 sunAt;${NOISE}void main(){float h=.9*u.y*u.y,az=(u.x-.5)*6.2831853,c=sqrt(1.-h*h);vec3 v=vec3(sin(az)*c,h,-cos(az)*c);
      vec2 q=v.xz/max(h+.16,.05);float k=f2(q*vec2(.62,1.7)+vec2(0.,3.));float k2=f2(q*vec2(1.5,4.4)+vec2(0.,9.));float a=smoothstep(.50,.72,k*.74+k2*.30)*smoothstep(.03,.16,h)*(1.-smoothstep(.5,.85,h));
      float l=clamp((k-f2(q*vec2(.62,1.7)+vec2(0.,3.)+vec2(sunAt.x,-.6)*.17))*4.2+.55,0.,1.);gl_FragColor=vec4(a,l,0.,1.);}`,
      { sunAt: { value: this.sun } },
    );
    p.paint(
      earth,
      `varying vec2 u;uniform vec3 ea,eb,ec,ch;uniform sampler2D dark;uniform float tall;${NOISE}
      float line(float d,float w,vec2 p){float e=.022;return smoothstep(w+e,w-e*.4,abs(d+(n2(p*3.1)-.5)*.05))*smoothstep(.18,.62,n2(p*1.7+5.)*.6+n2(p*9.)*.45);}
      void main(){vec2 p=vec2((u.x-.5)*${(PATCH.x * 2).toFixed(1)},${PATCH.z0.toFixed(1)}+u.y*${PATCH.z.toFixed(1)});float n=f2(p*.23+2.),n1=f2(p*1.3);
        vec3 e=mix(ea,eb,smoothstep(.38,.72,n));e=mix(e,ec,smoothstep(.46,.78,n1)*.62);
        // Worn pale where they run most: in front of the goal and down the middle.
        float worn=exp(-pow(p.x/5.5,2.))*exp(-pow((p.y-3.)/6.,2.))+.55*exp(-pow(p.x/7.,2.))*smoothstep(-2.,8.,p.y);e=mix(e,ec*1.05,worn*.42*(.55+.7*n1));
        // Marks of feet and of a bicycle that crossed it.
        float tr=min(abs(p.x-6.+sin(p.y*.21)*1.6),abs(p.x-6.55+sin(p.y*.21+.12)*1.6));e*=1.-.15*smoothstep(.07,.02,tr)*smoothstep(.3,.6,n2(vec2(p.y*7.,1.)));vec2 fp=floor(p*2.6);vec2 fo=fract(p*2.6)-.5-(vec2(h2(fp+1.),h2(fp+8.))-.5)*.6;float fa=h2(fp+4.)*6.28;fo=mat2(cos(fa),-sin(fa),sin(fa),cos(fa))*fo;e*=1.-.09*step(.72,h2(fp))*smoothstep(1.,.5,length(fo*vec2(9.,4.2)));
        float W=${(PITCH.w / 2).toFixed(1)},L=${PITCH.l.toFixed(1)};float in0=step(abs(p.x),W+.06)*step(-.06,p.y);
        float k=line(p.y,.05,p)*step(abs(p.x),W);k=max(k,line(abs(p.x)-W,.05,p)*step(0.,p.y));
        float bx=max(abs(p.x)-5.6,p.y-5.4);k=max(k,line(bx,.05,p)*step(0.,p.y));k=max(k,line(length(p-vec2(0.,L*.62))-3.1,.05,p));k=max(k,line(p.y-L*.62,.05,p)*step(abs(p.x),W));k=max(k,smoothstep(.13,.08,length(p-vec2(0.,8.2)))*.8);
        vec3 li=texture2D(dark,u).rgb;li*=li;e=mix(e,ch,k*.74*in0);e*=mix(.5,1.,clamp(li.r*1.42,0.,1.));gl_FragColor=vec4(sqrt(clamp(e,0.,1.)),1.-clamp(${look.dark ? 'li.b' : 'li.g'}/tall,0.,1.));}`,
      { ea: { value: ea }, eb: { value: eb }, ec: { value: ec }, ch: { value: paint(look.chalk) }, dark: { value: this.street.shade }, tall: { value: tall } },
    );
    this.clouds.value = sky.texture;
    this.earth.value = earth.texture;
    this.kept = [sky, earth];
    p.done(this.kept);
    // It was only needed for that. For another theme it goes up again by itself.
    this.street.shade.dispose();
  }
  gone() {
    for (const t of this.kept) t.dispose();
  }

  /** Houses, wall, van, tyres and the imbondeiro: they were modelled (blender/town.py). What is here is what shines, and the paint on the wall. */
  private town(look: Look, street: Street) {
    const made = streetMaterial(street, look, this.light);
    this.group.add(streetMesh(street, look, made));
    const gold: Part[] = [],
      s = 0.052,
      W = 25,
      name = weave('TRUMUNO'),
      cell = 0.074,
      nx = -8.75,
      z = WALL.z + 0.136;
    // The name of the game is painted under those who sit there; the diamonds go on after it.
    for (const c of name.cells)
      gold.push({ g: new PlaneGeometry(c.w * cell + 0.004, cell + 0.004), m: M(nx + (c.x + c.w / 2) * cell, 1.0 - (c.y + 0.5) * cell, z) });
    for (let i = 0; i < 36; i++)
      for (let j = -3; j <= 3; j++) {
        const n = 3 - Math.abs(j),
          x = -W / 2 + 0.5 + i * 0.69 + j * s;
        if (x > nx - 0.45 && x < nx + name.w * cell + 0.4) continue;
        gold.push({ g: new PlaneGeometry(s * 1.02, (2 * n + 1) * s), m: M(x, 0.72, z) });
      }
    const sign = new Mesh(decal(merge(gold, false), look.gold, LAYER.plaster), made);
    this.group.add(sign);
    for (const [x, yaw] of [
      [-8.2, 0.12],
      [-7.35, -0.1],
      [-5.3, 0.05],
      [5.1, -0.12],
      [6.0, 0.06],
      [7.9, -0.2],
    ] as const)
      this.seats.push({ x, y: WALL.h + 0.07, z: WALL.z + 0.02, yaw });
    if (look.dark) this.lamps();
    this.washing(look, (l) => paint(look.dark ? mix(l, pure(0.2, 0.05, look.hue), 0.42) : l));
  }

  /** What shines at night: the lamps, and the windows of who is at home. */
  private lamps() {
    const r = random(4);
    for (const [x, z, w, d, ry] of [
      [-10.6, -10.6, 7, 4.6, 0.07],
      [-3.1, -11.7, 6.6, 4.6, -0.03],
      [16.8, -12.8, 7.2, 5, -0.12],
      [-15.6, 1.5, 7, 4.6, 1.52],
      [16.2, 9.6, 7.4, 4.6, -1.55],
      [16.4, 19.2, 7.4, 4.6, -1.6],
    ]) {
      const m = new Mesh(new PlaneGeometry(1.12, 0.96), new MeshBasicMaterial({ color: paint(mix(hex('#FFC861'), hex('#FF9D4D'), r())) }));
      m.applyMatrix4(M(x, 0, z, ry).multiply(M(w * 0.2, 1.6, d / 2 - 0.17)));
      this.group.add(m);
    }
    for (const [x, z] of [
      [-6.1, -5.5],
      [6.4, -5.7],
      [-12.3, 14.5],
      [12.4, 15.2],
    ]) {
      const s = x < 0 ? 1 : -1;
      const at = new Vector3(x + s * 1.25, 6.26, z),
        bulb = new Mesh(new SphereGeometry(0.15, 14, 10), new MeshBasicMaterial({ color: paint(pure(0.98, 0.06, 88)) }));
      bulb.position.copy(at);
      this.group.add(bulb);
      const cone = new Mesh(
        new ConeGeometry(3.6, 6.4, 28, 1, true).translate(0, -3.2, 0),
        new ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          blending: AdditiveBlending,
          uniforms: { c: { value: paint(pure(0.9, 0.09, 84)) } },
          vertexShader:
            'varying float y;varying vec3 n,v;void main(){y=-position.y/6.4;vec4 e=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-e.xyz;gl_Position=projectionMatrix*e;}',
          fragmentShader:
            'varying float y;varying vec3 n,v;uniform vec3 c;void main(){float f=pow(abs(dot(normalize(n),normalize(v))),1.6);float a=f*pow(1.-y,1.7)*.30;gl_FragColor=vec4(c*a,a);}',
        }),
      );
      cone.position.copy(at);
      cone.renderOrder = 40;
      this.group.add(cone);
      const halo = new Mesh(new PlaneGeometry(4.6, 4.6), glowing(paint(pure(0.92, 0.1, 84)), 0.75));
      halo.position.copy(at);
      halo.name = 'halo';
      halo.renderOrder = 41;
      this.group.add(halo);
    }
  }

  /** Clothes drying: they say which way the wind blows. What each one is, is cut out of a square: shirts, shorts, and printed cloth. */
  private washing(look: Look, tone: (l: Lab) => Color) {
    const line = (x0: number, z0: number, x1: number, z1: number, y: number) => {
      const cs = [look.paper, look.gold, look.main, pure(0.7, 0.13, 25), pure(0.75, 0.09, 200)],
        r = random(Math.round(x0 * 7 + z0 * 3 + 50)),
        L = Math.hypot(x1 - x0, z1 - z0),
        parts: Part[] = [],
        what: number[] = [],
        yaw = Math.atan2(-(z1 - z0), x1 - x0),
        sag = (u: number) => y - 0.28 * 4 * u * (1 - u) * 0.6;
      for (let at = 0.4, k = 0; at < L - 0.7; k++) {
        const kind = [0, 2, 0, 1, 2, 0, 1][(k + Math.round(Math.abs(x0))) % 7],
          w = [0.74, 0.5, 1.02][kind],
          h = [0.72, 0.5, 0.95][kind],
          u = (at + w / 2) / L,
          g = new PlaneGeometry(w, h, 14, 12).translate(0, -h / 2, 0),
          p = g.getAttribute('position'),
          f0 = r() * 6;
        // It hangs from two pegs, and falls in folds.
        for (let i = 0; i < p.count; i++) {
          const a = p.getX(i) / w,
            d = -p.getY(i) / h;
          p.setZ(i, Math.sin(a * 17 + f0) * 0.022 * (0.35 + d) + Math.sin(a * 7 + f0 * 2 + d * 2) * 0.03 * d);
          p.setY(i, p.getY(i) - Math.cos(a * Math.PI) * 0.035 * (1 - d));
        }
        g.computeVertexNormals();
        parts.push({ g, m: M(lerp(x0, x1, u), sag(u), lerp(z0, z1, u), yaw), c: tone(cs[Math.floor(r() * cs.length)]) });
        what.push(...new Array((g.index ? g.index.count : p.count) as number).fill(kind));
        at += w + 0.14;
      }
      const g = merge(parts),
        n = g.getAttribute('position').count,
        uv = new Float32Array(n * 3),
        q = new PlaneGeometry(1, 1, 14, 12),
        qu = q.toNonIndexed().getAttribute('uv');
      for (let i = 0; i < n; i++) uv.set([qu.getX(i % qu.count), qu.getY(i % qu.count), what[i] ?? 0], i * 3);
      g.setAttribute('cut', new BufferAttribute(uv, 3));
      const m = new Mesh(
        g,
        toon(
          { vertexColors: true, side: DoubleSide },
          {
            rim: 0.25,
            uniforms: { ink: { value: tone(look.ink) }, gold: { value: tone(look.gold) }, pale: { value: tone(look.paper) } },
            vertexHead: 'attribute vec3 cut;varying vec3 vCut;',
            vertex: `vCut=cut;float fall=max(0.,${y.toFixed(2)}-position.y);transformed.z+=sin(uTime*2.1+position.x*2.2)*.09*fall+.10*fall;transformed.x+=sin(uTime*1.7+position.z*2.2)*.06*fall;`,
            head: 'varying vec3 vCut;uniform vec3 ink,gold,pale;',
            color: `vec2 u=vCut.xy;float a=abs(u.x-.5);
              if(vCut.z<.5){
                // Hung by its hem, as a shirt is: the sleeves are below.
                float v=1.-u.y;float body=step(a,.30);float arm=step(v,.98)*step(.62+max(0.,a-.30)*.25,v)*step(v,.95-max(0.,.0));
                float neck=step(length(vec2(a,(v-1.)*.8)),.12);
                if(max(body,arm*step(a,.5)*step(.60+(.5-a)*.6,v))<.5||neck>.5)discard;
                float rib=step(length(vec2(a,(v-1.)*.8)),.16)+step(.455,a);diffuseColor.rgb=mix(diffuseColor.rgb,ink,min(rib,1.)*.7);
              }else if(vCut.z<1.5){
                float v=1.-u.y;if(v>.42&&a<.02+(v-.42)*.10)discard;if(a>.40+v*.10)discard;
                diffuseColor.rgb=mix(diffuseColor.rgb,pale,step(.33+v*.10,a)*.85);diffuseColor.rgb*=1.-.25*step(v,.09);
              }else{
                // Printed cloth: a border, and rings that go round one another.
                float e=min(min(u.x,1.-u.x),min(u.y,1.-u.y));vec2 g2=fract(u*vec2(5.,4.7))-.5;float d=length(g2);
                vec3 c2=mix(diffuseColor.rgb,gold,step(d,.40)*step(.31,d));c2=mix(c2,ink,step(d,.22)*step(.12,d));c2=mix(c2,pale,step(d,.07));
                c2=mix(c2,ink,step(e,.075));c2=mix(c2,gold,step(e,.06)*step(.5,fract((u.x+u.y)*14.)));diffuseColor.rgb=c2;
              }`,
          },
        ),
      );
      this.group.add(m);
      // The line itself.
      const N = 12,
        rope: Part[] = [];
      for (let i = 0; i < N; i++) {
        const a = new Vector3(lerp(x0, x1, i / N), sag(i / N), lerp(z0, z1, i / N)),
          b = new Vector3(lerp(x0, x1, (i + 1) / N), sag((i + 1) / N), lerp(z0, z1, (i + 1) / N)),
          d = b.clone().sub(a),
          len = d.length();
        rope.push({ g: new CylinderGeometry(0.006, 0.006, len, 3), m: new Matrix4().compose(a.add(b).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), new Vector3(1, 1, 1)), c: tone(look.paper) });
      }
      this.group.add(new Mesh(merge(rope), toon({ vertexColors: true }, { rim: 0.2 })));
    };
    line(-12.1, 5.4, -12.1, 9.6, 2.5);
    line(-7.4, -8.2, -0.6, -8.4, 2.55);
  }

  /** What is far away: roofs, trees and hills, each paler than the last. */
  private far(look: Look) {
    const r = random(23);
    for (const [z, h, t, kind] of [
      [-34, 5.4, 0.42, 0],
      [-62, 9.5, 0.62, 1],
      [-105, 15, 0.8, 2],
    ] as const) {
      const pts: number[] = [],
        idx: number[] = [],
        W = 260,
        c = paint(mix(look.dark ? mix(look.ink, look.main, 0.2) : mix(look.main, pure(0.45, 0.1, 30), 0.45), look.haze, t));
      const tri = (...v: number[]) => {
        const n = pts.length / 3;
        pts.push(...v);
        idx.push(n, n + 1, n + 2);
      };
      const rect = (x: number, y: number, w: number, hh: number) => {
        tri(x, y, 0, x + w, y, 0, x + w, y + hh, 0);
        tri(x, y, 0, x + w, y + hh, 0, x, y + hh, 0);
      };
      if (kind === 2)
        for (let x = -W / 2; x < W / 2; x += 3) {
          const y = (q: number) => h * (0.45 + 0.3 * Math.sin(q / 23 + 1) + 0.16 * Math.sin(q / 9));
          tri(x, -4, 0, x + 3, -4, 0, x + 3, y(x + 3), 0);
          tri(x, -4, 0, x + 3, y(x + 3), 0, x, y(x), 0);
        }
      else
        for (let x = -W / 2; x < W / 2;) {
          const w = 3 + r() * 5,
            y = h * (0.4 + r() * 0.42);
          rect(x, -3, w + 0.05, y + 3);
          const q = r();
          if (q < 0.25) {
            rect(x + w * 0.3, y, 0.12, 1.1);
            rect(x + w * 0.3 + 1.1, y, 0.12, 1.1);
            rect(x + w * 0.3 - 0.1, y + 1.1, 1.4, 1.1);
          } else if (q < 0.5) {
            rect(x + w * 0.5, y, 0.09, 2.6);
            for (let i = 0; i < 4; i++) rect(x + w * 0.5 - 0.6 + i * 0.1, y + 2.5 - i * 0.3, 1.2 - i * 0.2, 0.07);
          }
          x += w;
        }
      if (kind === 1)
        for (const x of [-52, -19, 21, 44]) {
          // imbondeiros on the skyline
          const k = 10 + r() * 5,
            puff = (cx: number, cy: number, w: number, hh: number) => {
              for (let i = 0; i < 18; i++) {
                const a = (i / 18) * 6.283,
                  b = ((i + 1) / 18) * 6.283;
                tri(cx, cy, 0, cx + Math.cos(a) * w, cy + Math.sin(a) * hh, 0, cx + Math.cos(b) * w, cy + Math.sin(b) * hh, 0);
              }
            };
          const bough = (x0: number, y0: number, x1: number, y1: number, w0: number, w1: number) => {
            const d = Math.hypot(x1 - x0, y1 - y0),
              nx = -(y1 - y0) / d,
              ny = (x1 - x0) / d;
            tri(x0 - nx * w0, y0 - ny * w0, 0, x0 + nx * w0, y0 + ny * w0, 0, x1 + nx * w1, y1 + ny * w1, 0);
            tri(x0 - nx * w0, y0 - ny * w0, 0, x1 + nx * w1, y1 + ny * w1, 0, x1 - nx * w1, y1 - ny * w1, 0);
          };
          bough(x, -2, x, k * 0.56, k * 0.15, k * 0.1);
          for (let i = 0; i < 7; i++) {
            const a = 0.5 + (i / 6) * 2.14,
              ex = x + Math.cos(a) * k * 0.48,
              ey = k * 0.56 + Math.sin(a) * k * 0.3;
            bough(x + Math.cos(a) * k * 0.05, k * 0.5, ex, ey, k * 0.045, k * 0.015);
            puff(ex, ey + k * 0.02, k * (0.13 + r() * 0.05), k * (0.05 + r() * 0.025));
            puff(ex + (r() - 0.5) * k * 0.16, ey + k * 0.055, k * 0.1, k * 0.045);
          }
        }
      const g = new BufferGeometry(),
        // Dust and smoke lie low: each row is paler where it stands.
        low = paint(mix(look.haze, look.dark ? look.main : look.glow, look.dark ? 0.12 : 0.1)),
        cs: number[] = [],
        q = new Color();
      for (let i = 0; i < pts.length; i += 3) {
        q.copy(c).lerp(low, 0.62 * Math.max(0, 1 - Math.max(0, pts[i + 1]) / (h * 0.8)));
        cs.push(q.r, q.g, q.b);
      }
      g.setAttribute('position', attr(pts));
      g.setAttribute('color', attr(cs));
      g.setIndex(idx);
      const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
      m.position.z = z;
      this.group.add(m);
    }
  }

  private bits(look: Look) {
    const r = random(9),
      o = new Object3D(),
      few = this.much < 2,
      [stones, tufts] = few ? [150, 230] : [240, 420],
      stone = new InstancedMesh(pebble(few ? 0 : 1), toon({ color: 0xffffff }, { rim: 0.12 }), stones),
      tuft = new InstancedMesh(
        blades(),
        toon({ color: 0xffffff, vertexColors: true, side: DoubleSide }, { rim: 0.1, vertex: 'transformed.xz+=vec2(sin(uTime*2.+instanceMatrix[3].x*3.),cos(uTime*1.6+instanceMatrix[3].z*2.)*.6)*.16*position.y*position.y;' }),
        tufts,
      );
    for (let i = 0; i < stones; i++) {
      const x = (r() - 0.5) * 26,
        z = -3.5 + r() * 34;
      o.position.set(x, 0.01, z);
      o.rotation.set(r() * 6, r() * 6, 0);
      o.scale.setScalar(0.3 + r() * r() * 1.5);
      o.updateMatrix();
      stone.setMatrixAt(i, o.matrix);
      stone.setColorAt(i, paint(mix(look.earth[Math.floor(r() * 3)], look.paper, r() * 0.25)));
    }
    for (let i = 0; i < tufts; i++) {
      const side = i % 3,
        x = side < 2 ? (side ? 1 : -1) * (PITCH.w / 2 + 0.6 + r() * 2.6) : (r() - 0.5) * 24,
        z = side < 2 ? -3 + r() * 30 : WALL.z + 0.3 + r() * 0.5;
      o.position.set(x, 0, z);
      o.rotation.set(0, r() * 6, 0);
      o.scale.setScalar(0.45 + r() * r() * 1.25);
      o.updateMatrix();
      tuft.setMatrixAt(i, o.matrix);
      tuft.setColorAt(i, paint(mix(pure(look.dark ? 0.34 : 0.55, 0.095, 105), pure(look.dark ? 0.42 : 0.68, 0.09, 82), r())));
    }
    stone.receiveShadow = tuft.receiveShadow = true;
    this.group.add(stone, tuft);
  }

  tick(t: number, eye: Object3D) {
    shared.uTime.value = t;
    for (const c of this.group.children) if (c.name === 'halo') c.quaternion.copy(eye.quaternion);
  }
}

/** A tuft of dry grass: blades that bend outwards, dark where they come out of the earth. */
function blades() {
  const r = random(77),
    pos: number[] = [],
    col: number[] = [],
    nor: number[] = [];
  for (let k = 0; k < 11; k++) {
    const a = r() * 6.283,
      tall = 0.16 + r() * 0.26,
      out = 0.05 + r() * 0.17,
      w = 0.006 + r() * 0.006,
      c = Math.cos(a),
      s = Math.sin(a),
      x0 = c * r() * 0.05,
      z0 = s * r() * 0.05;
    const at = (t: number, side: number) => {
      const o = out * t * t,
        half = w * (1 - t * t) * side;
      pos.push(x0 + c * o - s * half, tall * (t - 0.18 * t * t * (out * 5)), z0 + s * o + c * half);
      const v = 0.45 + 0.65 * t;
      col.push(v, v, v * (1 - 0.1 * t));
      nor.push(c * 0.5, 0.86, s * 0.5);
    };
    for (let i = 0; i < 3; i++) {
      const [t, u] = [i / 3, (i + 1) / 3];
      for (const [q, sd] of [
        [t, -1],
        [t, 1],
        [u, 1],
        [t, -1],
        [u, 1],
        [u, -1],
      ])
        at(q, sd);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', attr(pos));
  g.setAttribute('color', attr(col));
  g.setAttribute('normal', attr(nor));
  return g;
}
/** A stone that no hammer made: round here, flat there. */
function pebble(fine: number) {
  const g = new IcosahedronGeometry(0.05, fine),
    p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i) * 20, p.getY(i) * 20, p.getZ(i) * 20],
      k = 1 + 0.16 * Math.sin(x * 2.1 + 1) * Math.cos(z * 2.4) + 0.12 * Math.sin(y * 3.3 + x * 1.7);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.66, p.getZ(i) * k * 0.86);
  }
  g.computeVertexNormals();
  return g;
}

import { BufferAttribute } from 'three';
const attr = (v: number[]) => new BufferAttribute(new Float32Array(v), 3);

/** A round light that adds itself to what is behind. */
export const glowing = (c: Color, a: number) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { c: { value: c }, a: { value: a } },
    vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 u;uniform vec3 c;uniform float a;void main(){float r=length(u);float k=(pow(max(1.-r,0.),3.)*.7+exp(-r*r*26.)*.6)*a;gl_FragColor=vec4(c*k,k);}',
  });

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new CanvasTexture(c);
  if (color) t.colorSpace = SRGBColorSpace;
  t.minFilter = LinearMipmapLinearFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.anisotropy = 4;
  return t;
}
