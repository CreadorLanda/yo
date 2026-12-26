// The place: a pitch of beaten earth between houses, with an imbondeiro and a
// wall where the others sit and watch.
import {
  BackSide,
  BoxGeometry,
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
  TorusGeometry,
  Vector3,
  AdditiveBlending,
  IcosahedronGeometry,
  type Texture,
  type WebGLRenderer,
  type WebGLRenderTarget,
} from 'three';
import { lch as pure, mix, type Lab } from '../../sdk/color';
import { hex, paint, type Look } from './look';
import { lerp, limb, loft, merge, random, smooth, type Part } from './shape';
import { shared, toon } from './toon';
import { weave } from './letters';
import { Painter, PATCH, RepeatWrapping } from './bake';

const M = (x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) =>
  new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Object3D().rotation.set(rx, ry, rz)), new Vector3(sx, sy, sz));
/** Red dust climbs up the walls. */
const dusty =
  (floor: number, tall = 0.7, low = 0.72) =>
  (p: Vector3) =>
    low + (1 - low) * smooth(floor, floor + tall, p.y);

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
  private still: Object3D[] = [];

  constructor(look: Look) {
    // Low and a little to the left, behind the goal: everyone is drawn by the light behind them.
    this.sun.set(...((look.dark ? [0.1, 0.335, -1] : [-0.115, 0.185, -1]) as [number, number, number])).normalize();
    this.light.set(...((look.dark ? [0.34, 0.8, -0.5] : [-0.3, 0.44, -0.9]) as [number, number, number])).normalize();
    shared.uSun.value.copy(this.sun);
    shared.uAir.value.set(look.dark ? 26 : 25, look.dark ? 130 : 120, look.dark ? 0.7 : 0.8);
    shared.uRim.value.copy(paint(look.rim));
    shared.uHaze.value.copy(paint(look.haze));
    shared.uHot.value.copy(paint(look.dark ? look.haze : look.glow));
    this.sky(look);
    this.ground(look);
    this.town(look);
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
        uniforms: { earth: this.earth, plain: { value: paint(mix(look.earth[0], look.earth[1], 0.4)) } },
        sunlit: 'still',
        head: `uniform sampler2D earth;uniform vec3 plain;float still=1.;${NOISE}`,
        color: `vec2 p=vAt.xz;vec2 q=vec2(p.x/${(PATCH.x * 2).toFixed(1)}+.5,(p.y-(${PATCH.z0.toFixed(1)}))/${PATCH.z.toFixed(1)});vec4 e=texture2D(earth,q);vec2 o=abs(q-.5);float inn=smoothstep(.5,.47,max(o.x,o.y));float gone0=clamp(distance(vAt,cameraPosition)/26.,0.,1.);
        still=mix(1.,1.-e.a,inn);diffuseColor.rgb=mix(plain,e.rgb*e.rgb,inn)*(1.+((n2(p*13.)-.5)*.13+(n2(p*41.)-.5)*.12)*(1.-gone0*.8));`,
      },
    );
    const f = new Mesh(g, m);
    f.receiveShadow = true;
    f.name = 'ground';
    this.group.add(f);
  }

  /** Paints what never changes. `more` are other still things that throw a shadow. */
  bake(gl: WebGLRenderer, look: Look, more: Object3D[]) {
    const p = new Painter(gl),
      [ea, eb, ec] = look.earth.map(paint),
      sky = p.target(2048, 512),
      dark = p.shadow([...this.still, ...more], this.light),
      earth = p.target(2048, 2048, true);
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
      `varying vec2 u;uniform vec3 ea,eb,ec,ch;uniform sampler2D dark;${NOISE}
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
        e=mix(e,ch,k*.72*in0);gl_FragColor=vec4(sqrt(clamp(e,0.,1.)),texture2D(dark,u).r);}`,
      { ea: { value: ea }, eb: { value: eb }, ec: { value: ec }, ch: { value: paint(look.chalk) }, dark: { value: dark.texture } },
    );
    this.clouds.value = sky.texture;
    this.earth.value = earth.texture;
    this.kept = [sky, earth];
    p.done(this.kept);
  }
  gone() {
    for (const t of this.kept) t.dispose();
  }

  private town(look: Look) {
    const r = random(11),
      solid: Part[] = [],
      lit: Part[] = [],
      P = paint,
      tone = (l: Lab) => P(look.dark ? mix(l, pure(0.2, 0.05, look.hue), 0.42) : l);
    const walls = [
      pure(0.86, 0.075, 85),
      pure(0.72, 0.1, 230),
      pure(0.76, 0.12, 25),
      pure(0.84, 0.05, 160),
      pure(0.9, 0.025, 80),
      pure(0.74, 0.1, 300),
    ].map(tone);
    const wood = tone(pure(0.42, 0.06, 50)),
      zinc = tone(pure(0.66, 0.02, 250)),
      rust = tone(pure(0.52, 0.1, 42)),
      dark = tone(pure(0.25, 0.04, look.hue)),
      pale = tone(pure(0.94, 0.02, 80)),
      concrete = tone(pure(0.72, 0.02, 70));
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: Color, ry = 0, shade?: Part['shade']) =>
      solid.push({ g: new BoxGeometry(w, h, d, 1, 3, 1), m: M(x, y + h / 2, z, ry), c, shade });
    const house = (x: number, z: number, w: number, h: number, d: number, ry: number, c: Color, kind: number) => {
      const m = M(x, 0, z, ry),
        put = (g: BufferGeometry, lm: Matrix4, col: Color, shade?: Part['shade']) => solid.push({ g, m: m.clone().multiply(lm), c: col, shade });
      const B = (bx: number, by: number, bz: number, bw: number, bh: number, bd: number, col: Color, shade?: Part['shade']) =>
        put(new BoxGeometry(bw, bh, bd, 1, 3, 1), M(bx, by + bh / 2, bz), col, shade);
      B(0, 0, 0, w, h, d, c, dusty(0, 0.9, 0.66));
      B(0, 0, d / 2 + 0.03, w + 0.04, 0.34, 0.08, tone(mix(look.main, pure(0.4, 0.08, 40), 0.55)));
      // A door with its curtain, a window with bars.
      const dx = -w * 0.24,
        wx = w * 0.2;
      B(dx, 0, d / 2 + 0.03, 1.02, 2.12, 0.06, wood);
      B(dx, 0.02, d / 2 + 0.06, 0.82, 1.98, 0.05, dark);
      B(dx + 0.12, 0.25, d / 2 + 0.09, 0.56, 1.72, 0.02, tone(kind % 2 ? look.gold : look.main));
      B(wx, 1.08, d / 2 + 0.03, 1.22, 1.06, 0.06, pale);
      if (look.dark && kind !== 2)
        lit.push({
          g: new PlaneGeometry(1.04, 0.9),
          m: m.clone().multiply(M(wx, 1.61, d / 2 + 0.085)),
          c: P(mix(hex('#FFC861'), hex('#FF9D4D'), r())),
        });
      else B(wx, 1.16, d / 2 + 0.06, 1.04, 0.9, 0.04, dark);
      for (let i = 0; i < 4; i++) B(wx - 0.39 + i * 0.26, 1.16, d / 2 + 0.09, 0.028, 0.9, 0.028, pale);
      // Sheets of zinc, held down by stones.
      const tilt = 0.13;
      for (let i = 0; i < Math.round(w / 0.5); i++)
        put(
          new BoxGeometry(0.47, 0.05, d + 0.9),
          M(-w / 2 + 0.25 + i * 0.5, h + 0.2 + (i % 2) * 0.022, 0.05, 0, 1, 1, 1, tilt),
          i % 5 === 3 ? rust : zinc,
          () => 0.9 + 0.1 * (i % 2),
        );
      for (let i = 0; i < 3; i++)
        put(new IcosahedronGeometry(0.13 + r() * 0.06, 0), M((r() - 0.5) * w * 0.8, h + 0.34, (r() - 0.5) * d * 0.5, r() * 3), concrete);
      if (kind === 0 || kind === 3) {
        // the water tank on its stand
        for (const [lx, lz] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          put(new CylinderGeometry(0.03, 0.03, 0.8, 5), M(w * 0.26 + lx * 0.35, h + 0.62, lz * 0.35), zinc);
        put(
          new CylinderGeometry(0.56, 0.6, 1.05, 14),
          M(w * 0.26, h + 1.52, 0),
          tone(kind ? pure(0.3, 0.03, 260) : pure(0.6, 0.13, 245)),
          dusty(h, 2, 0.8),
        );
        put(new CylinderGeometry(0.16, 0.5, 0.16, 14), M(w * 0.26, h + 2.12, 0), tone(kind ? pure(0.3, 0.03, 260) : pure(0.6, 0.13, 245)));
      } else {
        put(new CylinderGeometry(0.018, 0.018, 2.2, 4), M(-w * 0.32, h + 1.2, 0), zinc);
        for (let i = 0; i < 5; i++) put(new BoxGeometry(0.9 - i * 0.14, 0.02, 0.02), M(-w * 0.32, h + 2.2 - i * 0.16, 0), zinc);
      }
    };
    house(-10.6, -10.6, 7, 3, 4.6, 0.07, walls[1], 0);
    house(-3.1, -11.7, 6.6, 3.3, 4.6, -0.03, walls[0], 1);
    house(4.1, -11.1, 5.6, 2.9, 4.4, 0.04, walls[2], 2);
    house(16.8, -12.8, 7.2, 3.2, 5, -0.12, walls[4], 3);
    house(-15.6, 1.5, 7, 3, 4.6, 1.52, walls[2], 1);
    house(-15.9, 10.4, 7.6, 3.3, 4.8, 1.6, walls[3], 3);
    house(-15.8, 20, 7, 3, 4.6, 1.55, walls[5], 2);
    house(16.2, 9.6, 7.4, 3.1, 4.6, -1.55, walls[0], 2);
    house(16.4, 19.2, 7.4, 3.2, 4.6, -1.6, walls[1], 0);

    // The wall behind the goal, painted by whoever plays here.
    const W = 25,
      h = WALL.h;
    box(0, 0, WALL.z, W, h, 0.26, P(look.wall), 0, dusty(0, 0.6, 0.72));
    box(0, 0, WALL.z + 0.135, W, 0.3, 0.02, P(mix(look.wall, look.ink, 0.45)), 0, dusty(0, 0.4, 0.72));
    box(0, 1.06, WALL.z + 0.135, W, 0.05, 0.02, P(look.gold));
    box(0, h, WALL.z, W + 0.06, 0.07, 0.36, concrete);
    const s = 0.052,
      dia = P(look.gold);
    // The name of the game is painted under those who sit there; the diamonds go on after it.
    const name = weave('TRUMUNO'),
      cell = 0.074,
      nx = -8.75;
    for (const c of name.cells)
      solid.push({
        g: new PlaneGeometry(c.w * cell + 0.004, cell + 0.004),
        m: M(nx + (c.x + c.w / 2) * cell, 1.0 - (c.y + 0.5) * cell, WALL.z + 0.1345),
        c: dia,
      });
    for (let i = 0; i < 36; i++)
      for (let j = -3; j <= 3; j++) {
        const n = 3 - Math.abs(j),
          x = -W / 2 + 0.5 + i * 0.69 + j * s;
        if (x > nx - 0.45 && x < nx + name.w * cell + 0.4) continue;
        solid.push({ g: new PlaneGeometry(s * 1.02, (2 * n + 1) * s), m: M(x, 0.72, WALL.z + 0.134), c: dia });
      }
    for (const [x, yaw] of [
      [-8.2, 0.12],
      [-7.35, -0.1],
      [-5.3, 0.05],
      [5.1, -0.12],
      [6.0, 0.06],
      [7.9, -0.2],
    ] as const)
      this.seats.push({ x, y: h + 0.07, z: WALL.z + 0.02, yaw });

    // Old tyres mark where the pitch ends.
    for (let i = 0; i < 9; i++)
      for (const sd of [-1, 1]) {
        if (sd > 0 && i > 1 && i < 4) continue;
        solid.push({
          g: new TorusGeometry(0.3, 0.1, 7, 18),
          m: M(sd * (PITCH.w / 2 + 0.75), 0.17, 1.4 + i * 3.3 + r() * 0.4, Math.PI / 2 + (r() - 0.5) * 0.4),
          c: i % 2 ? P(look.dark ? mix(look.paper, look.ink, 0.3) : look.paper) : P(look.dark ? mix(look.gold, look.ink, 0.35) : look.gold),
          shade: dusty(0, 0.35, 0.7),
        });
      }

    this.van(solid, 13.3, 2.2, -1.72, tone);
    this.lamps(look, solid);
    this.imbondeiro(solid, 10.4, -8.4, 1, tone);
    this.crates(solid, -11.4, 4.6, tone);
    this.crates(solid, 9.8, -3.6, tone);
    const mesh = new Mesh(merge(solid), toon({ vertexColors: true, side: DoubleSide }, { rim: 0.22 }));
    mesh.name = 'town';
    this.group.add(mesh);
    this.still.push(mesh);
    if (lit.length) this.group.add(new Mesh(merge(lit), new MeshBasicMaterial({ vertexColors: true })));
    this.washing(look, tone);
  }

  /** The blue and white van that takes everyone everywhere in Luanda. */
  private van(o: Part[], x: number, z: number, ry: number, tone: (l: Lab) => Color) {
    const m = M(x, 0, z, ry),
      put = (g: BufferGeometry, l: Matrix4, c: Color, shade?: Part['shade']) => o.push({ g, m: m.clone().multiply(l), c, shade }),
      blue = tone(pure(0.66, 0.12, 235)),
      white = tone(pure(0.95, 0.01, 90)),
      glass = tone(pure(0.34, 0.04, 250)),
      black = tone(pure(0.2, 0.01, 280));
    const side: [number, number, number, number?][] = [
        [0.34, 0.8, 2.2],
        [0.5, 0.86, 2.3],
        [1.0, 0.87, 2.3],
        [1.08, 0.86, 2.27],
      ],
      up: [number, number, number, number?][] = [
        [1.08, 0.86, 2.27],
        [1.2, 0.85, 2.18, 0.05],
        [1.8, 0.77, 1.86, 0.22],
        [1.96, 0.7, 1.74, 0.25],
      ];
    put(loft(side, 28, 0.42), M(), blue, dusty(0.2, 0.7, 0.72));
    put(loft(up, 28, 0.42), M(), white);
    put(
      loft(
        [
          [1.24, 0.862, 2.12, 0.06],
          [1.72, 0.795, 1.9, 0.2],
        ],
        28,
        0.42,
        false,
      ),
      M(),
      glass,
    );
    for (const pz of [-1.05, -0.2, 0.62, 1.4]) put(new BoxGeometry(1.76, 0.52, 0.07), M(0, 1.48, pz), white);
    for (const [wx, wz] of [
      [-0.8, -1.4],
      [0.8, -1.4],
      [-0.8, 1.35],
      [0.8, 1.35],
    ]) {
      put(new CylinderGeometry(0.34, 0.34, 0.2, 16).rotateZ(Math.PI / 2), M(wx, 0.34, wz), black);
      put(new CylinderGeometry(0.17, 0.17, 0.22, 10).rotateZ(Math.PI / 2), M(wx, 0.34, wz), white);
    }
    for (const s of [-1, 1]) put(new BoxGeometry(0.26, 0.16, 0.06), M(s * 0.56, 0.78, -2.27), white);
    put(new BoxGeometry(1.5, 0.12, 0.1), M(0, 0.44, -2.28), black);
  }

  private crates(o: Part[], x: number, z: number, tone: (l: Lab) => Color) {
    const cs = [pure(0.6, 0.18, 28), pure(0.6, 0.13, 245), pure(0.8, 0.16, 88)].map(tone);
    [
      [0, 0, 0, 0.1],
      [0.62, 0, 0.05, -0.2],
      [0.28, 0.34, 0.02, 0.35],
    ].forEach(([dx, y, dz, ry], i) => {
      const m = M(x + dx, y, z + dz, ry);
      for (const [bx, by, bz, w, h, d] of [
        [0, 0.02, 0, 0.5, 0.04, 0.36],
        [0, 0.17, 0.17, 0.52, 0.3, 0.03],
        [0, 0.17, -0.17, 0.52, 0.3, 0.03],
        [0.245, 0.17, 0, 0.03, 0.3, 0.36],
        [-0.245, 0.17, 0, 0.03, 0.3, 0.36],
      ])
        o.push({ g: new BoxGeometry(w, h, d), m: m.clone().multiply(M(bx, by, bz)), c: cs[i] });
    });
  }

  /** The tree of the plains: a trunk as wide as a house and arms held up. */
  private imbondeiro(o: Part[], x: number, z: number, k: number, tone: (l: Lab) => Color) {
    const r = random(5),
      bark = tone(pure(0.56, 0.05, 48)),
      leaf = [pure(0.52, 0.1, 128), pure(0.6, 0.12, 120), pure(0.46, 0.09, 135)].map(tone),
      at = M(x, 0, z, 0.6, k, k, k);
    o.push({
      g: loft(
        [
          [-0.1, 1.55, 1.4],
          [0.35, 1.12, 1.05],
          [1.2, 0.98, 0.95],
          [2.6, 1.08, 1.0],
          [3.7, 0.98, 0.92],
          [4.35, 0.66, 0.6],
        ],
        18,
        0.95,
      ),
      m: at,
      c: bark,
      shade: (p) => 0.74 + 0.26 * smooth(0, 1.6, p.y) + 0.07 * Math.sin(Math.atan2(p.z - z, p.x - x) * 9),
    });
    const arm = (from: Vector3, dir: Vector3, len: number, w: number, d: number) => {
      const q = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), dir),
        m = new Matrix4().compose(from, q, new Vector3(1, 1, 1));
      o.push({ g: limb(len, w, w * 0.6, 7), m: at.clone().multiply(m), c: bark });
      const to = from.clone().addScaledVector(dir, len);
      if (d === 0) {
        for (let i = 0; i < 2; i++) {
          const s = 0.42 + r() * 0.42;
          o.push({
            g: new IcosahedronGeometry(s, 1).scale(1.35, 0.62, 1.2),
            m: at.clone().multiply(M(to.x + (r() - 0.5) * 0.7, to.y + 0.1 + r() * 0.25, to.z + (r() - 0.5) * 0.7, r() * 3)),
            c: leaf[Math.floor(r() * 3)],
            shade: (p) => 0.8 + 0.26 * smooth(to.y - 0.6, to.y + 0.7, p.y),
          });
        }
        return;
      }
      const n = d > 1 ? 3 : 2 + Math.floor(r() * 2),
        a0 = r() * 7;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * 6.283,
          side = new Vector3(Math.cos(a), 0, Math.sin(a));
        arm(
          to,
          dir
            .clone()
            .multiplyScalar(0.72)
            .addScaledVector(side, 0.66 + r() * 0.2)
            .add(new Vector3(0, 0.3, 0))
            .normalize(),
          len * (0.62 + r() * 0.2),
          w * 0.58,
          d - 1,
        );
      }
    };
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283 + r() * 0.5;
      arm(
        new Vector3(Math.cos(a) * 0.42, 4.05, Math.sin(a) * 0.42),
        new Vector3(Math.cos(a) * 0.85, 0.75 + r() * 0.3, Math.sin(a) * 0.85).normalize(),
        1.35 + r() * 0.4,
        0.34,
        2,
      );
    }
  }

  private lamps(look: Look, o: Part[]) {
    const pole = paint(pure(look.dark ? 0.3 : 0.5, 0.03, 60)),
      tops: Vector3[] = [];
    for (const [x, z] of [
      [-6.1, -5.5],
      [6.4, -5.7],
      [-12.3, 14.5],
      [12.4, 15.2],
    ]) {
      o.push({ g: new CylinderGeometry(0.07, 0.1, 6.6, 8), m: M(x, 3.3, z), c: pole });
      const s = x < 0 ? 1 : -1;
      o.push({ g: new CylinderGeometry(0.035, 0.035, 1.3, 6).rotateZ(Math.PI / 2), m: M(x + s * 0.6, 6.5, z), c: pole });
      o.push({ g: new CylinderGeometry(0.1, 0.3, 0.24, 12), m: M(x + s * 1.25, 6.4, z), c: pole });
      tops.push(new Vector3(x, 6.45, z));
      if (look.dark) {
        const at = new Vector3(x + s * 1.25, 6.26, z),
          bulb = new Mesh(new SphereGeometry(0.17, 12, 8), new MeshBasicMaterial({ color: paint(pure(0.98, 0.06, 88)) }));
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
    // Wires between them, and on one of them a pair of boots.
    const wire = (a: Vector3, b: Vector3, sag: number) => {
      const N = 14;
      let p = a;
      for (let i = 1; i <= N; i++) {
        const u = i / N,
          q = a.clone().lerp(b, u);
        q.y -= sag * 4 * u * (1 - u);
        const d = q.clone().sub(p),
          l = d.length();
        o.push({
          g: new CylinderGeometry(0.014, 0.014, l, 3),
          m: new Matrix4().compose(
            p.clone().add(q).multiplyScalar(0.5),
            new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()),
            new Vector3(1, 1, 1),
          ),
          c: paint(look.ink),
        });
        p = q;
      }
    };
    wire(tops[0], new Vector3(-26, 7, -9), 1);
    wire(tops[0], tops[1], 1.5);
    wire(tops[1], tops[3], 1.2);
    wire(tops[0], tops[2], 1.3);
    wire(tops[1], new Vector3(30, 7, -8), 1);
  }

  /** Clothes drying: they say which way the wind blows. */
  private washing(look: Look, tone: (l: Lab) => Color) {
    const line = (x0: number, z0: number, x1: number, z1: number, y: number) => {
      const cs = [look.paper, look.gold, look.main, pure(0.7, 0.13, 25), pure(0.75, 0.09, 200)],
        r = random(Math.round(x0 * 7 + z0 * 3 + 50)),
        L = Math.hypot(x1 - x0, z1 - z0),
        parts: Part[] = [];
      for (let at = 0.4; at < L - 0.7;) {
        const w = 0.55 + r() * 0.6,
          h = 0.7 + r() * 0.5,
          u = (at + w / 2) / L;
        parts.push({
          g: new PlaneGeometry(w, h, 6, 6).translate(0, -h / 2, 0),
          m: M(lerp(x0, x1, u), y - 0.28 * 4 * u * (1 - u) * 0.6, lerp(z0, z1, u), Math.atan2(-(z1 - z0), x1 - x0)),
          c: tone(cs[Math.floor(r() * cs.length)]),
        });
        at += w + 0.16;
      }
      const g = merge(parts),
        top = y;
      const m = new Mesh(
        g,
        toon(
          { vertexColors: true, side: DoubleSide },
          {
            rim: 0.3,
            vertex: `float fall=max(0.,${top.toFixed(2)}-position.y);transformed.z+=sin(uTime*2.6+position.x*2.2)*.16*fall+.18*fall;transformed.x+=sin(uTime*2.1+position.z*2.2)*.12*fall;`,
          },
        ),
      );
      this.group.add(m);
      this.still.push(m);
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
      const g = new BufferGeometry();
      g.setAttribute('position', attr(pts));
      g.setIndex(idx);
      const m = new Mesh(g, new MeshBasicMaterial({ color: c, side: DoubleSide }));
      m.position.z = z;
      this.group.add(m);
    }
  }

  private bits(look: Look) {
    const r = random(9),
      o = new Object3D(),
      stone = new InstancedMesh(new IcosahedronGeometry(0.05, 0), toon({ color: 0xffffff }, { rim: 0.2 }), 240),
      tuft = new InstancedMesh(
        merge(
          Array.from({ length: 7 }, (_, i) => ({
            g: new ConeGeometry(0.014, 0.26 + (i % 3) * 0.07, 3),
            m: M(Math.cos(i * 2.4) * 0.05, 0.12, Math.sin(i * 2.4) * 0.05, i, 1, 1, 1, Math.sin(i * 2.4) * 0.5, -Math.cos(i * 2.4) * 0.5),
          })),
          false,
        ),
        toon({ color: 0xffffff }, { rim: 0.5, vertex: 'transformed.x+=sin(uTime*2.+instanceMatrix[3].x*3.)*.05*position.y;' }),
        260,
      );
    for (let i = 0; i < 240; i++) {
      const x = (r() - 0.5) * 26,
        z = -3.5 + r() * 34;
      o.position.set(x, 0.01, z);
      o.rotation.set(r() * 6, r() * 6, 0);
      o.scale.setScalar(0.3 + r() * r() * 1.5);
      o.updateMatrix();
      stone.setMatrixAt(i, o.matrix);
      stone.setColorAt(i, paint(mix(look.earth[Math.floor(r() * 3)], look.paper, r() * 0.25)));
    }
    for (let i = 0; i < 260; i++) {
      const side = i % 3,
        x = side < 2 ? (side ? 1 : -1) * (PITCH.w / 2 + 0.6 + r() * 2.6) : (r() - 0.5) * 24,
        z = side < 2 ? -3 + r() * 30 : WALL.z + 0.3 + r() * 0.5;
      o.position.set(x, 0, z);
      o.rotation.set(0, r() * 6, 0);
      o.scale.setScalar(0.7 + r() * 1.1);
      o.updateMatrix();
      tuft.setMatrixAt(i, o.matrix);
      tuft.setColorAt(i, paint(mix(pure(look.dark ? 0.36 : 0.62, 0.1, 112), look.earth[2], r() * 0.6)));
    }
    stone.receiveShadow = tuft.receiveShadow = true;
    this.group.add(stone, tuft);
  }

  tick(t: number, eye: Object3D) {
    shared.uTime.value = t;
    for (const c of this.group.children) if (c.name === 'halo') c.quaternion.copy(eye.quaternion);
  }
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
