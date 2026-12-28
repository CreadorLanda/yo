// Puts it all on the screen: light, place, people, ball, and whoever holds the camera.
import {
  DirectionalLight,
  HemisphereLight,
  Mesh,
  PCFShadowMap,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  Texture,
  Vector3,
  WebGLRenderer,
} from 'three';
import { mix } from '../../sdk/color';
import { Acting, FOES, MATES } from './act';
import { Cast, type Wear } from './cast';
import { Film } from './film';
import { Fx } from './fx';
import { Goal } from './goal';
import { makeLook, paint, type Look, type Theme } from './look';
import type { Match, Said } from './match';
import { R, type Path } from './path';
import { NAMES, type Name, type People } from './people';
import { Props } from './props';
import type { Street } from './street';
import { toon } from './toon';
import { World } from './world';

const Q = new Quaternion(),
  V = new Vector3();

export class View {
  readonly look: Look;
  readonly cam = new PerspectiveCamera(54, 0.46, 0.08, 900);
  readonly scene = new Scene();
  readonly film: Film;
  readonly act: Acting;
  readonly fx: Fx;
  readonly cast: Cast;
  private world: World;
  private goal: Goal;
  private props: Props;
  private ball: Mesh;
  private sun: DirectionalLight;
  private t = 0;
  private h = 1;

