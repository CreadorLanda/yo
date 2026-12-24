import type { LifeCar, LifeEvent, LifeNote, LifeSquare } from '@/data/api/play';

/**
 * The parts of Kota that are decisions rather than pictures: how large the road
 * is drawn, how long a turn takes to watch, and what is said of it.
 */

/** The road, in squares. */
export const COLS = 8;
export const ROWS = 7;
/** What lies under the road: whose turn it is, the wheel, and what there is to choose. */
export const PANEL = 176;
export const MOST_WIDE = 640;

/** One square of the road in the room there is. */
export function squareSize(width: number, height: number, edge: number): number {
  return Math.max(16, Math.floor(Math.min((Math.min(width, MOST_WIDE) - edge * 2) / COLS, (height - PANEL) / ROWS)));
}

/** How long the wheel turns, and how long a car takes over each square. */
export const WHEEL_MS = 1300;
export const STEP_MS = 170;

/** How long this takes to watch. With reduced motion there is nothing to wait for. */
export function watchMs(event: LifeEvent, still: boolean): number {
  return still || !event.roll ? 0 : WHEEL_MS + Math.max(0, (event.path?.length ?? 1) - 1) * STEP_MS;
}

/** The least turn of the wheel, clockwise, that is at least three times round and ends with `roll` under the pointer. */
export function wheelTo(from: number, roll: number, numbers = 10): number {
  const rest = (((-(roll - 1) * 360) / numbers) % 360 + 360) % 360;
  const at = ((from % 360) + 360) % 360;
  return from + 1080 + ((rest - at + 360) % 360);
}

/** Where a car stands on its square, in squares from the middle, so that all on it can be seen. */
export function parked(cars: readonly LifeCar[], id: string): { dx: number; dy: number } {
  const car = cars.find((c) => c.user_id === id);
  const here = cars.filter((c) => c.at === car?.at);
  if (here.length < 2) return { dx: 0, dy: 0 };
  const i = here.findIndex((c) => c.user_id === id);
  return { dx: i % 2 ? 0.16 : -0.16, dy: (i - (here.length - 1) / 2) * Math.min(0.36, 0.76 / (here.length - 1)) };
}

/** Whether a car on this square looks to the left: the way the road goes on. */
export function looksLeft(road: readonly LifeSquare[], at: number): boolean {
  const here = road[at];
  const next = road[here?.to?.[0] ?? -1];
  if (here && next && next.x !== here.x) return next.x < here.x;
  // At the end of a row the road turns back.
  return !!here && here.x > COLS / 2;
}

/** An amount with its sign, with a real minus. */
export const signed = (n: number) => (n < 0 ? `\u2212${-n}` : `+${n}`);

/** The i18n key of what happened, and what goes in it. `what` is itself a key. */
export function noteKey({ kind, id, n = 0 }: LifeNote): { key: string; n: string; what?: string } {
  switch (kind) {
    case 'event':
      return { key: 'play.life_event', n: signed(n), what: `play.life_ev_${id}` };
    case 'career':
      return { key: 'play.life_did_career', n: String(n), what: `play.life_job_${id}` };
    case 'house':
      return id === 'rent'
        ? { key: 'play.life_did_rent', n: String(-n) }
        : { key: 'play.life_did_house', n: signed(n), what: `play.life_house_${id}` };
    case 'path':
    case 'marry':
    case 'lane':
      return { key: `play.life_did_${kind}_${id}`, n: signed(n) };
    case 'loan':
    case 'baby':
      return { key: `play.life_did_${kind}`, n: String(n) };
    case 'repay':
      return { key: 'play.life_did_repay', n: String(-n) };
    default:
      return { key: `play.life_did_${kind}`, n: signed(n) };
  }
}

/** The richest first once it is counted, the order of play until then. */
export function ranking(cars: readonly LifeCar[]): LifeCar[] {
  return [...cars].sort((a, b) => (b.total ?? 0) - (a.total ?? 0) || (a.retired ?? 0) - (b.retired ?? 0));
}

export const passengers = (car: Pick<LifeCar, 'married' | 'kids'>) => car.kids + (car.married ? 1 : 0);
