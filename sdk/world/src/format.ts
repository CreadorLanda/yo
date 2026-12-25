import type { Both, Chosen, V3 } from './piece.ts';

/** The world file, as docs/tech/worlds.md says it. */

export type Ground = 'grass' | 'dry' | 'sand' | 'red' | 'earth' | 'stone' | 'path' | 'snow' | 'mud' | 'moss' | 'flowers' | 'tiles';
/** In the order of the numbers in `paint`. */
export const GROUNDS: readonly Ground[] = ['grass', 'dry', 'sand', 'red', 'earth', 'stone', 'path', 'snow', 'mud', 'moss', 'flowers', 'tiles'];

export type SkyLook = 'theme' | 'morning' | 'noon' | 'sunset' | 'night' | 'storm' | 'dream';

export type Land = {
  side: number;
  cells: number;
  /** Metres, row by row from north to south. (cells + 1)² of them. */
  heights: Float32Array;
  paint: Uint8Array;
  water: number | null;
  beyond: 'sea' | 'sand' | 'hills' | 'nothing';
};

export type Sky = { look: SkyLook; clouds: number; haze: number; wind: number };

export type Does = {
  move?: { by: V3; in: number; wait?: number; ease?: 'soft' | 'even' | 'snap'; way?: 'back' | 'loop' | 'once'; late?: number };
  spin?: { in: number; around?: 'x' | 'y' | 'z'; late?: number };
  swing?: { angle: number; in: number; around?: 'x' | 'z'; late?: number };
  blink?: { on: number; off: number; late?: number };
  crumble?: { after: number; back: number };
  bounce?: { high: number };
  push?: { by: V3 };
  slip?: { much: number };
  take?: { gives?: Record<string, number>; back?: number };
  check?: { n: number };
  hurt?: { how?: 'back' | 'out'; push?: number };
  finish?: Record<string, never>;
  send?: { to: string };
  opens?: { by: V3; when: 'near' | 'button' | Record<string, number>; button?: string; stays?: number };
  button?: { for: string };
  says?: { text: Both; near?: number };
  sits?: Record<string, never>;
  rides?: { speed: number; seats: number; kind: 'car' | 'boat' | 'kite' };
  sound?: { file: string; near?: number };
};

export type Thing = {
  id: string;
  piece: string;
  at: V3;
  turn?: number;
  tilt?: [x: number, z: number];
  size?: number | V3;
  color?: string;
  name?: string;
  tags?: readonly string[];
  with?: Chosen;
  does?: Does;
  /** False: it falls, rolls and is pushed. */
  still?: boolean;
  /** Seen, and not touched. */
  ghost?: boolean;
};

export type WorldFile = {
  name: string;
  land: Land | null;
  sky: Sky;
  starts: readonly { at: V3; turn: number }[];
  things: readonly Thing[];
};
