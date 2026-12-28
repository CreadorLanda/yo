// What else is on the pitch: a goat that minds its own business, and a tyre hung
// from the bar for whoever wants to show off.
import { BoxGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Euler, TorusGeometry, Vector3 } from 'three';
import { lch as pure, mix } from '../../sdk/color';
import { paint, type Look } from './look';
import { GOAL, TYRE, type Match } from './match';
import type { Goat, GoatPiece } from './goat';
import { damp, merge, smooth } from './shape';
import { toon, toonAgain } from './toon';

const E = new Euler(),
  Q = new Quaternion(),
  P = new Vector3(),
  ONE = new Vector3(1, 1, 1),
  M = new Matrix4(),
  L = new Matrix4(),
  W = new Matrix4();
const put = (o: Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
  o.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), ONE);
const LEGS = [
  [-0.095, 0.24],
  [0.095, 0.24],
  [-0.095, -0.25],
  [0.095, -0.25],
];

/** Where the ropes are: how far from the middle, and so how far round the tyre they are tied. */
const HANG = { x: 0.17, a: Math.asin(0.17 / (TYRE.r + TYRE.t)) };

export class Props {
  readonly group = new Group();
  private body: InstancedMesh;
  private head: InstancedMesh;
  private fore: InstancedMesh;
  private hind: InstancedMesh;
  private tyre = new Group();
  private a = 0;
  private v = 0;
  private was = 0;
  private ph = [0, 0, 0];
  private yaw = [0, 0, 0];
  private go = [0, 0, 0];

