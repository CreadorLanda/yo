import { expect, test } from 'bun:test';

// The Studio is a page, and looks for its window as soon as it is there.
(globalThis as { window?: object }).window ??= { addEventListener() {} };
const { host } = await import('../../studio/host.ts');
const { submit, top } = await import('../../studio/phones/boards.ts');

const board = (id: string) => ({ id, name: { pt: id, en: id }, order: 'desc', min: 0, max: 100 });
const boards = (...ids: string[]) => host.set({ manifest: { leaderboards: ids.map(board) } as never });

test('without a name a result goes to the only board there is, and with two to none, as in the app', () => {
  boards('best');
  expect(submit(undefined, 7, 1)).toEqual({ best: 7, rank: 1 });
  expect(top(undefined, 1)).toHaveLength(1);
  boards('best', 'time');
  expect(submit(undefined, 9, 1)).toEqual({ error: 'board' });
  expect(top(undefined, 1)).toEqual([]);
  expect(submit('best', 9, 1)).toEqual({ best: 9, rank: 1 });
  expect(submit('nothing', 9, 1)).toEqual({ error: 'board' });
});
