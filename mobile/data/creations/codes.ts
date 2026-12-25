import { routeForUrl } from '@/data/official-link-route';

/**
 * What a code opens, scanned from a screen or typed (docs/tech/creators.md,
 * sections 4.2, 4.6 and 4.7). Only addresses of ours lead anywhere, and each of
 * the pages they lead to says what it is before anything happens. Pure.
 */
export type Code = { route: string } | { wrong: 'empty' | 'other' };

/** The eight letters and numbers that a computer shows, however they were written. */
const TYPED = /^([a-z0-9]{4})[\s-]?([a-z0-9]{4})$/i;
const LONGEST = 600;

export function readCode(raw: string, hosts?: string[]): Code {
  const text = raw.trim();
  if (!text) return { wrong: 'empty' };
  if (text.length > LONGEST) return { wrong: 'other' };
  const typed = TYPED.exec(text);
  if (typed) return { route: `/developer/login/${`${typed[1]}-${typed[2]}`.toUpperCase()}` };
  const route = routeForUrl(text, hosts);
  return route ? { route } : { wrong: 'other' };
}
