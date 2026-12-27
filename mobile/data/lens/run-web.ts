import type { CanvasKit, Image, Shader, Surface } from 'canvaskit-wasm';

import { makeLens, type Lens, type Place, type Size } from '@/data/lens/draw';
import { makeGauge, SEEN_MS, type Gauge } from '@/data/lens/gauge';
import { canvasTools } from '@/data/lens/kit-canvas';
import type { Program } from '@/data/lens/program';

/**
 * A filter over whatever moves, on a `<canvas>`: the camera of a computer, a video
 * or a photo. For the Studio, where filters are made, and for the browser version
 * of the app. It draws the same program as a phone, keeps to the same time, and
 * says the same things when it cannot (modules/zwo-lens does this in C++).
 *
 * It knows nothing of who uses it: hand it a canvas, tell it what to look at and
 * what to wear, and let go of it with `drop`.
 */
export type Source = HTMLVideoElement | HTMLImageElement | ImageBitmap;

/** What is worn: a program, and the bytes of its pictures in its own order. */
export type Worn = { program: Program; pictures: readonly Uint8Array[]; controls: readonly number[] };

/** `smaller`: the card did not keep up, and it works on a smaller picture. `slow`: not even so, and the filter is off. `lost`: the browser took the card away. */
export type Heard = 'smaller' | 'slow' | 'lost';

export type WebLens = {
  /** How many points the canvas has. */
  resize: (size: Size) => void;
  /** `whole`: nothing of it cut, instead of all of the canvas covered. `mirrored`: as in a mirror. */
  look: (source: Source | null, how?: { whole?: boolean; mirrored?: boolean }) => void;
  /** Throws `BadShader`, or an error when a picture does not open, and goes on as it was. */
  wear: (worn: Worn | null) => void;
  /** The one that comes in from a side, for as much as `split` says. Null: the picture with nothing on it. */
  bring: (worn: Worn | null) => void;
  /** The one that came in is the one that is worn from here on. */
  settle: () => void;
  /** From -1 to 1: 0 is only what is worn. Above, what was brought covers that much from the left, and below, from the right. */
  split: (at: number) => void;
  turn: (controls: readonly number[]) => void;
  seed: (seed: number) => void;
  /** From 0 to 1, across and down. Null when the finger is gone. */
  touch: (at: readonly [number, number] | null) => void;
  /** The picture as it was, to compare. */
  bare: (bare: boolean) => void;
  hear: (heard: (what: Heard) => void) => void;
  /** How long the last frames took of the card, in milliseconds. Null while nothing was measured. */
  took: () => number | null;
  drop: () => void;
};

type Dressed = { lens: Lens<Image, Shader> | null; controls: readonly number[]; moves: boolean };
const NOTHING: Dressed = { lens: null, controls: [], moves: false };

/** One frame in this many is waited for, to know how long it took. To wait for all of them would slow them down. */
const MEASURED = 3;

const sizeOf = (source: Source): Size =>
  'videoWidth' in source ? { width: source.videoWidth, height: source.videoHeight } : 'naturalWidth' in source ? { width: source.naturalWidth, height: source.naturalHeight } : { width: source.width, height: source.height };