  constructor(
    readonly gl: WebGLRenderer,
    theme: Theme,
    people: People,
    street: Street,
  ) {
    const look = (this.look = makeLook(theme)),
      s = this.scene;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFShadowMap;
    this.world = new World(look, street);
    this.goal = new Goal(look);
    this.world.bake(gl, look);
    const mine = (i: number): Wear => ({
      who: (['kiame', 'nayma', 'zeca', 'edson'] as const)[i],
      skin: [0, 2, 1, 3][i],
      shirt: look.main,
      shorts: look.paper,
      trim: look.gold,
      shoe: i === 2 ? null : [look.gold, look.paper, null, look.ink][i],
      number: [10, 7, 9, 8][i],
      digits: look.main[0] > 0.8 ? look.ink : look.paper,
      beard: i === 3 ? 0.8 : 0,
    });
    const foe = (i: number): Wear => ({
      who: (['beto', 'luena', 'nelo', 'tito', 'dito'] as const)[i],
      skin: [1, 4, 3, 2, 0][i],
      shirt: look.foe,
      shorts: look.foeTrim,
      trim: mix(look.foeTrim, look.main, 0.25),
      shoe: i === 1 ? null : [look.ink, null, look.gold, look.paper, look.foeTrim][i],
      number: 3 + i,
      digits: look.foeTrim,
      beard: i === 3 ? 0.9 : 0,
    });
    const fan = (i: number): Wear => ({
      who: NAMES[(i * 3 + 2) % NAMES.length] as Name,
      skin: (i * 3) % 5,
      shirt: [look.gold, look.paper, look.main, mix(look.main, look.paper, 0.55)][i % 4],
      shorts: look.foeTrim,
      trim: look.paper,
      shoe: null,
      number: 0,
      digits: look.paper,
      size: 0.88 + 0.03 * (i % 3),
    });
    this.cast = new Cast(look, people, [
      ...Array.from({ length: MATES + 1 }, (_, i) => mine(i)),
      ...Array.from({ length: FOES }, (_, i) => foe(i)),
      { who: 'manel', skin: 0, shirt: look.gold, shorts: look.ink, trim: look.ink, shoe: look.paper, number: 1, digits: look.ink, keeper: true, beard: 1 },
      ...this.world.seats.map((_, i) => fan(i)),
    ]);
    this.props = new Props(look, street.goat);
    this.act = new Acting(this.cast, this.world.seats);
    this.film = new Film(this.cam, this.act);
    this.fx = new Fx(look);
    // A ball that has seen many streets: white once, patches in the colour of the shirts.
    this.ball = new Mesh(
      new SphereGeometry(R, 30, 22),
      toon(
        { color: paint(mix(look.paper, look.earth[2], 0.1)) },
        {
          rim: 0.8,
          uniforms: { spot: { value: paint(look.dark ? mix(look.main, look.ink, 0.35) : mix(look.main, look.ink, 0.45)) } },
          vertexHead: 'varying vec3 vOb;',
          vertex: 'vOb=position;',
          head: 'varying vec3 vOb;uniform vec3 spot;',
          color: `vec3 o=normalize(vOb);float a=0.,b=0.;vec3 k[6];k[0]=vec3(0.,.8507,.5257);k[1]=vec3(0.,.8507,-.5257);k[2]=vec3(.5257,0.,.8507);k[3]=vec3(-.5257,0.,.8507);k[4]=vec3(.8507,.5257,0.);k[5]=vec3(.8507,-.5257,0.);for(int i=0;i<6;i++){float d=abs(dot(o,k[i]));if(d>a){b=a;a=d;}else if(d>b)b=d;}float w=fwidth(a)+.002;diffuseColor.rgb=mix(diffuseColor.rgb,spot,smoothstep(.925-w,.925+w,a));float e=fwidth(a-b)+.004;diffuseColor.rgb*=mix(.62,1.,smoothstep(0.,.018+e,abs(a-b)))*(.93+.07*sin(o.x*9.+o.y*7.));`,
        },
      ),
    );
    this.ball.castShadow = true;
    const sun = (this.sun = new DirectionalLight(paint(look.sun), look.sunPower));
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 13, bottom: -10, near: 1, far: 90 });
    sun.shadow.bias = -0.0007;
    sun.shadow.normalBias = 0.02;
    const fill = new DirectionalLight(paint(look.fill), look.fillPower);
    fill.position.set(6, 9, 20);
    s.add(
      this.world.group,
      this.goal.group,
      this.cast.group,
      this.props.group,
      this.ball,
      this.fx.group,
      sun,
      sun.target,
      fill,
      new HemisphereLight(paint(look.above), paint(look.below), look.airPower),
    );
    this.act.onStep = (at, k) => this.fx.puff(at, k > 1 ? 4 : 2, 0.35 * k);
  }

  size(w: number, h: number, sharp: number) {
    this.h = h * sharp;
    // Whoever needs fewer points also gets fewer triangles: only who is right in front has all of them.
    this.cast.near = sharp >= 1.4 || sharp >= Math.min(devicePixelRatio || 1, 2) ? 8.5 : 4.5;
    this.gl.setPixelRatio(sharp);
    this.gl.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  /** A new play: everybody in place, nothing in the air. */
  set(m: Match) {
    this.act.place(m);
    this.props.set(m);
    this.fx.clear(m.ball.p);
    this.ball.quaternion.identity();
    this.fx.draw(null, this.cam);
  }
  aim(p: Path | null, u = 1) {
    this.fx.draw(p, this.cam, u);
  }

  /** What the match said, seen. */
  hear(e: Said, m: Match) {
    const b = m.ball.p;
    if (e.kind === 'strike') {
      V.copy(m.ball.v).setLength(1.6);
      this.fx.puff(b, 12, 1, V);
      this.film.bump(0.35);
    } else if (e.kind === 'bounce') this.fx.puff(V.set(e.x, 0, e.z), 4, clamp1(e.v / 5) * 0.8);
    else if (e.kind === 'post') this.film.bump(1);
    else if (e.kind === 'save' || e.kind === 'block') this.film.bump(0.6);
    else if (e.kind === 'goat') {
      this.film.bump(0.7);
      this.fx.puff(V.set(b.x, 0, b.z), 10, 0.8);
    } else if (e.kind === 'tyre') this.film.bump(0.8);
    else if (e.kind === 'land' && m.keeper) this.fx.puff(m.keeper.at, 16, 1);
    else if (e.kind === 'goal') this.film.bump(0.8);
  }

  /** `dt` in the time of the match, `real` in the time of whoever watches. */
  tick(dt: number, real: number, m: Match, touching: boolean) {
    this.t += dt;
    this.act.tick(dt, m, this.t);
    this.cast.tick(dt);
    const b = this.act.ball,
      w = m.ball.roll,
      spin = w.length();
    this.ball.position.copy(b);
    if (spin > 0.01) this.ball.quaternion.premultiply(Q.setFromAxisAngle(V.copy(w).divideScalar(spin), Math.min(spin, 26) * dt));
    this.cast.update(b, R, this.cam.position);
    this.props.tick(dt, m);
    this.goal.tick(dt, m.scored ? { p: b, r: R } : undefined);
    this.film.tick(real, m, touching);
    this.world.tick(this.t, this.cam);
    this.fx.size(this.h, this.cam.fov);
    this.fx.tick(dt, real, b, m.phase === 'aim' ? 0 : m.ball.v.length(), this.cam.position);
    // The shadows follow the eye, so that they stay fine.
    const z = Math.min(24, Math.max(2, this.cam.position.z - 9));
    this.sun.target.position.set(0, 0, z);
    this.sun.position.copy(this.world.light).multiplyScalar(42).add(this.sun.target.position);
  }
  draw() {
    this.gl.render(this.scene, this.cam);
  }
  gone() {
    this.world.gone();
    this.cast.gone();
    this.sun.shadow.map?.dispose();
    this.scene.traverse((o) => {
      const m = o as Mesh;
      m.geometry?.dispose();
      const t = m.material;
      if (!t) return;
      for (const x of Array.isArray(t) ? t : [t]) {
        for (const v of Object.values(x)) if (v instanceof Texture) v.dispose();
        x.dispose();
      }
    });
  }
}
const clamp1 = (v: number) => Math.min(1, Math.max(0, v));
