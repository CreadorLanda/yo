import { NEW_FOR } from './intro-cards';

/**
 * What explains the app to somebody new, where they come across it (#816): a tip
 * beside a button, and a short list of first steps. Which there are and who is
 * due which, with no React Native and no storage, so every rule can be tested.
 *
 * To add a tip, put it here with an id never used before, its words in
 * `guide.tip.<id>`, and its spot on the screen (`tipSpot`). One without a spot
 * points at nothing. A tip whose spot is not on the screen is not shown: what the
 * server has turned off has no button.
 */
export type GuideScreen = 'chats' | 'chat' | 'camera' | 'stories' | 'share' | 'play' | 'explore' | 'group' | 'live' | 'settings';
export type Tip = {
  id: string;
  screen: GuideScreen;
  spot?: boolean;
  /** Without a spot, at the top: what it speaks of is lower down. */
  high?: boolean;
  /** Its button is a circle. */
  round?: boolean;
  /** What whoever has been here for a while knows already. */
  basic?: boolean;
};

export const TIPS: readonly Tip[] = [
  { id: 'start', screen: 'chats', spot: true, basic: true },
  { id: 'group', screen: 'chats', spot: true, basic: true },
  { id: 'voice', screen: 'chat', spot: true, round: true, basic: true },
  { id: 'attach', screen: 'chat', spot: true, round: true, basic: true },
  { id: 'react', screen: 'chat', high: true, basic: true },
  { id: 'shutter', screen: 'camera', spot: true, round: true, basic: true },
  { id: 'filters', screen: 'camera', spot: true, round: true },
  { id: 'parts', screen: 'camera', spot: true },
  { id: 'story', screen: 'stories', spot: true, basic: true },
  { id: 'audience', screen: 'share', spot: true },
  { id: 'games', screen: 'play', spot: true },
  { id: 'channel', screen: 'explore', spot: true },
  { id: 'people', screen: 'group' },
  { id: 'live', screen: 'live', high: true },
  { id: 'pin', screen: 'settings', spot: true },
  { id: 'backup', screen: 'settings', spot: true },
];

export const STEPS = ['photo', 'friend', 'message', 'backup', 'play'] as const;
export type Step = (typeof STEPS)[number];

/** The guides that are kept in Help, and how many lines each has: `guide.topic.<id>.l1` and on. */
export const TOPICS = [
  { id: 'chats', lines: 4, icon: 'chatbubbles-outline' },
  { id: 'messages', lines: 4, icon: 'mic-outline' },
  { id: 'camera', lines: 4, icon: 'camera-outline' },
  { id: 'stories', lines: 3, icon: 'aperture-outline' },
  { id: 'games', lines: 3, icon: 'game-controller-outline' },
  { id: 'groups', lines: 4, icon: 'people-outline' },
  { id: 'lives', lines: 3, icon: 'radio-outline' },
  { id: 'safety', lines: 4, icon: 'shield-checkmark-outline' },
] as const;

/** What one account has seen and done on this phone. It stays after signing out. */
export type GuideKept = {
  /** Shown, or of something they had used by themselves. */
  seen: readonly string[];
  /** No more tips, by their own word. */
  off: boolean;
  /** When the last tip was shown. */
  last: number;
  steps: readonly Step[];
  /** The list of first steps was closed. */
  closed: boolean;
};
export const NOTHING: GuideKept = { seen: [], off: false, last: 0, steps: [], closed: false };

/** Tips in one visit to a screen. The next ones wait for the next time. */
export const AT_ONCE = 2;
/** Whoever is not new gets one, and then none for this long. */
export const REST = 24 * 60 * 60 * 1000;

const isNew = (createdAt: string | undefined, now: number): boolean => !!createdAt && now - Date.parse(createdAt) < NEW_FOR;

/** The tips that this screen may still show, in order. */
export function tipsDue(screen: GuideScreen, kept: GuideKept, createdAt: string | undefined, now: number, shown = 0): Tip[] {
  if (kept.off || shown >= AT_ONCE) return [];
  const fresh = isNew(createdAt, now);
  if (!fresh && now - kept.last < REST) return [];
  return TIPS.filter((tip) => tip.screen === screen && !kept.seen.includes(tip.id) && (fresh || !tip.basic));
}

/** The first steps, or null for whoever is not new, has closed them, or has done them all. */
export function stepsDue(kept: GuideKept, createdAt: string | undefined, now: number): { step: Step; done: boolean }[] | null {
  if (kept.closed || !isNew(createdAt, now)) return null;
  const all = STEPS.map((step) => ({ step, done: kept.steps.includes(step) }));
  return all.every((s) => s.done) ? null : all;
}

/** What was written down, or null when it cannot be read: then no tip is shown, rather than the same again and again. */
export function readGuide(raw: string | null): GuideKept | null {
  if (!raw) return NOTHING;
  try {
    const v = JSON.parse(raw) as Partial<Record<keyof GuideKept, unknown>>;
    const words = (x: unknown) => (Array.isArray(x) ? x.filter((w): w is string => typeof w === 'string') : []);
    return {
      seen: words(v.seen),
      off: v.off === true,
      last: typeof v.last === 'number' ? v.last : 0,
      steps: STEPS.filter((s) => words(v.steps).includes(s)),
      closed: v.closed === true,
    };
  } catch {
    return null;
  }
}

export type Box = { x: number; y: number; width: number; height: number };
const EDGE = 16;
const GAP = 14;

/** Where the words go: over or under what they speak of, on the side with more room, and never off the screen. */
export function placeTip(spot: Box | null, words: { width: number; height: number }, screen: { width: number; height: number; top: number; bottom: number }, high = false) {
  const lowest = screen.height - screen.bottom - EDGE - words.height;
  const highest = screen.top + EDGE;
  const inside = (y: number) => Math.max(highest, Math.min(lowest, y));
  if (!spot) return { left: (screen.width - words.width) / 2, top: inside(high ? highest + 64 : lowest - 88), arrow: null };
  const middle = spot.x + spot.width / 2;
  const left = Math.max(EDGE, Math.min(screen.width - EDGE - words.width, middle - words.width / 2));
  const over = spot.y + spot.height / 2 > screen.height / 2;
  const top = inside(over ? spot.y - GAP - words.height : spot.y + spot.height + GAP);
  return { left, top, arrow: { x: Math.max(22, Math.min(words.width - 22, middle - left)), under: over } };
}

/** On the screen, and not behind an edge of it. */
export const inSight = (b: Box, screen: { width: number; height: number; top: number; bottom: number }): boolean =>
  b.width > 0 && b.height > 0 && b.x >= -4 && b.x + b.width <= screen.width + 4 && b.y >= screen.top - 4 && b.y + b.height <= screen.height - screen.bottom / 2 + 4;
