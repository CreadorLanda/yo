/**
 * The panel that takes the keyboard's place under a conversation. The numbers
 * only, so they can be tested without a phone.
 */

/** Less than this is a bar of suggestions over a keyboard that is plugged in. */
const LEAST = 180;
/** What it may cover of the window. */
const MOST = 0.6;
const GUESS = 0.38;
/** A finger faster than this is throwing it. */
const THROWN = 600;
/** How far ahead of the finger it is judged. */
const AHEAD = 0.12;

/** How high the conversation stands: over the keyboard or over the panel, whichever is higher. */
export function liftOf(keyboard: number, dock: number): number {
  'worklet';
  return Math.max(keyboard, dock);
}

/** How tall the panel is, given how high the keyboard last took the conversation. */
export function restOf(keyboard: number, window: number): number {
  'worklet';
  const wanted = keyboard >= LEAST ? keyboard : Math.max(280, window * GUESS);
  return Math.min(wanted, window * MOST);
}

/** How far up it can be taken, in a window this tall. */
export function tallOf(window: number): number {
  return Math.round(window * MOST);
}

/** Where it stops when the finger lets it go at `at`, moving down at `velocity`: gone, as tall as the keyboard, or grown to `tall`. */
export function settleAt({ at, velocity, rest, tall }: { at: number; velocity: number; rest: number; tall: number }): number {
  'worklet';
  const then = at - velocity * AHEAD;
  if (at > rest) {
    if (velocity < -THROWN) return tall;
    return then > (rest + tall) / 2 ? tall : then > rest / 2 ? rest : 0;
  }
  if (velocity > THROWN) return 0;
  if (velocity < -THROWN) return rest;
  return then > rest / 2 ? rest : 0;
}
