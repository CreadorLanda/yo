import type { BufferGeometry, Group as Node3, Material, Matrix4, Object3D, PerspectiveCamera, Vector3, WebGLRenderer } from 'three';
import type { Land, Sky, SkyLook } from './format.ts';
import type { PersonLook } from './look.ts';
import type { Chosen, Made, Piece, Surface, V3 } from './piece.ts';

/**
 * What is between the part that decides (physics, rules, friends) and the part that is
 * seen (light, bodies, ground, effects). The first tells the second how things are in
 * each picture, and never the other way round, so a world runs in Node with nothing
 * seen at all.
 */

/** How much is drawn. 3 is everything; 0 is for the cheapest phone that runs the app. */
export type Detail = 0 | 1 | 2 | 3;

/** A lamp that is lit: light for what is near it, and a glow around it when it is dark. */
export interface Lamp {
  move(at: V3): void;
  /** 0 to 1: a flame that trembles, a lamp that is switched off. */
  dim(much: number): void;
  drop(): void;
}

/** The light of a world: one sun or one moon, the air, and the colours that go with them. */
export interface Light {
  readonly look: SkyLook;
  readonly dark: boolean;
  /** Where the light comes from. */
  readonly sun: Vector3;
  /** A colour of the kit, of the theme or `#RRGGBB`, as it is in this light. In linear light, 0 to 1. */
  color(name: string): V3;
  /** One material for each surface, shared by everything that has it. */
  surface(kind: Surface): Material;
  /** Whether each point is painted the short way, for a phone that is weak or hot. */
  short(yes: boolean): void;
  /** The same for what others made in this light. */
  shorten(node: Object3D): void;
  /** Any number of them: they are painted into one field of light around the person. */
  lamp(at: V3, color: string, reach: number): Lamp;
  /** A model from somewhere else takes the light, the air and the shadows of this world. */
  dress(model: Object3D): void;
  /** Something that stands still is not where it was: its painted shadow has to be made again. */
  moved(): void;
  /** The lamps, the sun and its shadows. */
  readonly node: Object3D;
  /**
   * Shadows go with the person, and what is far has painted ones. Before each picture. `who`: the middle of whoever it is about,
   * so that leaves do not hide them from the camera.
   */
  update(t: number, around: Vector3, camera: PerspectiveCamera, who?: Vector3 | null): void;
  detail(is: Detail): void;
  drop(): void;
}

/** Something that was put in the world. */
export interface Placed {
  /** Where one sits, where its lamps are, what of it can be touched. */
  readonly made: Made;
  /** Somewhere else. What had never moved is from then on drawn with what moves. */
  move(to: Matrix4): void;
  color(name: string): void;
  /** 1 is all there and 0 is gone; between them it is seen through. */
  fade(much: number): void;
  /** 1 is as bright as it comes, and more is a pulse of light over it: just touched, about to fall. */
  bright(much: number): void;
  drop(): void;
}

/** All the pieces of a world, in a handful of calls however many there are, near ones in detail and far ones not. */
export interface Things {
  readonly node: Node3;
  add(
    piece: Piece,
    how: {
      at: Matrix4;
      with?: Chosen;
      color?: string;
      /** 0 to 1, out of the `id` of the thing, so that no two trees are the same. */
      seed?: number;
      /** It will move in most pictures: a platform, a ball. */
      moves?: boolean;
    },
  ): Placed;
  /** What is first seen from a place, looking one way: which one, where, and which way it faces there. For the editor, which touches things that nobody can touch in the game. */
  pick(from: Vector3, way: Vector3, which?: (it: Placed) => boolean): { it: Placed; at: Vector3; way: Vector3; far: number } | null;
  update(t: number, camera: PerspectiveCamera): void;
  detail(is: Detail): void;
  drop(): void;
}

export type Doing = 'stand' | 'walk' | 'run' | 'jump' | 'fall' | 'swim' | 'climb' | 'sit' | 'ride' | 'out' | 'hang' | 'dive' | 'tumble';
export type Move = 'wave' | 'cheer' | 'dance' | 'clap' | 'point' | 'laugh' | 'cry' | 'bow' | 'sleep' | 'throw' | 'kick' | 'push';
export type Mood = 'calm' | 'happy' | 'shout' | 'sad' | 'wow';

/** How somebody is in this picture. The body goes from one way of being to the next by itself. */
export type Now = {
  /**
   * Where their feet are. For who sits or rides it is the middle of the seat, for who hangs or climbs it is still the feet,
   * and for who swims it is 1.12 m under the water: there the chin is out of it, and the back just below.
   */
  at: Vector3;
  /** Degrees, around `y`. 0 looks to +z, and 90 to +x. */
  turn: number;
  doing: Doing;
  /** Metres a second along the ground, and up. */
  speed: number;
  rise: number;
  /** The slope that they stand on, for the feet and the back. */
  slope?: Vector3;
  /** How high is what is under them, for the shadow that shows where they will land. As high as they are, when it is not said. */
  floor?: number | null;
  /** Somewhere to look at. */
  eyes?: Vector3 | null;
  /** They are holding something in front of them, or over their head. */
  holds?: 'front' | 'high' | null;
  size?: number;
  /** 0 to 1: the network of this person fell, and they are drawn faded. */
  gone?: number;
};

/** How the body of a person is made, in metres, standing with the arms down: where its bones are. */
export type Bones = {
  root: number; spine: number; chest: number; neck: number; head: number;
  shoulderX: number; shoulderY: number; upper: number; fore: number;
  hipX: number; hipY: number; thigh: number; shin: number; ankle: number; toeZ: number;
};
/**
 * People of a game who are not drawn as the kit draws them. They move as everybody does, with bones of their own measure, and are
 * seen in the light of the world.
 */
