import type { HybridObject } from 'react-native-nitro-modules';

/** Why an engine is over: see `End` in cpp/mod-engine.hpp. */
export type EngineEnd = 'stopped' | 'time' | 'depth' | 'load' | 'broken';

/**
 * One mod at work, in a box and on a thread of its own (cpp/mod-engine.hpp). An
 * engine is started once; for another try there is another engine.
 */
export interface ModEngine extends HybridObject<{ ios: 'c++'; android: 'c++' }> {
  /** `ended` is called once, and nothing after it. */
  start(
    runtime: string,
    name: string,
    script: string,
    say: (text: string) => void,
    failed: (text: string) => void,
    ended: (why: EngineEnd, detail: string) => void,
  ): void;
  tell(text: string): void;
  /** One picture of a canvas, as numbers. Empty when there is nothing to draw. */
  frame(view: number, time: number): Promise<ArrayBuffer>;
  stop(): void;
  /** What the script holds, in bytes. */
  readonly held: number;
  /** How much of the last second it worked, from 0 to 1. */
  readonly busy: number;
}
