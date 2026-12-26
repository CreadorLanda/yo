import { byRelease, publicOf, type Mine, type Version } from './creations.ts';
import type { Lang, Words } from './lang.ts';
import type { Manifest, WayStep } from './types.ts';
import { agoOf, dayOf } from './when.ts';

const AGES = ['4+', '9+', '13+', '16+', '18+'];

export type Why = 'first' | 'permissions' | 'network' | 'age' | 'name' | 'strikes';
export const listOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((it): it is string => typeof it === 'string') : []);

/**
 * Why a person of the team will look at it, or none when it goes out by itself.
 * It is the server that decides. This is for nobody to be surprised by it.
 */
export function looksWhy(m: Manifest, mine: Mine | null, strikes: number): Why[] {
  const is = publicOf(mine);
  if (!is) return ['first'];
  const why: Why[] = [];
  if (strikes) why.push('strikes');
  if (listOf(m.permissions).some((p) => !is.permissions.includes(p))) why.push('permissions');
  if (listOf(m.network).some((h) => !is.network.includes(h))) why.push('network');
  if (AGES.indexOf(String(m.age_rating)) < AGES.indexOf(is.ageRating)) why.push('age');
  if (mine!.name !== m.name) why.push('name');
  return why;
}

/** The same, in one sentence. */
export function whyWords(why: readonly Why[], mine: Mine | null, w: Words): string {
  const is = publicOf(mine);
  if (!is || why[0] === 'first') return w.send.first;
  if (!why.length) return `${w.send.was(is.release)} ${w.send.quick}`;
  return `${w.send.was(is.release)} ${w.send.seen} ${why.map((it) => w.send.why[it as Exclude<Why, 'first'>]).join(', ')}.`;
}

/** Still on its way somewhere, or where people have it. The rest is history. */
const LIVE = ['checking', 'review', 'approved', 'public', 'testing'];
const BEFORE_MOST = 8;

/** The way of a version to the gallery, as far as it went. */
export function wayOf(v: Version, w: Words, lang: Lang, now = Date.now()): WayStep[] {
  const { steps, states } = w.status;
  const past = (name: string, at: string | null) => ({ name: at ? `${name}  ${agoOf(at, w, lang, now)}` : name, state: 'done' as const });
  const way: WayStep[] = [past(steps.sent, v.sentAt || null), { name: steps.checked, state: v.state === 'checking' ? 'now' : 'done' }];
  if (v.channel === 'beta')
    return [
      ...way,
      {
        name: `${states[v.state][0].toUpperCase()}${states[v.state].slice(1)}${v.state === 'testing' && v.expiresAt ? `, ${w.status.until(dayOf(v.expiresAt, lang, now))}` : ''}`,
        state: v.state === 'testing' ? 'done' : 'broken',
      },
    ];
  if (v.state === 'refused')
    return [
      ...way,
      {
        name: `${states.refused[0].toUpperCase()}${states.refused.slice(1)}${v.decidedAt ? `  ${agoOf(v.decidedAt, w, lang, now)}` : ''}`,
        state: 'broken',
      },
      { name: steps.public, state: 'next' },
    ];
  if (v.state === 'checking' || v.state === 'review')
    return [...way, { name: w.status.waiting, state: v.state === 'review' ? 'now' : 'next' }, { name: steps.public, state: 'next' }];
  // One that asked for nothing new went out without anybody having to look at it first.
  return [
    ...way,
    ...(v.decidedAt ? [past(steps.review, v.decidedAt)] : []),
    v.state === 'public' ? past(steps.public, v.publishedAt) : { name: steps.public, state: 'next' },
  ];
}

/** The versions to show with their whole way: what is out there, what is on its way, and a refusal that nothing came after. */
export function shownOf(m: Mine): { live: Version[]; before: Version[] } {
  const all = [...m.versions].sort((a, b) => b.sentAt.localeCompare(a.sentAt));
  const last = all.find((v) => v.channel === 'public');
  const live = all.filter((v) => LIVE.includes(v.state) || (v === last && v.state === 'refused'));
  return { live, before: all.filter((v) => !live.includes(v)).slice(0, BEFORE_MOST) };
}

/** The ones that a creator may put in the gallery: approved ones, and those that were there and whose files are kept. */
export const publishable = (m: Mine): Version[] =>
  m.versions
    .filter(
      (v) =>
        v.channel === 'public' &&
        v.kept &&
        (v.state === 'approved' || (v.publishedAt && v.state === 'replaced') || (v.publishedAt && v.state === 'withdrawn')),
    )
    .sort((a, b) => byRelease(b.release, a.release));