export type Cast = {
  bones: Bones;
  /** Added to every pose, in its own names (`moves.ts`): arms further out for whoever is wide, `{ lar: 0.4, rar: 0.4 }`. */
  pose?: Readonly<Record<string, number>>;
  /** How long a stride is. 1 is that of the kit: short legs take shorter ones, and more of them. */
  stride?: number;
  /**
   * What somebody who looks like that is made of, in four sizes: near, far, further and smallest. Each has `position`, `normal` (4,
   * normalized), `color` (4, normalized; the last one is how open it lies), `more` (4: what it is, and three numbers for `paint`),
   * `bone` (4), `weigh` (4, normalized) and `uv`, of the same types in all of them. They are taken, and disposed of.
   */
  shapes(look: PersonLook): readonly [BufferGeometry, BufferGeometry, BufferGeometry, BufferGeometry];
  /** The most points and corners that each of the four may have. */
  room: readonly (readonly [points: number, corners: number])[];
  /** Up to eight rows of four numbers for each person, which `paint` reads with `MINE(0)` to `MINE(7)`. Colours in linear light. */
  rows?(look: PersonLook): readonly (readonly [number, number, number, number])[];
  uniforms?: Record<string, { value: unknown }>;
  /**
   * GLSL with `void paint(vec4 more, vec2 uv, vec3 rest, float far, inout vec3 c, inout vec3 n, inout float open, inout float gloss,
   * inout float soft, inout float skin)`: what colour a point is and how light falls on it. `rest` is where it is on the body that
   * stands still. `EYES`, `BROWS` and `MOUTH` are the face as it is now: how open each eye is and where it looks; how high the brows
   * are and how they lean; and the mouth, open, wide, and up at its ends.
   */
  paint: string;
};

export interface Body {
  dress(look: PersonLook): void;
  show(now: Now): void;
  play(move: Move | null): void;
  mood(is: Mood): void;
  /** Their mouth moves for this many seconds. */
  talk(seconds: number): void;
  /** They have just landed, from this high. */
  land(from: number): void;
  /** Where things go that they carry, and what is said over their head. */
  readonly hands: Vector3;
  readonly top: Vector3;
}

export interface People {
  readonly node: Node3;
  join(look: PersonLook): Body;
  leave(body: Body): void;
  update(t: number, dt: number, camera: PerspectiveCamera): void;
  /** A foot comes down. For the sound and for the dust. */
  step: ((body: Body, at: Vector3, hard: number) => void) | null;
  detail(is: Detail): void;
  drop(): void;
}

export interface Ground {
  readonly node: Node3;
  /** The land was shaped, painted or flooded where it is, from one of its points to another. Without them, all of it. Only the editor does this. */
  change(from?: readonly [i0: number, j0: number, i1: number, j1: number]): void;
  /** The sea is this high, for as long as a hand is moving it. The land itself is told when it lets go. */
  flood(water: number): void;
  /** Nothing stands here any more: what `under` did within this circle is gone. */
  bare(at: Vector3, r: number): void;
  /** Pieces that stand on grass push it aside, and so do people. */
  update(t: number, dt: number, around: Vector3, feet: readonly Vector3[], camera: PerspectiveCamera): void;
  /** Something stands here: no grass grows in it, and the ground is darker around its foot. */
  under(at: Vector3, r: number): void;
  /** Something fell in the water, or walks in it. */
  wet(at: Vector3, how: number): void;
  detail(is: Detail): void;
  drop(): void;
}

export interface Air {
  readonly node: Node3;
  update(t: number, dt: number, camera: PerspectiveCamera): void;
  /** A flash of lightning has just been seen, this far away: for the sound of it. */
  thunder: ((far: number) => void) | null;
  detail(is: Detail): void;
  drop(): void;
}

export type Puff = 'dust' | 'splash' | 'sparkle' | 'confetti' | 'smoke' | 'leaves' | 'ring' | 'hit' | 'petals' | 'bubbles' | 'birds' | 'wind';
export interface Effects {
  readonly node: Node3;
  /** A burst of something. `color` is one of the kit, of the theme or `#RRGGBB`; `much` is 1 for the usual. */
  puff(kind: Puff, at: Vector3, how?: { color?: string; much?: number; way?: Vector3 }): void;
  /** Drops on the glass through which one looks, 0 to 1. They run down and are gone. */
  wet(much: number): void;
  /** What something leaves behind it while it moves. Answers with how to stop. */
  trail(of: Object3D, how?: { color?: string; wide?: number; lasts?: number }): () => void;
  /** A few words that go up and vanish: `+1`. */
  words(text: string, at: Vector3, how?: { color?: string; big?: number }): void;
  update(t: number, dt: number, camera: PerspectiveCamera): void;
  drop(): void;
}

/** The colours of whoever plays. */
export type Theme = { dark: boolean; main: string; pop: string };

/** Makes what is seen. `sdk/world/src/seen/index.ts` exports one function of each name. */
export type Seen = {
  /** `gl` is the renderer of the world: the clouds and the shadows of what stands still are painted with it, once. */
  makeLight(gl: WebGLRenderer, look: SkyLook, theme: Theme, sky: Sky, calm: boolean): Light;
  makeThings(light: Light): Things;
  makePeople(light: Light, most: number, cast?: Cast | null): People;
  makeGround(land: Land, light: Light): Ground;
  makeAir(sky: Sky, light: Light, beyond: Land['beyond'], water: number | null): Air;
  makeEffects(light: Light): Effects;
};
