/**
 * How "last seen" is worded: today, yesterday or a date, each with its own
 * sentence so every language puts the time where it belongs. Pure: the clock
 * is passed in.
 */
export type LastSeenWhen =
  | { kind: 'today'; time: string }
  | { kind: 'yesterday'; time: string }
  | { kind: 'date'; date: string };

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function lastSeenWhen(iso: string, now: Date = new Date()): LastSeenWhen | null {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return null;
  const time = at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const days = Math.round((startOfDay(now) - startOfDay(at)) / 86_400_000);
  if (days <= 0) return { kind: 'today', time };
  if (days === 1) return { kind: 'yesterday', time };
  return { kind: 'date', date: at.toLocaleDateString([], { day: 'numeric', month: 'short' }) };
}
