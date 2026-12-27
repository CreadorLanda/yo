/**
 * What a mod has without importing it. There is no page and no Node here: no `window`,
 * no `document`, no `fetch` of the browser (that one is in `@zwosocial/mod/net`).
 */
declare function setTimeout(run: () => void, ms?: number): number;
declare function clearTimeout(timer: number | undefined): void;
/** At most sixty times a second. For what moves there is `onFrame` of a `Canvas`, and `Animated`. */
declare function setInterval(run: () => void, ms?: number): number;
declare function clearInterval(timer: number | undefined): void;
declare function queueMicrotask(run: () => void): void;
declare function structuredClone<T>(value: T): T;
declare var performance: { now(): number };

interface Console {
  log(...what: unknown[]): void;
  info(...what: unknown[]): void;
  warn(...what: unknown[]): void;
  error(...what: unknown[]): void;
}
/** Written in the console of the Studio, and in the one of developer mode on the phone. */
declare var console: Console;
