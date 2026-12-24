import { expect, test } from 'bun:test';

import { leaveOnceIn } from '../components/motion/settled-page';

/** A page's navigation, with only what is listened to. */
function page() {
  const on: Record<string, ((e: never) => void)[]> = {};
  const went: unknown[] = [];
  let timer: (() => void) | null = null;
  return {
    went,
    navigation: {
      addListener: (what: string, does: (e: never) => void) => {
        (on[what] ??= []).push(does);
        return () => { on[what] = on[what].filter((d) => d !== does); };
      },
      dispatch: (action: unknown) => { went.push(action); },
    },
    clock: { set: (run: () => void) => { timer = run; return 1; }, clear: () => { timer = null; } },
    tick: () => timer?.(),
    ended: (closing: boolean) => on.transitionEnd?.forEach((d) => d({ data: { closing } } as never)),
    /** Whether it was let go. */
    leave: (action: unknown) => {
      let held = false;
      on.beforeRemove?.forEach((d) => d({ data: { action }, preventDefault: () => { held = true; } } as never));
      return !held;
    },
    listeners: () => Object.values(on).flat().length,
  };
}

test('back while the page still comes in is done as soon as it is in', () => {
  const p = page();
  leaveOnceIn(p.navigation, p.clock);
  expect(p.leave('back')).toBe(false);
  expect(p.went).toEqual([]);
  p.ended(false);
  expect(p.went).toEqual(['back']);
  expect(p.leave('back')).toBe(true);
});

test('only what was asked last is done, once', () => {
  const p = page();
  leaveOnceIn(p.navigation, p.clock);
  p.leave('back');
  p.leave('to a tab');
  p.ended(false);
  p.ended(false);
  expect(p.went).toEqual(['to a tab']);
});

test('a page that is in leaves at once', () => {
  const p = page();
  leaveOnceIn(p.navigation, p.clock);
  p.ended(false);
  expect(p.leave('back')).toBe(true);
  expect(p.went).toEqual([]);
});

test('a page that came with no animation does not hold anyone', () => {
  const p = page();
  leaveOnceIn(p.navigation, p.clock);
  expect(p.leave('back')).toBe(false);
  p.tick();
  expect(p.went).toEqual(['back']);
});

test('nothing is left behind', () => {
  const p = page();
  const stop = leaveOnceIn(p.navigation, p.clock);
  p.leave('back');
  stop();
  p.tick();
  expect([p.listeners(), p.went.length]).toEqual([0, 0]);
});

test('every page that opens over another and pulls to refresh has it', async () => {
  for (const f of ['app/play/index.tsx', 'app/play/ranking.tsx', 'app/bots/[id].tsx']) {
    expect(await Bun.file(`${import.meta.dir}/../${f}`).text()).toContain('useSettledPage()');
  }
});
