import { laid, numbersOf, type Moment, type Program } from '@/data/lens/program';

/**
 * Draws a program over a picture. It knows nothing of who holds the brush: a kit
 * says how that is done with CanvasKit (`kit-canvas.ts`) or with React Native
 * Skia (`kit-skia.ts`). Our module does the same in C++, from the same program
 * (modules/zwo-lens/cpp/lens.cpp), and has to go on doing the same.
 */
export type Tile = 'clamp' | 'repeat' | 'empty';
export type Place = { sx: number; sy: number; x: number; y: number };
export type Size = { width: number; height: number };

export type Kit<Image, Shader, Effect> = {
  /** Throws `BadShader` with what the compiler says. */
  effect: (sksl: string) => Effect;
  /** Its uniforms, in the order it wants their numbers. */
  asks: (effect: Effect) => string[];
  shade: (effect: Effect, numbers: number[], looks: Shader[]) => Shader;
  /** A picture as something to look at. `small`: it may be drawn much smaller than it is. */
  look: (image: Image, how: { tile: Tile; small: boolean; place?: Place }) => Shader;
  sizeOf: (image: Image) => Size;
  /** Draws on a picture of its own. */
  flat: (shader: Shader, size: Size) => Image;
  drop: (what: Image | Shader | Effect) => void;
};

export class BadShader extends Error {
  constructor(public said: string) {
    super('a shader does not compile');
  }
}

export type Lens<Image, Shader> = {
  /** `put` gets what gives the colour of each point, and must be done with it when it returns. */
  draw: (frame: Image, now: Moment, put: (shader: Shader) => void) => void;
  drop: () => void;
};

/** Compiles a program. Its pictures are given in its own order, and are the lens's to drop. */
export function makeLens<Image, Shader, Effect>(kit: Kit<Image, Shader, Effect>, program: Program, pictures: readonly Image[]): Lens<Image, Shader> {
  const made: Effect[] = [];
  try {
    for (const stage of program.stages) made.push(kit.effect(stage.sksl));
  } catch (e) {
    made.forEach(kit.drop);
    throw e;
  }
  const sizes = pictures.map(kit.sizeOf);
  const stages = program.stages.map((stage, i) => {
    const byName = new Map(stage.uniforms.map((u) => [u.name, u.source]));
    // The order is the card's, not ours.
    return { ...stage, effect: made[i], sources: kit.asks(made[i]).map((name) => byName.get(name)!) };
  });
  return {
    draw(frame, now, put) {
      const shaders: Shader[] = [];
      const images: Image[] = [];
      const keep = (shader: Shader) => {
        shaders.push(shader);
        return shader;
      };
      const size = { width: now.width, height: now.height };
      const own = kit.sizeOf(frame);
      let before = keep(kit.look(frame, { tile: 'clamp', small: own.width > size.width * 1.5, place: laid('fill', own, size) }));
      let drawn = own.width === size.width && own.height === size.height;
      try {
        for (const stage of stages) {
          if (stage.around && !drawn) {
            const picture = kit.flat(before, size);
            images.push(picture);
            before = keep(kit.look(picture, { tile: 'clamp', small: false }));
          }
          const looks = stage.looks.map((look) => {
            if (look.of === 'image') return before;
            const place = look.fit ? laid(look.fit, sizes[look.picture], size) : undefined;
            const tile = look.table || (look.fit && look.fit !== 'contain') ? 'clamp' : look.fit ? 'empty' : 'repeat';
            // Only what is laid by us is known to be drawn smaller. Of what a shader looks at by itself, a card would
            // choose the size and the processor would not.
            return keep(kit.look(pictures[look.picture], { tile, small: !!place && (place.sx < 1 || place.sy < 1), ...(place ? { place } : {}) }));
          });
          before = keep(kit.shade(stage.effect, stage.sources.flatMap((s) => numbersOf(s, now, sizes)), looks));
          drawn = false;
        }
        put(before);
      } finally {
        shaders.forEach(kit.drop);
        images.forEach(kit.drop);
      }
    },
    drop() {
      made.forEach(kit.drop);
      pictures.forEach(kit.drop);
    },
  };
}
