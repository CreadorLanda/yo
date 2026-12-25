import type { Group as Node3, Material, Object3D, PerspectiveCamera, Vector3 } from 'three';
import type { Land, Sky, SkyLook } from './format.ts';
import type { PersonLook } from './look.ts';
import type { Surface, V3 } from './piece.ts';

/**
 * What is between the part that decides (physics, rules, friends) and the part that is
 * seen (light, bodies, ground, effects). The first tells the second how things are in
 * each picture, and never the other way round, so a world runs in Node with nothing
 * seen at all.
 */

/** How much is drawn. 3 is everything; 0 is for the cheapest phone that runs the app. */
export type Detail = 0 | 1 | 2 | 3;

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
  /** The lamps, the sun and its shadows. */
  readonly node: Object3D;
  /** Shadows go with the person, and what is far has painted ones. */
  update(t: number, around: Vector3, camera: PerspectiveCamera): void;
  detail(is: Detail): void;
  drop(): void;
}

export type Doing = 'stand' | 'walk' | 'run' | 'jump' | 'fall' | 'swim' | 'climb' | 'sit' | 'ride' | 'out';
export type Move = 'wave' | 'cheer' | 'dance' | 'clap' | 'point' | 'laugh' | 'cry' | 'bow' | 'sleep' | 'throw' | 'kick' | 'push';
export type Mood = 'calm' | 'happy' | 'shout' | 'sad' | 'wow';

/** How somebody is in this picture. The body goes from one way of being to the next by itself. */
export type Now = {
  at: Vector3;
  /** Degrees, around `y`. */
  turn: number;
  doing: Doing;
  /** Metres a second along the ground, and up. */
  speed: number;
  rise: number;
  /** The slope that they stand on, for the feet and the back. */
  slope?: Vector3;
  /** Somewhere to look at. */
  eyes?: Vector3 | null;
  /** They are holding something in front of them, or over their head. */
  holds?: 'front' | 'high' | null;
  size?: number;
  /** 0 to 1: the network of this person fell, and they are drawn faded. */
  gone?: number;
};

export interface Body {
  dress(look: PersonLook): void;
  show(now: Now): void;
  play(move: Move | null): void;
  mood(is: Mood): void;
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
  /** Pieces that stand on grass push it aside, and so do people. */
  update(t: number, dt: number, around: Vector3, feet: readonly Vector3[]): void;
  /** Something fell in the water, or walks in it. */
  wet(at: Vector3, how: number): void;
  detail(is: Detail): void;
  drop(): void;
}

export interface Air {
  readonly node: Node3;
  update(t: number, dt: number, camera: PerspectiveCamera): void;
  detail(is: Detail): void;
  drop(): void;
}

export type Puff = 'dust' | 'splash' | 'sparkle' | 'confetti' | 'smoke' | 'leaves' | 'ring' | 'hit' | 'petals' | 'bubbles';
export interface Effects {
  readonly node: Node3;
  /** A burst of something. `color` is one of the kit, of the theme or `#RRGGBB`; `much` is 1 for the usual. */
  puff(kind: Puff, at: Vector3, how?: { color?: string; much?: number; way?: Vector3 }): void;
  /** What something leaves behind it while it moves. Answers with how to stop. */
  trail(of: Object3D, how?: { color?: string; wide?: number; lasts?: number }): () => void;
  /** A few words that go up and vanish: `+1`. */
  words(text: string, at: Vector3, how?: { color?: string; big?: number }): void;
  update(t: number, dt: number, camera: PerspectiveCamera): void;
  drop(): void;
}

/** Makes what is seen. `sdk/world/src/seen/index.ts` exports one function of each name. */
export type Seen = {
  makeLight(look: SkyLook, theme: { dark: boolean; main: string; pop: string }, sky: Sky, calm: boolean): Light;
  makePeople(light: Light, most: number): People;
  makeGround(land: Land, light: Light): Ground;
  makeAir(sky: Sky, light: Light, beyond: Land['beyond'], water: number | null): Air;
  makeEffects(light: Light): Effects;
};