  constructor(look: Look, goat: Goat) {
    const night = (c: ReturnType<typeof pure>) => paint(look.dark ? mix(c, look.ink, 0.22) : c),
      tag = paint(look.gold),
      mat = toon(
        { color: 0xffffff, side: DoubleSide },
        {
          rim: look.dark ? 0.3 : 0.5,
          uniforms: {
            uCoat: { value: night(pure(0.9, 0.035, 76)) },
            uBrown: { value: night(pure(0.42, 0.075, 48)) },
            uHorn: { value: night(pure(0.5, 0.035, 65)) },
            uHoof: { value: night(pure(0.26, 0.025, 40)) },
            uNose: { value: night(pure(0.5, 0.07, 28)) },
            uTag: { value: tag },
            uDust: { value: paint(mix(look.earth[1], look.earth[2], 0.35)) },
          },
          vertexHead: 'attribute vec2 kind;varying vec3 vRest;varying vec3 vN0;varying float vSky;flat varying int vKind;',
          vertex: 'vRest=position;vN0=normal;vSky=kind.y;vKind=int(kind.x*255.+.5);',
          head: `varying vec3 vRest;varying vec3 vN0;varying float vSky;flat varying int vKind;uniform vec3 uCoat,uBrown,uHorn,uHoof,uNose,uTag,uDust;
            float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
            float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+1.),f.x),f.y),f.z);}
            float hair_=0.;uniform float uPiece;`,
          color: `vec3 c=uCoat;
            if(vKind==0||vKind==6){
              // Brown in patches, as if somebody had spilt coffee on it. Hair lies towards the tail and down.
              vec3 lay=vec3(vRest.x*190.,vRest.y*95.,vRest.z*42.);
              hair_=n3(lay)+.5*n3(lay*2.1+7.);
              float p=n3(vRest*vec3(6.5,5.,6.)+vec3(2.3,1.7,uPiece*4.1))+.13*(n3(vRest*46.)-.5);
              float spot=smoothstep(.55,.60,p);
              if(uPiece>.5&&uPiece<1.5)spot=max(smoothstep(.035,.055,abs(vRest.x)-.012+.01*n3(vRest*70.)),step(5.5,float(vKind)))*smoothstep(.235,.20,vRest.z);
              if(uPiece>1.5)spot=max(spot*step(-.12,vRest.y),smoothstep(-.215,-.245,vRest.y+.03*n3(vRest*60.)));
              if(uPiece<.5)spot=max(spot,smoothstep(.022,.012,abs(vRest.x))*step(.09,vRest.y)*.8);
              c=mix(uCoat,uBrown,spot);
              c*=.72+.40*hair_;
              if(uPiece>.5&&uPiece<1.5)c=mix(c,uNose,smoothstep(.232,.252,vRest.z-vRest.y*.1));
              if(vKind==6)c=mix(c,uNose*1.2,gl_FrontFacing?0.:.45);
            }else if(vKind==1){c=uHorn*(.72+.45*n3(vec3(length(vRest.yz)*170.,vRest.x*30.,1.)));}
            else if(vKind==2)c=uHoof;
            else if(vKind==4){
              // An eye like no other: gold, with a pupil that lies down.
              vec2 q=(vRest.zy-vec2(.066,.036));c=mix(vec3(.55,.33,.07),vec3(.10,.05,.02),smoothstep(.008,.0125,length(q)));
              c=mix(c,vec3(.006),smoothstep(1.,.7,length(q/vec2(.0080,.0030))));c=mix(c,vec3(1.),smoothstep(.0028,.0014,length(q-vec2(.004,.005))));
            }else if(vKind==5)c=uTag*(.8+.3*n3(vRest*90.));
            // Red earth on its legs.
            if(uPiece>1.5)c=mix(c,uDust,smoothstep(-.10,-.38,vRest.y)*.5*(.4+.8*n3(vRest*30.)));
            c*=mix(.38,1.,vSky);diffuseColor.rgb=c;`,
          bend: `if(vKind==0)normal=normalize(normal+.42*smoothstep(12.,3.,distance(vAt,cameraPosition))*(vec3(n3(vRest*vec3(190.,95.,42.)+3.),n3(vRest*vec3(190.,95.,42.)+19.),n3(vRest*vec3(190.,95.,42.)+31.))-.5));`,
          open: 'mix(.5,1.,vSky)',
          light: `if(vKind==4||vKind==2){vec3 h=normalize(normalize((viewMatrix*vec4(6.,9.,20.,0.)).xyz)+eye);outgoingLight+=vec3(.5)*pow(clamp(dot(normal,h),0.,1.),50.);}`,
        },
      );
    /** One paint for the four pieces, that knows which of them it is on. */
    const make = (piece: GoatPiece, n: number) => {
      const own = toonAgain(mat, { uPiece: { value: ['body', 'head', 'fore', 'hind'].indexOf(piece) } });
      const m = new InstancedMesh(goat[piece], own, n);
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
      return m;
    };
    this.body = make('body', 3);
    this.head = make('head', 3);
    this.fore = make('fore', 6);
    this.hind = make('hind', 6);

    // The tyre: two ropes, tied round the bar and round the rubber, and paint left over from the wall.
    const rope = night(pure(0.9, 0.055, 88)),
      dark = night(pure(0.27, 0.015, 280)),
      r = TYRE.r,
      t = TYRE.t,
      bits = [];
    const loop = (round: number) => new TorusGeometry(round, 0.022, 6, 14).rotateY(Math.PI / 2);
    for (const s of [-1, 1])
      bits.push({
        g: loop(t + 0.012)
          .translate(0, r, 0)
          .rotateZ(-s * HANG.a),
        c: rope,
      });
    for (let i = 0; i < 30; i++)
      bits.push({ g: new BoxGeometry(0.035, 0.03, t * 1.5).translate(0, r + t * 0.98, 0).rotateZ((i / 30) * Math.PI * 2), c: dark });
    const tyre = new Mesh(
      merge([
        { g: new TorusGeometry(r, t, 12, 36).scale(1, 1, 0.92), c: dark },
        { g: new TorusGeometry(r, t * 0.62, 10, 36).translate(0, 0, t * 0.5), c: tag },
        { g: new TorusGeometry(r, t * 0.24, 6, 36).translate(0, 0, t * 0.98), c: paint(look.paper) },
        ...bits,
      ]),
      toon({ vertexColors: true }, { rim: 0.4 }),
    );
    tyre.castShadow = true;
    const ropes = new Mesh(
      merge([-1, 1].map((s) => ({ g: new CylinderGeometry(0.022, 0.022, 1, 6).translate(s * HANG.x, -0.5, 0), c: rope }))),
      tyre.material,
    );
    const knots = new Mesh(merge([-1, 1].map((s) => ({ g: loop(GOAL.r + 0.014).translate(s * HANG.x, 0, 0), c: rope }))), tyre.material);
    ropes.castShadow = true;
    this.tyre.add(tyre, ropes, knots);
    this.tyre.visible = false;
    this.group.add(this.tyre);
  }

