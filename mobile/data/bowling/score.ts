/**
 * Ten-pin scoring. Everything is derived from the flat list of rolls, so there
 * is no second copy of the score that could disagree with it.
 */

export const PINS = 10;
export const FRAMES = 10;

export interface FrameView {
  /** What the score sheet shows per ball: "X", "/", "–" or the pin count. */
  marks: string[];
  /** Running total, or null while a strike or spare still waits for its bonus. */
  total: number | null;
}

export interface GameView {
  frames: FrameView[];
  /** 0-based frame being played; the last one once the game is over. */
  current: number;
  /** All ten pins go back up before the next ball. */
  rerack: boolean;
  done: boolean;
  /** Points that are already certain. */
  score: number;
  strikes: number;
}

const mark = (pins: number) => (pins === 0 ? '–' : String(pins));

export function viewGame(rolls: readonly number[]): GameView {
  const frames: FrameView[] = [];
  let i = 0;
  let score = 0;
  let certain = true;
  let strikes = 0;
  let current = FRAMES - 1;
  let rerack = true;
  let done = false;

  for (let f = 0; f < FRAMES; f++) {
    const last = f === FRAMES - 1;
    const a = rolls[i];
    const b = rolls[i + 1];
    const c = rolls[i + 2];
    const strike = a === PINS;
    const spare = !strike && a !== undefined && b !== undefined && a + b === PINS;
    const marks: string[] = [];
    if (a !== undefined) marks.push(strike ? 'X' : mark(a));
    if (b !== undefined && (!strike || last)) {
      marks.push(spare ? '/' : b === PINS ? 'X' : mark(b));
    }
    if (last && c !== undefined && (strike || spare)) {
      const secondOfPair = strike && b !== PINS;
      marks.push(secondOfPair && b + c === PINS ? '/' : c === PINS ? 'X' : mark(c));
    }
    strikes += marks.filter((m) => m === 'X').length;

    const bonus = strike || spare;
    const complete = b !== undefined && (!bonus || c !== undefined);
    if (complete && certain) score += a + b + (bonus ? c : 0);
    else certain = false;
    frames.push({ marks, total: complete && certain ? score : null });

    if (last) {
      done = complete;
      // Mid-frame, a new rack only follows a strike or a spare.
      if (a !== undefined) {
        rerack = b === undefined ? strike : spare || b === PINS;
      }
      break;
    }
    if (a === undefined || (!strike && b === undefined)) {
      current = f;
      rerack = a === undefined;
      for (let k = f + 1; k < FRAMES; k++) frames.push({ marks: [], total: null });
      break;
    }
    i += strike ? 1 : 2;
  }
  return { frames, current, rerack, done, score, strikes };
}
