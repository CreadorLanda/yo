import type { WebGLRenderer } from 'three';
import { readLook } from './look.ts';
import type { Cast } from './seen.ts';
import { SIZE } from './seen/body.ts';
import { makeLight } from './seen/light.ts';
import { CUTS, Portraits } from './seen/portrait.ts';

/** Points on each side: a face is never shown larger than a third of this. */
const SIDE = 96;
/** Faces that are kept. Whoever changes clothes often does not fill the phone. */
const KEPT = 64;

/**
 * Small pictures of the faces of who plays, for beside their names. Made by this phone out of what each one looks like, one in
 * each picture of the world, and kept.
 */
export class Faces {
  private readonly made = new Map<string, string>();
  private readonly asked = new Map<string, ((is: string) => void)[]>();
  private small: Portraits | null = null;
  private light: ReturnType<typeof makeLight> | null = null;

  constructor(
    private readonly gl: WebGLRenderer,
    private readonly cast: Cast | null = null,
  ) {}

  of(look: string): Promise<string> {
    const had = this.made.get(look);
    if (had) return Promise.resolve(had);
    return new Promise((done) => {
      const all = this.asked.get(look);
      if (all) all.push(done);
      else this.asked.set(look, [done]);
    });
  }
  /** The next one, before the world is drawn over it. */
  step() {
    const [next] = this.asked;
    if (!next) return;
    const [look, all] = next;
    this.asked.delete(look);
    // The light of the day, whatever the hour is in the world: a face has to be known by night too.
    this.light ??= makeLight(this.gl, 'noon', { dark: false, main: '#6558E0', pop: '#FEBF32' }, { look: 'noon', clouds: 0, haze: 0, wind: 0 }, true);
    this.small ??= new Portraits(this.light, 0, this.cast);
    const to = document.createElement('canvas');
    to.width = to.height = SIDE;
    // A head of another size is in the middle of its picture too.
    const k = this.cast ? this.cast.bones.head / SIZE.head : 1;
    this.small.draw(readLook(look), { ...CUTS.face, high: CUTS.face.high * k, tall: this.cast ? CUTS.face.tall * 1.45 : CUTS.face.tall }, to);
    const is = to.toDataURL('image/webp', 0.85);
    if (this.made.size >= KEPT) this.made.delete(this.made.keys().next().value!);
    this.made.set(look, is);
    all.forEach((done) => done(is));
  }
  /** The graphics card forgot it all. The pictures stay. */
  forget() {
    this.small?.drop();
    this.light?.drop();
    this.small = this.light = null;
  }
  drop() {
    this.forget();
    this.asked.clear();
  }
}
