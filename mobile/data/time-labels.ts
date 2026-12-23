/**
 * Short times for lists (#391): the chat list and the call log.
 *
 * Both used to print whatever came to hand — the chat list a full
 * `toLocaleTimeString()` with seconds, the call log the server's raw
 * timestamp — and the call log grouped by day by parsing "Today, 21:18",
 * a format only the old fixtures ever had. Pure, so `now` and the locale
 * come in from outside.
 */

export type DayBucket = 'today' | 'yesterday' | 'earlier';

function parse(iso: string): Date | null {
  const when = new Date(iso);
  return Number.isNaN(when.getTime()) ? null : when;
}

/** Whole calendar days between `when` and `now`, in local time. */
function daysBefore(when: Date, now: Date): number {
  const a = new Date(when.getFullYear(), when.getMonth(), when.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((b - a) / 86_400_000);
}

function clock(when: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(when);
}

export function dayBucket(iso: string, now: Date = new Date()): DayBucket {
  const when = parse(iso);
  if (!when) return 'earlier';
  const days = daysBefore(when, now);
  if (days <= 0) return 'today';
  return days === 1 ? 'yesterday' : 'earlier';
}

/**
 * A chat row's time, as WhatsApp does it: the time today, "Yesterday", the
 * weekday within the week, then a short date.
 */
export function listTime(iso: string, now: Date, locale: string, yesterday: string): string {
  const when = parse(iso);
  if (!when) return '';
  const days = daysBefore(when, now);
  if (days <= 0) return clock(when, locale);
  if (days === 1) return yesterday;
  if (days < 7) return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(when);
  return new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: '2-digit' }).format(when);
}

/**
 * The line above the first message of a day: today, yesterday, the weekday
 * within the week, then the date, with the year once it is another one.
 */
export function dayLabel(iso: string, now: Date, locale: string, words: { today: string; yesterday: string }): string {
  const when = parse(iso);
  if (!when) return '';
  const days = daysBefore(when, now);
  if (days <= 0) return words.today;
  if (days === 1) return words.yesterday;
  const text =
    days < 7
      ? new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(when)
      : new Intl.DateTimeFormat(locale, {
          day: 'numeric',
          month: 'long',
          ...(when.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
        }).format(when);
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}

/**
 * A call row's time. Today and yesterday already have a section header, so
 * the row only needs the clock; anything older carries its date too.
 */
export function callTime(iso: string, now: Date, locale: string): string {
  const when = parse(iso);
  if (!when) return '';
  if (dayBucket(iso, now) !== 'earlier') return clock(when, locale);
  const date = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(when);
  return `${date}, ${clock(when, locale)}`;
}
