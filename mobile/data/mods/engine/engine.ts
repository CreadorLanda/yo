/** What an engine is to the app, on a phone and in a browser. */

/** Why an engine is over: the app stopped it, it took too long, it called itself too deep, its script does not load, or it broke. */
export type EngineEnd = 'stopped' | 'time' | 'depth' | 'load' | 'broken';

export type EngineEars = {
  /** The script says something, in the JSON of the runtime. */
  say: (text: string) => void;
  /** Something in it failed and it goes on: what, and where, in lines. */
  failed: (text: string) => void;
  /** Once, and nothing after it. */
  ended: (why: EngineEnd, detail: string) => void;
};

export type Engine = {
  tell: (text: string) => void;
  /** One picture of a canvas, as numbers. Empty when there is nothing to draw. */
  frame: (view: number, time: number) => Promise<ArrayBuffer>;
  stop: () => void;
  /** What the script holds, in bytes. */
  held: () => number;
  /** How much of the last second it worked, from 0 to 1. */
  busy: () => number;
};

/** The runtime first, and then the script of the creator. After them nothing can be made out of text. */
export type EngineScript = { runtime: string; name: string; source: string };

/** How long each thing may take, in milliseconds: `Limits` in modules/zwo-engine/cpp/engine.hpp. */
export const LIMITS = { load: 1500, event: 400, frame: 120 };
/** A script may work this share of the time for ever, and all of it for `AT_ONCE` milliseconds, as in engine.cpp. */
export const SHARE = 0.75;
export const AT_ONCE = 6000;
