import type { Sky, SkyLook } from './format.ts';
import type { Item } from './item.ts';
import type { V3 } from './piece.ts';
import type { Mood, Move, Puff } from './seen.ts';
import type { Somebody } from './somebody.ts';
import type { Playing } from './api.ts';

/**
 * What a phone shows its person, and plays to them. The part that decides tells it what happened, and never asks it
 * anything. In a test there is one that writes it down.
 */
export interface Face {
  add(item: Item): void;
  /** Its colour is another, or it is another thing altogether. */
  dress(item: Item): void;
  drop(item: Item): void;
  join(who: Somebody): void;
  /** They look different, or have something else in their hands. */
  change(who: Somebody): void;
  leave(who: Somebody): void;

  puff(kind: Puff, at: V3, how?: { color?: string; much?: number; way?: V3 }): void;
  /** `near`: metres from which it is no longer heard. Without `at`, it is in the head of whoever plays. */
  sound(name: string, how?: { at?: V3; on?: Item; near?: number; loud?: number; pitch?: number; loop?: boolean }): Playing;
  music(file: string | null, loud: number): void;
  /** What a game puts its own sounds in, once there may be any. */
  readonly audio: { context: AudioContext; out: AudioNode } | null;
  haptic(kind: 'light' | 'firm' | 'win'): void;
  shake(much: number): void;
  /** The short way between falling and being back. */
  wipe(): void;

  say(who: Somebody, words: string): void;
  play(who: Somebody, move: Move): void;
  mood(who: Somebody, mood: Mood): void;
  landed(who: Somebody, from: number): void;
  wet(at: V3, much: number): void;

  title(words: string, small: string, seconds: number): void;
  message(words: string, seconds: number): void;
  count(left: number): void;
  /** Seconds that are left, or null. */
  clock(left: number | null): void;
  points(name: string, how: { value: number; words: string; of?: number; icon?: string } | null): void;
  arrow(id: string, to: { at: V3; words: string; color: string; look?: string } | null): void;
  places(rows: readonly { id: string; name: string; color: string; value: string; me: boolean; look: string }[] | null): void;
  /** What a thing says to whoever is near it. */
  bubble(item: Item, words: string | null): void;
  /** What the button beside the thumb does now, or null. */
  act(what: { words: string; icon: string } | null): void;
  button(id: string, how: { words: string; icon?: string; key?: string; ready: boolean } | null): void;
  phrases(all: readonly string[]): void;
  /** Whoever won, in their order, looking that way. Null when it is over. */
  podium(who: readonly Somebody[] | null, turn: number, words?: { big: string; small: string } | null): void;
  sky(sky: Sky & { look: SkyLook }): void;
  /** A small picture of the face of somebody who looks like that. */
  portrait(look: string): Promise<string>;
  /** While a world is being made, its ground is another one: `shaped` where it is, or a new one. */
  land(shaped: boolean): void;
}

const quiet: Playing = { stop() {}, loud() {} };
const nothing = () => {};
/** A phone with nobody looking at it. */
export const NOBODY: Face = {
  add: nothing,
  dress: nothing,
  drop: nothing,
  join: nothing,
  change: nothing,
  leave: nothing,
  puff: nothing,
  sound: () => quiet,
  music: nothing,
  haptic: nothing,
  shake: nothing,
  wipe: nothing,
  say: nothing,
  play: nothing,
  mood: nothing,
  landed: nothing,
  wet: nothing,
  title: nothing,
  message: nothing,
  count: nothing,
  clock: nothing,
  points: nothing,
  arrow: nothing,
  places: nothing,
  bubble: nothing,
  act: nothing,
  button: nothing,
  phrases: nothing,
  podium: nothing,
  sky: nothing,
  portrait: async () => '',
  audio: null,
  land: nothing,
};
