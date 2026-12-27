import { PerspectiveCamera, Scene, Vector2, Vector3, Vector4 } from 'three';
import type { PersonLook } from '../look.ts';
import type { Body, Cast, Mood, Now } from '../seen.ts';
import type { WorldLight } from './light.ts';
import { Crowd } from './people.ts';

/** What of somebody is in the picture: how high its middle is and how much is seen, in metres, and from where: degrees around, and how far above. */
export type Cut = { high: number; tall: number; from?: number; up?: number; /** Only the head and the shoulders are made, for a picture that has no more of them in it. */ only?: 'head' };
export const CUTS = {
  face: { high: 1.31, tall: 0.68, from: 10, up: 0.03, only: 'head' },
  head: { high: 1.35, tall: 0.92, from: 20, up: 0.05, only: 'head' },
  top: { high: 0.82, tall: 0.98, from: 20, up: 0.08 },
  bottom: { high: 0.44, tall: 1, from: 20, up: 0.12 },
  shoes: { high: 0.13, tall: 0.52, from: 24, up: 0.42 },
  whole: { high: 0.85, tall: 1.95, from: 16, up: 0.08 },
} as const satisfies Record<string, Cut>;

/** From where somebody is best seen in this light, in degrees: with the sun over a shoulder of whoever looks, and not behind the head of who is looked at. */
export const facing = (light: WorldLight): number => (Math.atan2(light.sun.x, light.sun.z) * 180) / Math.PI - 38;

/**
 * Small pictures of people, one after the other, drawn by the same graphics card that draws the world and copied at once to a
 * canvas of the page. Nobody stands around them, and nothing is behind them.
 */
export class Portraits {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(22, 1, 0.1, 40);
  private readonly crowd: Crowd;
  private body: Body | null = null;
  private t = 1;
  private readonly now: Now = { at: new Vector3(), turn: 0, doing: 'stand', speed: 0, rise: 0, floor: 0, eyes: new Vector3() };

  constructor(
    private readonly light: WorldLight,
    detail: 0 | 1 = 0,
    cast: Cast | null = null,
  ) {
    this.crowd = new Crowd(light, 1, detail, cast);
    this.scene.add(this.crowd.node);
  }

  /** Draws them into `to`, as large as it is. */
  draw(look: PersonLook, cut: Cut, to: HTMLCanvasElement, mood: Mood = 'happy') {
    const { crowd, camera, light, now } = this;
    const { gl } = light;
    // Somebody new each time, who has not stood long enough to look around.
    if (this.body) crowd.leave(this.body);
    crowd.part = cut.only;
    this.body = crowd.join(look);
    this.body.mood(mood);
    now.turn = facing(light);
    const ahead = (now.turn * Math.PI) / 180;
    now.eyes!.set(Math.sin(ahead + 0.12) * 3, 1.32, Math.cos(ahead + 0.12) * 3);
    this.body.show(now);
    // Long enough for the face to be what it is asked to be.
    for (let i = 0; i < 8; i++) crowd.update((this.t += 0.05), 0.05, camera);
    const a = ((now.turn + (cut.from ?? 0)) * Math.PI) / 180;
    const far = cut.tall / 2 / Math.tan((camera.fov * Math.PI) / 360);
    camera.aspect = to.width / to.height;
    camera.position.set(Math.sin(a) * far, cut.high + far * (cut.up ?? 0), Math.cos(a) * far);
    camera.lookAt(0, cut.high, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    crowd.update(this.t, 1e-5, camera);
    light.update(this.t, now.at, camera);
    // They stand in the open. The shadows of the world are not over them, and are not made again for this.
    (light.shared.uShades.value as Vector2).set(0, 0);
    const [view, auto, clear, alpha] = [gl.getViewport(new Vector4()), gl.shadowMap.autoUpdate, gl.autoClear, gl.getClearAlpha()];
    const ratio = gl.getPixelRatio();
    gl.shadowMap.autoUpdate = false;
    gl.setViewport(0, 0, to.width / ratio, to.height / ratio);
    gl.setClearAlpha(0);
    gl.autoClear = true;
    gl.render(this.scene, camera);
    const page = to.getContext('2d')!;
    page.clearRect(0, 0, to.width, to.height);
    page.drawImage(gl.domElement, 0, gl.domElement.height - to.height, to.width, to.height, 0, 0, to.width, to.height);
    gl.setViewport(view);
    gl.setClearAlpha(alpha);
    gl.shadowMap.autoUpdate = auto;
    gl.autoClear = clear;
  }
  drop() {
    this.crowd.drop();
  }
}
