import { beforeEach, expect, mock, test } from 'bun:test';

const stored = new Map<string, string>();
let broken = false;
mock.module('expo-secure-store', () => ({
  getItemAsync: async (key: string) => {
    if (broken) throw new Error('no storage');
    return stored.get(key) ?? null;
  },
  setItemAsync: async (key: string, value: string) => {
    if (broken) throw new Error('no storage');
    stored.set(key, value);
  },
}));

const { CORNER_SIZE, cornerForm, cornerRest, gamesDoor, oneAtATime, roomAbove, sendsCard } = await import('../data/games-door');
const { takeFirstSwing } = await import('../data/games-seen');
type Rect = import('../data/games-door').Rect;

beforeEach(() => {
  stored.clear();
  broken = false;
});

const calm = { w: 320, searching: false, selecting: false, scrolled: 0, keyboard: false, pill: false, assisted: false, targets: [] as Rect[] };
const form = (o: Partial<typeof calm>) => cornerForm({ ...calm, ...o });

test('the corner is whole when nothing asks for its room, and gone while searching or selecting', () => {
  expect(form({})).toBe('full');
  expect([form({ searching: true }), form({ selecting: true })]).toEqual(['gone', 'gone']);
});

test('reading back, typing and the sealed messages notice make it small', () => {
  expect([form({ scrolled: 49 }), form({ keyboard: true }), form({ pill: true })]).toEqual(['small', 'small', 'small']);
  expect(form({ scrolled: 48 })).toBe('full');
});

test('at 320 it never covers anything that can be tapped', () => {
  // 142 points of it are left to the left of the corner.
  expect(form({ targets: [{ x: 52, y: 20, w: 240, h: 60 }] })).toBe('full');
  // Beside the small one there are 44.
  expect(form({ targets: [{ x: 200, y: 10, w: 108, h: 48 }] })).toBe('small');
  // Nothing of it is left on either side.
  expect(form({ targets: [{ x: 250, y: 10, w: 58, h: 36 }] })).toBe('tucked');
});

test('what is already below the corner, or has gone up behind the header, does not count', () => {
  expect(form({ targets: [{ x: 250, y: 70, w: 58, h: 36 }, { x: 250, y: -40, w: 58, h: 36 }] })).toBe('full');
});

test('with a screen reader on, or the keyboard on it, it never leaves', () => {
  const targets = [{ x: 250, y: 10, w: 58, h: 36 }];
  expect(form({ assisted: true, targets })).toBe('small');
  expect(form({ assisted: true, targets, searching: true })).toBe('gone');
});

test('where it hangs in each form', () => {
  expect(cornerRest('full', 390)).toEqual({ ax: 327, ay: 66, m: 1.1 });
  expect(cornerRest('small', 390)).toEqual({ ax: 352, ay: 36, m: 1.15 });
  expect(cornerRest('tucked', 390)).toEqual({ ax: 352, ay: -46, m: 1.1 });
  expect(cornerRest('gone', 390, 300)).toEqual({ ax: 300, ay: -46, m: 1.1 });
});

test('the start of a conversation can always be scrolled clear of the corner', async () => {
  expect(roomAbove('corner')).toBeGreaterThanOrEqual(CORNER_SIZE.full.h);
  expect(roomAbove('icon')).toBe(0);
  expect(roomAbove(null)).toBe(0);
  // Inverted, so the padding at its bottom is above the first message.
  expect(await Bun.file('app/chat/[id].tsx').text()).toContain('paddingBottom: headerH + Math.max(Spacing.md, roomAbove(door))');
});

test('which conversations have a door to the games', () => {
  const group = { group: true, channel: false, self: false, bot: false, canCall: true, gameAllowed: true };
  expect(gamesDoor(group)).toBe('corner');
  expect(gamesDoor({ ...group, group: false })).toBe('icon');
  for (const no of [{ channel: true }, { self: true }, { bot: true }, { canCall: false }, { gameAllowed: false }]) {
    expect(gamesDoor({ ...group, ...no })).toBeNull();
  }
});

test('only whoever opened the table sends its card, and only where they may write', () => {
  const yes = { opened: true, canWrite: true, gameAllowed: true };
  expect(sendsCard(yes)).toBe(true);
  // An older server does not say who opened it.
  for (const no of [{ canWrite: false }, { gameAllowed: false }, { opened: false }, { opened: undefined }]) {
    expect(sendsCard({ ...yes, ...no })).toBe(false);
  }
});

test('two taps, one table; and after an error it can be tried again', async () => {
  let runs = 0;
  const go = oneAtATime(async (fail: boolean) => {
    runs += 1;
    await Bun.sleep(5);
    if (fail) throw new Error('no network');
  });
  await Promise.all([go(false), go(false)]);
  expect(runs).toBe(1);
  await expect(go(true)).rejects.toThrow('no network');
  await go(false);
  expect(runs).toBe(3);
});

test('the corner swings once on a device, and not at all where that cannot be remembered', async () => {
  expect(await Promise.all([takeFirstSwing(), takeFirstSwing()])).toEqual([true, false]);
  expect(await takeFirstSwing()).toBe(false);
  expect(stored.get('zwo.games.corner.v1')).toBe('1');
});

test('unreadable storage: no swing, rather than one each time', async () => {
  broken = true;
  const { takeFirstSwing: again } = await import(`../data/games-seen.ts?broken`);
  expect(await again()).toBe(false);
});
