import { BufferAttribute, LatheGeometry, Mesh, PerspectiveCamera, Scene, Vector2, Vector3, WebGLRenderer } from 'three';
import type { PersonLook } from '../../../sdk/world/src/look.ts';
import type { Body, Mood, Move, Now } from '../../../sdk/world/src/seen.ts';
import { makeEffects } from '../../../sdk/world/src/seen/effects.ts';
import { makeLight, type WorldLight } from '../../../sdk/world/src/seen/light.ts';
import { makePeople, type Crowd } from '../../../sdk/world/src/seen/people.ts';
import { tallOf } from './tall';
import { CUTS, facing, Portraits, type Cut } from '../../../sdk/world/src/seen/portrait.ts';

/** The colours of whoever is at the mirror. */
export type Colors = { dark: boolean; main: string; pop: string };

const { sin, cos, tan, min, max, abs, exp, PI } = Math;
const ease = (from: number, to: number, pace: number, dt: number) => to + (from - to) * exp(-pace * dt);
const SPIN = 0.95;
const FOV = 26;
/** Over their head, in metres. */
const OVER = 0.07;
/** About as long as they are glad of something, in seconds. */
const MOVES = 1.6;

/** Ms from one picture to the next that are too many, and the fewest points for each one of the screen. */
const SLOW = 80;
const LEAST = 0.7;

