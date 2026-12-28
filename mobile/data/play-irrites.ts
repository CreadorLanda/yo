import type { IrritesEvent, IrritesMove, IrritesStep, LudoSeat } from '@/data/api/play';
import { LUDO_FALLS, LUDO_HOME, LUDO_STEP } from '@/data/play-ludo';

/**
 * What a turn of Não te irrites looks like: two dice, a cap for each, and the
 * bonus that comes of it, one after the other. Pure. The rules are the server's
 * (engine/irrites.go), which says what each move does. The board has the shape
 * of that of Ludo (play-ludo.ts).
 */

const put = (seats: readonly LudoSeat[], at: (seat: number, piece: number, was: number) => number): LudoSeat[] =>
  seats.map((s, i) => ({ ...s, pieces: s.pieces.map((was, n) => at(i, n, was)) }));
const isSent = (step: IrritesMove, user: string, piece: number) => step.sent?.find((x) => x.by === user && x.piece === piece);

/** The seats after this move. */
export const played = (seats: readonly LudoSeat[], seat: number, step: IrritesMove): LudoSeat[] =>
  put(seats, (i, n, was) => (i === seat ? (n === step.piece ? step.to : n === step.also ? 0 : was) : isSent(step, seats[i].user_id, n) ? LUDO_HOME : was));

/** The seats as they were when only the first `k` moves of this event had been made. */
export function seatsAt(seats: readonly LudoSeat[], event: IrritesEvent, k: number): LudoSeat[] {
  const seat = seats.findIndex((s) => s.user_id === event.by);
  return (event.steps ?? []).slice(Math.max(0, k)).reduceRight<LudoSeat[]>(
    (now, step) => put(now, (i, n, was) => (i === seat ? (n === step.piece ? step.from : n === step.also ? LUDO_HOME : was) : (isSent(step, now[i].user_id, n)?.from ?? was))),
    [...seats],
  );
}

/** A cap sent back: it is knocked up and flies to its base. */
export const CAP_FLIES = 620;
/** Between one move and the next. */
const BREATH = 160;
/** How long a cap takes to go over one square, in milliseconds. A bonus is long, and goes faster. */
export const capStep = (step: IrritesStep) => (step.from === LUDO_HOME ? LUDO_STEP * 2.4 : step.bonus ? 72 : LUDO_STEP);
export const capWalks = (step: IrritesStep) => capStep(step) * (step.from === LUDO_HOME ? 1 : step.to - step.from);
export const stepLasts = (step: IrritesStep) => capWalks(step) + (step.sent?.length ? CAP_FLIES : 0) + BREATH;

/** How long it takes to show what happened. */
export const irritesLasts = (e: IrritesEvent): number => (e.kind === 'roll' ? LUDO_FALLS : 0) + (e.steps ?? []).reduce((sum, s) => sum + stepLasts(s), 0);

/** Which of the dice have been played: `left` is what has not, in any order. */
export function usedDice(dice: readonly number[], left: readonly number[]): boolean[] {
  const rest = [...left];
  return dice.map((d) => {
    const i = rest.indexOf(d);
    if (i >= 0) rest.splice(i, 1);
    return i < 0;
  });
}
