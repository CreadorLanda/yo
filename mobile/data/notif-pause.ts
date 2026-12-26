/**
 * Pausing every notification for a while (#718): how long can be chosen, and
 * how the end of a pause is written. Pure, so `now` and the locale come in.
 */

export const PAUSE_CHOICES = ['30m', '1h', '8h', 'morning', '1w'] as const;
export type PauseChoice = (typeof PAUSE_CHOICES)[number];

/** The hour a pause "until the morning" ends. */
export const MORNING_HOUR = 8;

const SECONDS: Record<Exclude<PauseChoice, 'morning'>, number> = {
  '30m': 30 * 60,
  '1h': 60 * 60,
  '8h': 8 * 60 * 60,
  '1w': 7 * 24 * 60 * 60,
};

/** The next time the clock says eight in the morning, today or tomorrow. */
export function nextMorning(now: Date): Date {
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), MORNING_HOUR);
  if (at.getTime() <= now.getTime()) at.setDate(at.getDate() + 1);
  return at;
}

export function pauseSeconds(choice: PauseChoice, now: Date): number {
  if (choice !== 'morning') return SECONDS[choice];
  return Math.ceil((nextMorning(now).getTime() - now.getTime()) / 1000);
}

/** The end of a pause: the time alone when it is today, else with its date. */
export function pauseEnd(until: Date, now: Date, locale: string): string {
  const today = until.toDateString() === now.toDateString();
  return new Intl.DateTimeFormat(locale, {
    ...(today ? {} : { day: 'numeric', month: 'short' }),
    hour: '2-digit',
    minute: '2-digit',
  }).format(until);
}

/** The server's `paused_until` as a moment; null when there is no pause left. */
export function readPause(iso: string | null | undefined, now: number): number | null {
  const at = iso ? Date.parse(iso) : NaN;
  return at > now ? at : null;
}
