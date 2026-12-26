/**
 * Numbers as people say them, for the pages of the gallery. Small ones whole,
 * and large ones with no more figures than anybody reads. Pure.
 */
const comma = (text: string, lang: string) => (lang === 'pt' ? text.replace('.', ',') : text);
/** One figure after the point, unless it says nothing. */
const short = (n: number) => (n < 10 ? n.toFixed(1).replace(/\.0$/, '') : String(Math.floor(n)));

/** 7, 950, `9,3 mil`, `18 mil`, `1,2 M`. */
export function many(n: number, lang: string): string {
  if (n < 1000) return String(Math.max(0, Math.floor(n)));
  if (n < 1_000_000) return `${comma(short(Math.floor(n / 100) / 10), lang)}${lang === 'pt' ? ' mil' : 'K'}`;
  return `${comma(short(Math.floor(n / 100_000) / 10), lang)}${lang === 'pt' ? ' M' : 'M'}`;
}

/** `640 KB`, `5,2 MB`. */
export function weight(bytes: number, lang: string): string {
  if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1000))} KB`;
  return `${comma(short(Math.round(bytes / 100_000) / 10), lang)} MB`;
}

/** Whole days from then to now, and never below none. */
export const daysSince = (at: number, now: number): number => Math.max(0, Math.floor((now - at) / 86_400_000));

/** A day in words, with the year once it is another one. */
export function dayOf(at: number, lang: string, now = Date.now()): string {
  const day = new Date(at);
  const other = day.getFullYear() !== new Date(now).getFullYear();
  return new Intl.DateTimeFormat(lang === 'pt' ? 'pt-PT' : 'en-GB', { day: 'numeric', month: 'long', ...(other ? { year: 'numeric' } : {}) }).format(day);
}

/** A day with its hour, for something that happens at one. */
export const hourOf = (at: number, lang: string): string =>
  new Intl.DateTimeFormat(lang === 'pt' ? 'pt-PT' : 'en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(at));

/** How long ago, for something of today or of this week, and the day for anything older. */
export function sinceOf(at: number, lang: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  const pt = lang === 'pt';
  if (minutes < 1) return pt ? 'agora' : 'now';
  if (minutes < 60) return pt ? `há ${minutes} min` : `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return pt ? `há ${hours} h` : `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return pt ? `há ${days} ${days === 1 ? 'dia' : 'dias'}` : `${days} ${days === 1 ? 'day' : 'days'} ago`;
  return dayOf(at, lang, now);
}

/** How long something took or lasts: `40 s`, `12 min`, `3 h 20`. */
export function lasting(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`;
}

/** A wait, as people say it: `640 ms`, `1,4 s`. */
export const waitOf = (ms: number, lang: string): string => (ms < 1000 ? `${Math.round(ms)} ms` : `${comma((ms / 1000).toFixed(1), lang)} s`);
