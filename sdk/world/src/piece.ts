import type { AnimationClip, BufferGeometry, Object3D } from 'three';

/**
 * A piece of the kit: what it looks like, and what of it can be touched. It is made
 * of numbers, so it knows nothing of the world it is in, and the same function serves
 * the game, the editor and the pictures of the catalogue.
 */

export type Both = { pt: string; en: string };
export type V3 = [x: number, y: number, z: number];

export type Group = 'nature' | 'land' | 'houses' | 'street' | 'play' | 'things' | 'light' | 'water' | 'rides';

/** Something of a piece that whoever builds may choose. */
export type Option =
  | { kind: 'number'; name: Both; min: number; max: number; start: number; step?: number }
  | { kind: 'one'; name: Both; of: readonly { id: string; name: Both }[]; start: string }
  | { kind: 'yes'; name: Both; start: boolean }
  | { kind: 'text'; name: Both; most: number; start: string };
export type Chosen = Readonly<Record<string, number | string | boolean>>;

/**
 * How a surface answers to the light. The colour is in the points of the shape, and so is
 * how much of the colour of the thing goes over it, so that a house can have walls of any
 * colour and a door of its own.
 */
export type Surface =
  /** Walls, wood, stone, skin, plastic: nearly everything. */
  | 'body'
  /** Leaves and cloth: light goes through, and the wind moves it. */
  | 'leaf'
  | 'glass'
  | 'metal'
  /** Gives light of its own: a lamp, a window at night, a coin. */
  | 'glow'
  /** Water that comes down a cliff, its mist, and light in the air: see `falling`, `mist` and `bow` in `clay.ts`. */
  | 'falls';

/**
 * A shape has `position`, `normal`, an index and two more attributes of four bytes for each point:
 *
 * - `color`: red, green and blue as on a screen (sRGB), and how much of the light of the sky gets there (255 is all of it).
 * - `more`: how much of the colour of the thing goes over it; how much the wind moves it; how much it shines (on a leaf: how much
 *   it is many leaves, and not one); and the light it gives, where 1 to 127 is always and 128 to 255 is only when it is dark, as a window does.
 *
 * `clay.ts` makes all of it out of round shapes. A geometry of three.js without `more` is taken too, with what it has: `color`,
 * `tint` (0 to 1) and `sway` (0 to 1).
 */
export type Part = {
  shape: BufferGeometry;
  surface: Surface;
  /** It turns by itself around a place of the piece, one turn in so many seconds: the blades of a fan, the light in a portal. */
  turns?: { around: 'x' | 'y' | 'z'; in: number; at: V3 };
};

/**
 * What can be touched, in the measures of the piece. `at` is the middle of a box and of a ball, and the middle of the bottom of a
 * post and of a cone, which stand up from there. How `round` a box is says how it is drawn: whoever moves is round already, and
 * goes smoothly along any of them.
 */
export type Solid =
  | { kind: 'box'; half: V3; at?: V3; turn?: number; tilt?: [x: number, z: number]; round?: number }
  | { kind: 'ball'; r: number; at?: V3 }
  | { kind: 'post'; r: number; high: number; at?: V3; tilt?: [x: number, z: number] }
  | { kind: 'cone'; r: number; high: number; at?: V3 }
  /** Points of a shape with no hollows. */
  | { kind: 'hull'; points: Float32Array }
  /** Any shape at all. It costs more, and only for what never moves. */
  | { kind: 'mesh'; points: Float32Array; corners: Uint32Array };

export type Made = {
  parts: Part[];
  solid: Solid[];
  /** Lamps that light what is around them: the nearest few to the person are real, and the others are painted. */
  lamps?: { at: V3; color: string; reach: number }[];
  /** Where things happen in it: where one sits, holds it, comes out of the door, where the smoke comes from. */
  spots?: Record<string, { at: V3; turn?: number }>;
};

export type Piece = {
  /** `tree.baobab`: what it is, and which one. Never changes: worlds are written with it. */
  id: string;
  group: Group;
  name: Both;
  /** What somebody would write to find it, in both languages. */
  words?: string;
  /** Wide, high and deep, as it comes. */
  size: V3;
  /** The lowest and the highest corner of what is seen of it, from the place that it is held by (`at`), as it comes. */
  readonly box?: readonly [V3, V3];
  /** The colour of the thing when nobody chose one. */
  color?: string;
  options?: Record<string, Option>;
  /** What it does from the beginning, in the words of `Does`: a coin is taken, a spring throws. */
  does?: Record<string, unknown>;
  /** As a body: how heavy it is, in kilos, and how much it bounces and slides, 0 to 1. Only for what can be moved. */
  body?: { kilos: number; bounce?: number; slide?: number };
  /** It came from a file (`model.ts`): this is what is seen of it, and what moves in it by itself. `make` only says what can be touched. */
  model?: { scene: Object3D; plays: AnimationClip | null };
  /** Makes it. Called once for each set of options, and then drawn as many times as it is wanted. `detail`: 0 for far away, 1 for near. */
  make(chosen: Chosen, detail: 0 | 1): Made;
};
