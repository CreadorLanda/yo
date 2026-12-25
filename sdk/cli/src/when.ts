import type { Lang, Words } from './lang.ts';

const [MINUTE, HOUR, DAY] = [60_000, 3_600_000, 86_400_000];

export const dayOf = (iso: string, lang: Lang, now = Date.now()): string => {
  const at = new Date(iso);
  const far = Math.abs(now - at.getTime()) > 300 * DAY;
  return at.toLocaleDateString(lang, { day: 'numeric', month: 'long', ...(far ? { year: 'numeric' } : {}) });
};

/** How long ago, in the way a person says it, and after a week the day it was. */
export function agoOf(iso: string, w: Words, lang: Lang, now = Date.now()): string {
  const gone = now - Date.parse(iso);
  const { ago } = w.after;
  if (!Number.isFinite(gone)) return '';
  if (gone < MINUTE) return ago.now;
  if (gone < HOUR) return ago.minutes(Math.floor(gone / MINUTE));
  if (gone < DAY) return ago.hours(Math.floor(gone / HOUR));
  return gone < 7 * DAY ? ago.days(Math.floor(gone / DAY)) : dayOf(iso, lang, now);
}

/** A stretch of time with nothing that nobody needs: `40 s`, `12 min`, `3 h`. */
export const longOf = (seconds: number): string => (seconds < 60 ? `${Math.round(seconds)} s` : seconds < 3600 ? `${Math.round(seconds / 60)} min` : `${Math.round(seconds / 360) / 10} h`);
