import { beforeEach, expect, mock, test } from 'bun:test';

import { inSight, NOTHING, placeTip, readGuide, STEPS, stepsDue, TIPS, tipsDue, TOPICS, type GuideKept } from '@/data/guide-model';
import en from '@/i18n/locales/en';
import pt from '@/i18n/locales/pt';

const NOW = Date.parse('2026-12-29T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const born = (days: number) => new Date(NOW - days * DAY).toISOString();
const due = (kept: Partial<GuideKept>, days = 1, shown = 0, screen: Parameters<typeof tipsDue>[0] = 'chats') => tipsDue(screen, { ...NOTHING, ...kept }, born(days), NOW, shown).map((t) => t.id);

test('somebody new gets the tips of each screen in order, two at a visit, and none twice (#816)', () => {
  expect(due({})).toEqual(['start', 'group']);
  expect(due({ seen: ['start'] }, 1, 1)).toEqual(['group']);
  expect(due({ seen: ['start'] }, 1, 2)).toEqual([]);
  expect(due({ seen: ['start', 'group'] })).toEqual([]);
  expect(due({}, 1, 0, 'chat')).toEqual(['voice', 'attach', 'react']);
});

test('turned off, there is none anywhere', () => {
  for (const { screen } of TIPS) expect(due({ off: true }, 1, 0, screen)).toEqual([]);
});

test('whoever has been here a while is not told what they know, and gets one a day', () => {
  expect(due({}, 30)).toEqual([]);
  expect(due({}, 30, 0, 'camera')).toEqual(['filters', 'parts']);
  expect(due({ last: NOW - 3600_000 }, 30, 0, 'camera')).toEqual([]);
  expect(due({ last: NOW - DAY - 1, seen: ['filters'] }, 30, 0, 'camera')).toEqual(['parts']);
  // An account of unknown age is not new.
  expect(tipsDue('chats', NOTHING, undefined, NOW)).toEqual([]);
});

test('the first steps are for a new account, until they are done or closed', () => {
  const of = (kept: Partial<GuideKept>, days = 1) => stepsDue({ ...NOTHING, ...kept }, born(days), NOW);
  expect(of({ steps: ['photo'] })?.map((s) => s.done)).toEqual([true, false, false, false, false]);
  expect([of({ closed: true }), of({ steps: STEPS }), of({}, 8)]).toEqual([null, null, null]);
});

test('what cannot be read explains nothing, and what is odd in it is left out', () => {
  expect(readGuide(null)).toEqual(NOTHING);
  expect(readGuide('{')).toBeNull();
  expect(readGuide('{"seen":["a",1],"steps":["photo","fly"],"off":1}')).toEqual({ ...NOTHING, seen: ['a'], steps: ['photo'] });
});

test('every tip, step and guide has its words in both languages, and a tip is one or two sentences', () => {
  for (const all of [en, pt]) {
    const guide = all.guide as unknown as { tip: Record<string, string>; step: Record<string, string>; topic: Record<string, Record<string, string>> };
    expect(Object.keys(guide.tip).sort()).toEqual(TIPS.map((t) => t.id).sort());
    for (const words of Object.values(guide.tip)) expect(words.length).toBeLessThan(125);
    expect(Object.keys(guide.step)).toEqual([...STEPS]);
    for (const { id, lines } of TOPICS) expect(Object.keys(guide.topic[id])).toEqual(['title', ...Array.from({ length: lines }, (_, i) => `l${i + 1}`)]);
  }
  expect(new Set(TIPS.map((t) => t.id)).size).toBe(TIPS.length);
});

test('the words stay on the screen, beside what they speak of and not over it', () => {
  const words = { width: 300, height: 130 };
  for (const screen of [{ width: 320, height: 568, top: 20, bottom: 0 }, { width: 430, height: 932, top: 59, bottom: 34 }, { width: 1024, height: 768, top: 0, bottom: 0 }])
    for (const spot of [{ x: 8, y: 60 }, { x: screen.width - 64, y: 60 }, { x: 8, y: screen.height - 100 }, { x: screen.width - 64, y: screen.height - 100 }, { x: screen.width / 2, y: screen.height / 2 }].map((s) => ({ ...s, width: 48, height: 48 }))) {
      const { left, top, arrow } = placeTip(spot, words, screen);
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left + words.width).toBeLessThanOrEqual(screen.width);
      expect(top).toBeGreaterThanOrEqual(screen.top);
      expect(top + words.height).toBeLessThanOrEqual(screen.height - screen.bottom);
      expect(top >= spot.y + spot.height || top + words.height <= spot.y).toBe(true);
      expect(Math.abs(left + arrow!.x - (spot.x + 24))).toBeLessThan(30);
    }
});

test('a button that is scrolled away is not spoken of', () => {
  const screen = { width: 390, height: 844, top: 0, bottom: 0 };
  expect(inSight({ x: 10, y: 100, width: 300, height: 50 }, screen)).toBe(true);
  expect(inSight({ x: 10, y: 900, width: 300, height: 50 }, screen)).toBe(false);
  expect(inSight({ x: 0, y: 0, width: 0, height: 0 }, screen)).toBe(false);
});

const disk = new Map<string, string>();
let me: { id: string } | null = null;
mock.module('expo-secure-store', () => ({ getItemAsync: async (k: string) => disk.get(k) ?? null, setItemAsync: async (k: string, v: string) => void disk.set(k, v) }));
mock.module('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => me }));
beforeEach(() => disk.clear());

test('what was seen is kept for each account, also after signing out and in again', async () => {
  const store = await import('@/data/guide-store');
  const settle = () => new Promise((r) => setTimeout(r, 3));
  me = { id: 'ana' };
  await store.tipShown('start', NOW);
  store.guideUsed('voice');
  store.stepTaken('photo');
  await settle();
  me = null;
  expect(store.guideNow()).toBeNull();
  me = { id: 'rui' };
  await store.loadGuide();
  expect(store.guideNow()).toEqual(NOTHING);
  me = { id: 'ana' };
  await store.loadGuide();
  expect(store.guideNow()).toEqual({ ...NOTHING, seen: ['start', 'voice'], last: NOW, steps: ['photo'] });
  await store.tipsAgain();
  expect(store.guideNow()).toEqual({ ...NOTHING, steps: ['photo'] });
});