/** The person on a round stage, who turns with a finger and is glad of what they are given. */
export class Mirror {
  readonly gl: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.1, 60);
  private readonly eye = { high: 0.78, tall: 2.05 };
  private near: Cut = { high: 0.78, tall: 2.05 };
  private light!: WorldLight;
  private people!: Crowd;
  private body!: Body;
  private effects!: ReturnType<typeof makeEffects>;
  private small!: Portraits;
  private whole: Portraits | null = null;
  private stand!: Mesh;
  private readonly now: Now = { at: new Vector3(), turn: 0, doing: 'stand', speed: 0, rise: 0, floor: 0, eyes: null };
  private t = 0;
  /** Where they look: to the finger that chooses, and then back at whoever looks at them. */
  private glance = 0;
  private spun = 1;
  private turned = 0;
  private pace = 0;
  private held = false;
  /** Which way is to the camera, for the light to be on their face. */
  private front = 0;
  private wide = 1;
  private top = 0;
  /** Until when they are busy with what they were given. */
  private rests = 0;
  private high = 1;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private colors: Colors,
    private readonly calm: boolean,
    private look: PersonLook,
  ) {
    this.gl = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', stencil: false });
    this.gl.setPixelRatio(this.sharp);
    this.gl.setClearColor(0, 0);
    this.make();
  }
  private make() {
    const { gl, scene, colors, calm } = this;
    // The theme is in what is around them. The light is the one of the day in any theme: a skin is chosen here, and has to be seen as it is.
    this.light = makeLight(gl, 'noon', colors, { look: 'theme', clouds: 0, haze: 0, wind: 0 }, calm);
    this.people = makePeople(this.light, 1, 1);
    this.effects = makeEffects(this.light);
    // The small ones are of the lighter body: there are many, and each one is a person made anew.
    this.small = new Portraits(this.light);
    this.front = facing(this.light);
    this.stand = stage(this.light, colors.main);
    this.body = this.people.join(this.look);
    scene.add(this.light.node, this.people.node, this.effects.node, this.stand);
  }
  /** Another theme: the light is another one, and the person the same. */
  wear(colors: Colors) {
    this.colors = colors;
    this.unmake();
    this.make();
    this.size(this.wide, this.high);
  }
  private unmake() {
    this.small.drop();
    this.whole?.drop();
    this.whole = null;
    this.people.drop();
    this.effects.drop();
    this.stand.geometry.dispose();
    this.stand.removeFromParent();
    this.light.node.removeFromParent();
    this.light.drop();
  }

  /** `top`: how much of it the phone has for itself, over which nobody's head goes. */
  size(wide: number, high: number, top = 0) {
    [this.wide, this.high] = [max(1, wide), max(1, high)];
    this.top = min(0.4, top / this.high);
    this.gl.setSize(this.wide, this.high, false);
    this.camera.aspect = this.wide / this.high;
  }

  private sharp = min(2, globalThis.devicePixelRatio || 1);
  private slow = 0;
  /** Another picture came so many ms after the last one. A phone that cannot keep up gets fewer points of it, a step at a time. */
  paced(ms: number) {
    this.slow = ms > SLOW ? this.slow + 1 : 0;
    if (this.slow < 4 || this.sharp <= LEAST) return;
    this.slow = 0;
    this.sharp = max(LEAST, this.sharp * 0.65);
    this.gl.setPixelRatio(this.sharp);
    this.gl.setSize(this.wide, this.high, false);
  }

  /** Something else on them, and what they make of it. */
  dress(look: PersonLook, how: { near: Cut; move?: Move; mood?: Mood; spins?: boolean }) {
    this.look = look;
    this.near = how.near;
    this.body.dress(look);
    this.body.mood(how.mood ?? 'happy');
    this.glance = 0.45;
    if (this.calm) return;
    this.rests = this.t + MOVES;
    if (how.move) this.body.play(how.move);
    if (how.spins && this.spun >= 1) this.spun = 0;
    this.effects.puff('sparkle', new Vector3(sin((this.front * PI) / 180) * 0.3, how.near.high, cos((this.front * PI) / 180) * 0.3), { color: 'pop', much: 0.5 });
  }
  /** They are standing: there is time for something else. */
  get still() {
    return this.t >= this.rests && !this.held && abs(this.pace) < 14;
  }
  closer(near: Cut) {
    this.near = near;
  }
  /** It is them: they jump for joy. */
  cheer() {
    this.near = { high: 0.78, tall: 2.05 };
    this.body.mood('shout');
    this.body.play('cheer');
    if (this.calm) return;
    this.effects.puff('confetti', new Vector3(0, 1.9, 0), { much: 1 });
  }
  hello() {
    if (!this.calm) this.body.play('wave');
  }

  hold() {
    this.held = true;
    this.pace = 0;
  }
  drag(px: number, dt: number) {
    const by = px * 0.62;
    this.turned += by;
    this.pace = ease(this.pace, by / max(0.008, dt), 12, dt);
  }
  let() {
    this.held = false;
  }
  /** With keys. */
  turn(degrees: number) {
    this.pace = degrees * 5;
  }

  frame(dt: number) {
    this.t += dt;
    const { camera, eye, now, light, t } = this;
    const still = this.calm ? 40 : 5.5;
    // From the lowest that is asked for to over their head, whatever is on it, and clear of what the phone has at the top.
    const low = this.near.high - this.near.tall / 2;
    const over = max(this.near.high + this.near.tall / 2, tallOf(this.look) + OVER);
    const tall = (over - low) / (1 - this.top);
    eye.high = ease(eye.high, low + tall / 2, still, dt);
    eye.tall = ease(eye.tall, tall, still, dt);
    if (!this.held) {
      this.turned += this.pace * dt;
      this.pace = ease(this.pace, 0, 3.2, dt);
      // Left alone they come back to face whoever looks at them.
      if (abs(this.pace) < 14) this.turned = ease(this.turned, Math.round(this.turned / 360) * 360, 1.5, dt);
    }
    this.spun = min(1, this.spun + dt / SPIN);
    const s = this.spun < 0.5 ? 4 * this.spun ** 3 : 1 - (-2 * this.spun + 2) ** 3 / 2;
    now.turn = this.front + this.turned + (this.spun < 1 ? s * 360 : 0);
    this.glance = max(0, this.glance - dt);
    // Down to the choices, or into the eyes of who is there.
    const a = (this.front * PI) / 180;
    const [aside, way] = this.glance > 0 ? [0, 2.2] : [sin(t * 0.4) * 0.12, 4];
    now.eyes = LOOK.set(sin(a) * way + cos(a) * aside, this.glance > 0 ? 0.3 : eye.high + 0.18, cos(a) * way - sin(a) * aside);
    this.body.show(now);

    const wants = max(eye.tall, (eye.tall * 0.62) / camera.aspect);
    const far = wants / 2 / tan((FOV * PI) / 360) + 0.3;
    camera.position.set(sin(a) * far, eye.high + far * 0.13, cos(a) * far);
    camera.lookAt(0, eye.high, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.people.update(t, dt, camera);
    this.effects.update(t, dt, camera);
    light.update(t, now.at, camera);
    this.gl.setViewport(0, 0, this.wide, this.high);
    this.gl.render(this.scene, camera);
  }
  /** A small picture of somebody, into a canvas of the page. Before `frame`, which draws over what it left. */
  picture(look: PersonLook, cut: Cut, to: HTMLCanvasElement) {
    this.small.draw(look, cut, to);
  }
  /** Their face, as the app keeps it. */
  face(look: PersonLook, side: number): string {
    const to = document.createElement('canvas');
    to.width = to.height = side;
    this.whole ??= new Portraits(this.light, 1);
    this.whole.draw(look, CUTS.face, to);
    return textOf(to);
  }
}
const textOf = (canvas: HTMLCanvasElement): string => {
  const webp = canvas.toDataURL('image/webp', 0.86);
  return webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
};
/** One face and nothing else, for the app, which has no mirror open. */
export function drawFace(look: PersonLook, side: number, colors: Colors): string {
  const gl = new WebGLRenderer({ antialias: true, alpha: true, stencil: false });
  gl.setClearColor(0, 0);
  gl.setSize(side * 2, side * 2, false);
  const light = makeLight(gl, 'noon', colors, { look: 'theme', clouds: 0, haze: 0, wind: 0 }, true);
  const [large, to] = [document.createElement('canvas'), document.createElement('canvas')];
  large.width = large.height = side * 2;
  to.width = to.height = side;
  new Portraits(light, 1).draw(look, CUTS.face, large);
  const page = to.getContext('2d')!;
  page.imageSmoothingQuality = 'high';
  page.drawImage(large, 0, 0, side, side);
  return textOf(to);
}
const LOOK = new Vector3();

/** What they stand on: round, low, in the colour of the theme. */
function stage(light: WorldLight, main: string): Mesh {
  const edge: Vector2[] = [new Vector2(0, 0)];
  const [r, high, soft] = [0.6, 0.1, 0.05];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (PI / 2);
    edge.push(new Vector2(r - soft + sin(a) * soft, -soft + cos(a) * soft));
  }
  edge.push(new Vector2(r - 0.05, -high), new Vector2(0, -high));
  const g = new LatheGeometry(edge.reverse(), 72);
  const n = g.getAttribute('position').count;
  const c = parseInt(main.slice(1), 16);
  const [colors, more] = [new Uint8Array(n * 4), new Uint8Array(n * 4)];
  for (let i = 0; i < n; i++) colors.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255], i * 4);
  g.setAttribute('color', new BufferAttribute(colors, 4, true));
  g.setAttribute('more', new BufferAttribute(more, 4, true));
  g.deleteAttribute('uv');
  const it = new Mesh(g, light.surface('body'));
  it.layers.set(2);
  it.receiveShadow = true;
  return it;
}
