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
