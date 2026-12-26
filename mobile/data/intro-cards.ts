import type { IntroHues } from '@/constants/theme';

/**
 * The cards that introduce the app to someone who has just arrived, and what is
 * new in it to someone who was already here. Which cards there are and who is
 * due which: no React Native and no storage, so every rule can be tested.
 *
 * To announce something new, put a card at the top of `NEWS` with an id never
 * used before, its words in `intro.news.<id>`, and a scene in
 * components/intro/scenes.tsx. Whoever has not seen it is shown it once. Only
 * announce what every server has turned on.
 */
export type IntroCard = {
  /** Its words are in `intro.<deck>.<id>`. */
  id: string;
  hue: keyof typeof IntroHues;
  /** Where its own button leads. The words of the button are `intro.<deck>.<id>.go`. */
  go?: '/play' | '/play/ranking' | '/account-pin' | '/key-backup' | '/camera';
};

export type IntroDeck = 'welcome' | 'news';

export const WELCOME: readonly IntroCard[] = [
  { id: 'hello', hue: 'hello' },
  { id: 'private', hue: 'private' },
  { id: 'stories', hue: 'stories' },
  { id: 'play', hue: 'play' },
  { id: 'safe', hue: 'safe', go: '/account-pin' },
];

/** Newest first. */
export const NEWS: readonly IntroCard[] = [
  { id: 'ranking', hue: 'play', go: '/play/ranking' },
  { id: 'layout', hue: 'layout', go: '/camera' },
  { id: 'gif', hue: 'gif' },
  { id: 'seals', hue: 'seals' },
  { id: 'keys', hue: 'safe', go: '/key-backup' },
];

/** More than this at once is not read. Older ones count as seen. */
export const NEWS_AT_ONCE = 5;
/** Until this long after it was created, an account is met with a welcome. */
export const NEW_FOR = 7 * 24 * 60 * 60 * 1000;

export type IntroSeen = { welcome: boolean; news: readonly string[] };
export type IntroOffer = { deck: IntroDeck; cards: readonly IntroCard[] };

/** The whole of a deck, for whoever asks to see it again. */
export const wholeDeck = (deck: IntroDeck): IntroOffer => ({ deck, cards: deck === 'welcome' ? WELCOME : NEWS.slice(0, NEWS_AT_ONCE) });

/** What someone is due when they enter: a welcome, what they have not seen, or nothing. */
export function introDue(createdAt: string | undefined, seen: IntroSeen, now: number, news = NEWS): IntroOffer | null {
  const born = createdAt ? Date.parse(createdAt) : NaN;
  // A phone whose clock is behind says an account comes from the future: it is new.
  if (!seen.welcome && now - born < NEW_FOR) return { deck: 'welcome', cards: WELCOME };
  const cards = news.filter((c) => !seen.news.includes(c.id)).slice(0, NEWS_AT_ONCE);
  return cards.length ? { deck: 'news', cards } : null;
}

/** Whoever was welcomed has nothing old to be told as new. */
export const seenAfter = (deck: IntroDeck, seen: IntroSeen, news = NEWS): IntroSeen => ({
  welcome: seen.welcome || deck === 'welcome',
  news: news.map((c) => c.id),
});

/** What was written down, or null when it cannot be read: then nothing is shown, rather than the same again and again. */
export function readSeen(raw: string | null): IntroSeen | null {
  if (!raw) return { welcome: false, news: [] };
  try {
    const v = JSON.parse(raw) as { welcome?: unknown; news?: unknown };
    return { welcome: v.welcome === true, news: Array.isArray(v.news) ? v.news.filter((x): x is string => typeof x === 'string') : [] };
  } catch {
    return null;
  }
}
