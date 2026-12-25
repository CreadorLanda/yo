/** Weights and times, in the way a person says them. Pure: the page of the Studio says them too. */
export const bytes = (n: number, lang: string): string => {
  const say = (v: number, unit: string) => `${v.toLocaleString(lang, { maximumFractionDigits: v < 10 ? 1 : 0 })} ${unit}`;
  if (n < 1000) return say(n, 'B');
  if (n < 1000 * 1024) return say(n / 1024, 'KB');
  return say(n / 1024 / 1024, 'MB');
};
export const seconds = (ms: number, lang: string): string =>
  ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toLocaleString(lang, { maximumFractionDigits: 1 })} s`;