  set(m: Match) {
    this.body.count = this.head.count = m.goats.length;
    this.fore.count = this.hind.count = m.goats.length * 2;
    m.goats.forEach((g, i) => {
      this.ph[i] = 0;
      this.yaw[i] = g.yaw;
      this.go[i] = 0;
    });
    this.a = this.v = this.was = 0;
    const t = m.tyre;
    this.tyre.visible = !!t;
    if (t) {
      this.tyre.position.set(t.x, GOAL.h, 0);
      this.tyre.children[0].position.set(0, t.y - GOAL.h, 0);
      this.tyre.children[1].scale.y = GOAL.h - t.y - (TYRE.r + TYRE.t) * Math.cos(HANG.a);
    }
    this.tick(0, m);
  }

  tick(dt: number, m: Match) {
    const t = m.tyre;
    if (t) {
      if (t.hits !== this.was) {
        this.was = t.hits;
        this.v += t.push;
      }
      this.v += (-(9.8 / 0.9) * Math.sin(this.a) - 0.5 * this.v) * dt;
      this.a += this.v * dt;
      this.tyre.rotation.x = this.a;
      // Some go along the bar, and are seen where the ball would meet them.
      this.tyre.position.x = t.x;
    }
    m.goats.forEach((g, i) => {
      P.lerpVectors(g.was, g.at, m.between);
      const x = P.x,
        z = P.z,
        v = g.speed;
      let d = g.yaw - this.yaw[i];
      d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      this.yaw[i] += d * (1 - Math.exp(-7 * dt));
      this.ph[i] += v * dt * 5.2;
      this.go[i] = damp(this.go[i], Math.min(1, v / 1.1), 8, dt);
      const f = this.ph[i],
        w = this.go[i],
        up = g.hop > 0 ? smooth(0, 0.12, 0.62 - g.hop) * 4 * (g.hop / 0.62) * (1 - g.hop / 0.62) : 0,
        y = 0.6 + Math.abs(Math.sin(f)) * 0.018 * w + up * 0.34,
        fear = g.hop > 0 ? 1 : 0;
      put(W, x, y, z, up * -0.22, this.yaw[i], Math.sin(f) * 0.02 * w);
      this.body.setMatrixAt(i, W);
      put(
        L,
        0,
        0.31,
        0.47,
        fear ? -0.35 : 0.12 * Math.sin(f * 2) * w + (1 - w) * (0.05 + 0.05 * Math.sin(m.time * 0.9 + i)),
        (1 - w) * 0.35 * Math.sin(m.time * 0.7 + i * 2),
      );
      this.head.setMatrixAt(i, M.multiplyMatrices(W, L));
      LEGS.forEach(([lx, lz], k) => {
        const s = Math.sin(f + (k === 0 || k === 3 ? 0 : Math.PI));
        put(L, lx, -0.2, lz, fear ? (lz > 0 ? -0.5 : 0.5) * up * 2 : s * 0.5 * w, 0, 0);
        (k < 2 ? this.fore : this.hind).setMatrixAt(i * 2 + (k & 1), M.multiplyMatrices(W, L));
      });
    });
    this.body.instanceMatrix.needsUpdate = this.head.instanceMatrix.needsUpdate = this.fore.instanceMatrix.needsUpdate = this.hind.instanceMatrix.needsUpdate = true;
  }
}