/** Null when this browser has no card to draw with. */
export function openWebLens(ck: CanvasKit, canvas: HTMLCanvasElement, { budget = SEEN_MS }: { budget?: number } = {}): WebLens | null {
  const handle = ck.GetWebGLContext(canvas, { preserveDrawingBuffer: 1 });
  const card = handle ? ck.MakeWebGLContext(handle) : null;
  if (!card) return null;
  const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGL2RenderingContext;
  const kit = canvasTools(ck, card);
  const gauge: Gauge = makeGauge(budget);

  let screen: Surface | null = null;
  let source: Source | null = null;
  let how = { whole: false, mirrored: false };
  /** The points of the source on the card. */
  let frame: Image | null = null;
  let [worn, coming] = [NOTHING, NOTHING];
  let [split, seed, bare, turn, stale, gone] = [0, 0, false, 0, true, false];
  let touched: readonly [number, number] | null = null;
  let heard: (what: Heard) => void = () => {};
  let seen = -1;
  let last: number | null = null;
  const began = performance.now();

  const surface = (): Surface | null => {
    screen ??= ck.MakeOnScreenGLSurface(card, canvas.width, canvas.height, ck.ColorSpace.SRGB);
    return screen;
  };

  /** The frame of now, on the card. A video that did not move on is the same one. */
  const grab = (on: Surface): Image | null => {
    if (!source) return null;
    const video = 'videoWidth' in source ? source : null;
    if (video && (video.readyState < 2 || !video.videoWidth)) return frame;
    if (frame && (!video || video.currentTime === seen)) return frame;
    if (video) seen = video.currentTime;
    if (frame) on.updateTextureFromSource(frame, source);
    else frame = on.makeImageFromTextureSource(source);
    return frame;
  };

  const placed = (over: Size): Place => {
    const of = sizeOf(source!);
    const [x, y] = [over.width / of.width, over.height / of.height];
    const by = how.whole ? Math.min(x, y) : Math.max(x, y);
    const width = of.width * by;
    return { sx: how.mirrored ? -by : by, sy: by, x: (over.width - width) / 2 + (how.mirrored ? width : 0), y: (over.height - of.height * by) / 2 };
  };

  function draw(): void {
    const on = surface();
    if (!on) return;
    const from = grab(on);
    if (!from) return;
    const full = { width: canvas.width, height: canvas.height };
    const scale = gauge.scale();
    // What a filter is given is the part that is seen, the right way round, and no larger than the card keeps up with.
    const size = { width: Math.max(1, Math.round(full.width * scale)), height: Math.max(1, Math.round(full.height * scale)) };
    const cut = kit.look(from, { tile: how.whole ? 'empty' : 'clamp', small: false, place: placed(size) });
    const picture = kit.flat(cut, size);
    kit.drop(cut);
    const paper = on.getCanvas();
    const paint = new ck.Paint();
    const put = (shader: Shader) => {
      paint.setShader(shader);
      paper.drawPaint(paint);
    };
    const side = (it: Dressed, left: number, right: number) => {
      if (right <= left) return;
      paper.save();
      paper.clipRect(ck.LTRBRect(left, 0, right, full.height), ck.ClipOp.Intersect, false);
      const lens = bare || gauge.off() ? null : it.lens;
      if (!lens) {
        const plain = kit.look(picture, { tile: 'clamp', small: false, place: { sx: full.width / size.width, sy: full.height / size.height, x: 0, y: 0 } });
        put(plain);
        kit.drop(plain);
      } else {
        const now = { ...size, time: isMoving(it) ? (performance.now() - began) / 1000 : 0, seed, touch: touched, controls: it.controls };
        lens.draw(picture, now, (shader) => {
          if (scale === 1) return put(shader);
          const small = kit.flat(shader, size);
          const large = kit.look(small, { tile: 'clamp', small: false, place: { sx: full.width / size.width, sy: full.height / size.height, x: 0, y: 0 } });
          put(large);
          kit.drop(large);
          kit.drop(small);
        });
      }
      paper.restore();
    };
    const line = Math.round(split > 0 ? full.width * split : full.width * (1 + split));
    const start = performance.now();
    const measured = ++turn % MEASURED === 0 && !bare && (worn.lens || coming.lens);
    if (split === 0) side(worn, 0, full.width);
    else {
      side(split > 0 ? coming : worn, 0, line);
      side(split > 0 ? worn : coming, line, full.width);
    }
    paint.delete();
    on.flush();
    kit.drop(picture);
    if (!measured) return;
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    const ms = performance.now() - start;
    last = last === null ? ms : last * 0.8 + ms * 0.2;
    const said = gauge.took(ms);
    if (said === 'same') return;
    stale = true;
    heard(said === 'off' ? 'slow' : 'smaller');
  }

  /** In a photo time stands still, as it does in the file that comes out of it. */
  const isMoving = (it: Dressed) => it.moves && !!source && 'videoWidth' in source;

  let next = requestAnimationFrame(function each() {
    if (gone) return;
    next = requestAnimationFrame(each);
    const video = source && 'videoWidth' in source ? source : null;
    if (!stale && !(video && video.currentTime !== seen) && !isMoving(worn) && !(split && isMoving(coming))) return;
    stale = false;
    draw();
  });

  const onLost = (e: Event) => {
    e.preventDefault();
    if (gone) return;
    heard('lost');
  };
  canvas.addEventListener('webglcontextlost', onLost);

  const dress = (it: Worn | null): Dressed => {
    if (!it) return NOTHING;
    const pictures = it.pictures.map((bytes) => kit.open(bytes));
    if (pictures.some((p) => !p)) {
      pictures.forEach((p) => p && kit.drop(p));
      throw new Error('a picture of a filter does not open');
    }
    try {
      return { lens: makeLens(kit, it.program, pictures as Image[]), controls: it.controls, moves: it.program.moves };
    } catch (e) {
      pictures.forEach((p) => kit.drop(p!));
      throw e;
    }
  };
  const undress = (it: Dressed) => it.lens?.drop();
  const change = <A extends unknown[]>(f: (...args: A) => void) => (...args: A) => {
    if (gone) return;
    f(...args);
    stale = true;
  };

  return {
    resize: change(({ width, height }) => {
      const [w, h] = [Math.max(1, Math.round(width)), Math.max(1, Math.round(height))];
      if (canvas.width === w && canvas.height === h) return;
      [canvas.width, canvas.height] = [w, h];
      screen?.delete();
      screen = null;
    }),
    look: change((to, { whole = false, mirrored = false } = {}) => {
      how = { whole, mirrored };
      if (to === source) return;
      source = to;
      seen = -1;
      if (frame) kit.drop(frame);
      frame = null;
    }),
    wear: change((it) => {
      const now = dress(it);
      undress(worn);
      worn = now;
      last = null;
      gauge.again();
    }),
    bring: change((it) => {
      const now = dress(it);
      undress(coming);
      coming = now;
    }),
    settle: change(() => {
      undress(worn);
      [worn, coming, split, last] = [coming, NOTHING, 0, null];
      gauge.again();
    }),
    split: change((at) => {
      split = Math.min(1, Math.max(-1, at));
    }),
    turn: change((controls) => {
      worn = { ...worn, controls };
    }),
    seed: change((v) => {
      seed = v;
    }),
    touch: change((at) => {
      touched = at;
    }),
    bare: change((v) => {
      bare = v;
    }),
    hear: (f) => {
      heard = f;
    },
    took: () => last,
    drop() {
      if (gone) return;
      gone = true;
      cancelAnimationFrame(next);
      canvas.removeEventListener('webglcontextlost', onLost);
      undress(worn);
      undress(coming);
      if (frame) kit.drop(frame);
      screen?.delete();
      card.releaseResourcesAndAbandonContext();
      card.delete();
      // A page has only so many of them, and one that nobody holds is not known to be free until much later.
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
