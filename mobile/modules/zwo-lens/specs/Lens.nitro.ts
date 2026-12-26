import type { HybridObject } from 'react-native-nitro-modules';

/**
 * What a person sees through: which filter is on, which one is coming in, and
 * what the finger does (cpp/worn.hpp). The camera, a photo, a video and a live
 * each draw with the lens whose key they were given.
 *
 * All of it can be called from the thread that moves the screen, so an edge
 * between two filters follows the finger without going through JavaScript.
 */
export interface Lens extends HybridObject<{ ios: 'c++'; android: 'c++' }> {
  readonly key: string;

  /** Puts a program on (data/lens/program.ts), with the files of its pictures. An empty one is no filter. */
  wear(program: string, pictures: string[], controls: number[]): void;
  /** Makes another one ready to come in from a side as `split` leaves 0. */
  bring(program: string, pictures: string[], controls: number[]): void;
  /** The one that was coming in is now the one that is worn, and `split` is 0 again. */
  settle(): void;
  /** To be compiled before anybody wears it. */
  prepare(program: string, pictures: string[]): void;
  /** Where the controls of what is worn are. */
  turn(controls: number[]): void;

  /** How far the other one has come: from 0 to 1 from the left, and from 0 to -1 from the right. */
  split: number;
  /** The picture as it was, while it is true. */
  bare: boolean;
  /** From 0 to 1, one for each photo or video. */
  seed: number;
  /** Where a finger is, from 0 to 1. Below 0 when there is none. */
  touch(x: number, y: number): void;

  /**
   * What happens where it is drawn: `smaller`, `slow`, `bad` (cpp/drawer.hpp),
   * `stuck` and `broken`, when the camera has to go on without us.
   */
  hear(heard: (what: string, why: string) => void): void;
}
