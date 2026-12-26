import { beforeEach, expect, mock, test } from 'bun:test';

mock.module('react-native', () => ({ Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios ?? o.default } }));
const kept = new Map<string, string>();
let broken = false;
mock.module('expo-secure-store', () => ({
  getItemAsync: async (k: string) => { if (broken) throw new Error('locked'); return kept.get(k) ?? null; },
  setItemAsync: async (k: string, v: string) => { kept.set(k, v); },
}));
let me: { id: string; created_at: string } | null = null;
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => me }));

const { IntroHues } = await import('@/constants/theme');
const { contrast } = await import('@/data/color-math');
const { introDue, NEW_FOR, NEWS, readSeen, seenAfter, WELCOME, wholeDeck } = await import('@/data/intro-cards');
const { closeIntro, offerIntro, openedIntro, openIntro, resetIntro } = await import('@/data/intro-store');
const en = (await import('@/i18n/locales/en')).default as Record<string, unknown> & { intro?: unknown };
const pt = (await import('@/i18n/locales/pt')).default as typeof en;

const NOW = Date.parse('2026-12-26T12:00:00Z');
const NEVER = { welcome: false, news: [] };
const young = new Date(NOW - 60_000).toISOString();
const old = new Date(NOW - NEW_FOR - 1).toISOString();
const phone = (id: string, created_at: string) => { me = { id, created_at }; };

beforeEach(() => { kept.clear(); broken = false; me = null; resetIntro(); });

test('a new account is welcomed, an older one is told what is new', () => {
  expect(introDue(young, NEVER, NOW)).toEqual({ deck: 'welcome', cards: WELCOME });
  expect(introDue(old, NEVER, NOW)?.deck).toBe('news');
  expect(introDue(undefined, NEVER, NOW)?.deck).toBe('news');
  // The phone's clock is behind the server's.
  expect(introDue(new Date(NOW + 3_600_000).toISOString(), NEVER, NOW)?.deck).toBe('welcome');
});

test('only what has not been seen comes, a few at a time, and then nothing', () => {
  const many = ['g', 'f', 'e', 'd', 'c', 'b', 'a'].map((id) => ({ id, hue: 'play' as const }));
  const first = introDue(old, { welcome: false, news: ['f'] }, NOW, many);
  expect(first?.cards.map((c) => c.id)).toEqual(['g', 'e', 'd', 'c', 'b']);
  // The ones that did not fit are not saved for later.
  expect(introDue(old, seenAfter('news', { welcome: false, news: ['f'] }, many), NOW, many)).toBeNull();
});

test('whoever is welcomed is not told of things that were there when they came', () => {
  const after = seenAfter('welcome', NEVER);
  expect(introDue(young, after, NOW)).toBeNull();
  expect(introDue(old, after, NOW, [{ id: 'later', hue: 'gif' }, ...NEWS])?.cards.map((c) => c.id)).toEqual(['later']);
});

test('what cannot be read shows nothing, and what was never written is nothing seen', () => {
  expect(readSeen(null)).toEqual({ welcome: false, news: [] });
  expect(readSeen('{')).toBeNull();
  expect(readSeen('{"welcome":true,"news":["a",3]}')).toEqual({ welcome: true, news: ['a'] });
});

test('the cards come once, and closing them is what counts as seen', async () => {
  phone('u1', young);
  await offerIntro(NOW);
  expect(openedIntro()?.deck).toBe('welcome');
  // The app was closed with them open.
  resetIntro();
  await offerIntro(NOW);
  expect(openedIntro()?.deck).toBe('welcome');
  await closeIntro();
  resetIntro();
  await offerIntro(NOW);
  expect(openedIntro()).toBeNull();
});

test('each account on the phone has its own, and signing out does not forget', async () => {
  phone('u1', old);
  await offerIntro(NOW);
  await closeIntro();
  resetIntro();
  phone('u2', old);
  await offerIntro(NOW);
  expect(openedIntro()?.deck).toBe('news');
  await closeIntro();
  resetIntro();
  phone('u1', old);
  await offerIntro(NOW);
  expect(openedIntro()).toBeNull();
});

test('a phone that cannot say what was seen is not shown the same every day', async () => {
  phone('u1', young);
  broken = true;
  await offerIntro(NOW);
  expect(openedIntro()).toBeNull();
});

test('signed out while it was being read, nothing opens for whoever comes next', async () => {
  phone('u1', young);
  const asked = offerIntro(NOW);
  me = null;
  await asked;
  expect(openedIntro()).toBeNull();
});

test('asked for in the settings they come whole, seen or not', async () => {
  phone('u1', old);
  kept.set('zwo.intro.v1.u1', JSON.stringify(seenAfter('welcome', NEVER)));
  openIntro('news');
  expect(openedIntro()).toEqual(wholeDeck('news'));
  await closeIntro();
  // Looking at the news again does not undo the welcome.
  expect(JSON.parse(kept.get('zwo.intro.v1.u1')!).welcome).toBe(true);
});

test('every card has its words in both languages, and a button for where it leads', () => {
  const at = (tree: unknown, path: string) => path.split('.').reduce<unknown>((v, k) => (v as Record<string, unknown> | undefined)?.[k], tree);
  for (const [deck, cards] of [['welcome', WELCOME], ['news', NEWS]] as const)
    for (const c of cards)
      for (const words of [pt, en]) {
        const keys = ['title', 'body', ...(deck === 'welcome' ? ['chip'] : []), ...(c.go ? ['go'] : [])];
        for (const k of keys) expect([deck, c.id, k, typeof at(words, `intro.${deck}.${c.id}.${k}`)]).toEqual([deck, c.id, k, 'string']);
      }
  expect(new Set(NEWS.map((c) => c.id)).size).toBe(NEWS.length);
});

test('the words on every button can be read', () => {
  for (const [name, { from, ink }] of Object.entries(IntroHues)) expect([name, contrast(ink, from) >= 4.5]).toEqual([name, true]);
});

test('every card has a scene of its own', async () => {
  const scenes = await Bun.file(`${import.meta.dir}/../components/intro/scenes.tsx`).text();
  for (const c of WELCOME) expect(scenes).toContain(`case 'welcome.${c.id}':`);
  for (const c of NEWS) expect(scenes).toContain(`case 'news.${c.id}':`);
});
