import { expect, test } from 'bun:test';

import { makeLedger, type Shelf } from '../data/lens/ledger';

/** What is written outlives the app, and nothing else does. */
function phone() {
  const kept = new Map<string, string>();
  const shelf: Shelf = {
    read: (what) => kept.get(what) ?? null,
    write: (what, text) => void (text === null ? kept.delete(what) : kept.set(what, text)),
  };
  return { kept, open: () => makeLedger(shelf) };
}

test('one that closes the app each time is left alone from the third time on, and one that did once is not', () => {
  const { open } = phone();
  open().tryOn('bad@1');
  const second = open();
  expect(second.closedApp('bad@1')).toBe(false);
  second.tryOn('bad@1');
  expect(open().closedApp('bad@1')).toBe(true);
  expect(open().closedApp('bad@1')).toBe(true);
  // The next version may be right.
  expect(open().closedApp('bad@2')).toBe(false);
});

test('it is written before the card is given it, and gone once it is over', () => {
  const { kept, open } = phone();
  const trial = open().tryOn('a@1');
  expect(kept.get('now')).toBe('["a@1"]');
  trial.over();
  trial.over();
  expect(kept.has('now')).toBe(false);
  expect(open().closedApp('a@1')).toBe(false);
});

test('of several at once each is written, and the same one twice is one name until both are over', () => {
  const { kept, open } = phone();
  const book = open();
  const [a, b, again] = [book.tryOn('a@1'), book.tryOn('b@1'), book.tryOn('a@1')];
  a.over();
  expect(JSON.parse(kept.get('now')!)).toEqual(['a@1', 'b@1']);
  again.over();
  expect(kept.get('now')).toBe('["b@1"]');
  b.over();
  expect(kept.has('now')).toBe(false);
});

test('worn for a while it is forgiven, and only drawn small it is not', () => {
  const small = phone();
  small.open().tryOn('a@1');
  const book = small.open();
  // A small picture of it went well, and says nothing of a whole screen.
  book.tryOn('a@1').over();
  expect(book.isFine('a@1')).toBe(false);
  book.tryOn('a@1');
  expect(small.open().closedApp('a@1')).toBe(true);

  const worn = phone();
  worn.open().tryOn('b@1');
  const good = worn.open();
  good.tryOn('b@1').fine();
  expect(good.isFine('b@1')).toBe(true);
  good.tryOn('b@1');
  const after = worn.open();
  expect([after.closedApp('b@1'), after.isFine('b@1')]).toEqual([false, false]);
});

test('a phone that keeps nothing, or something else, goes on', () => {
  const no = () => {
    throw new Error('no');
  };
  const none = makeLedger({ read: no, write: no });
  none.tryOn('a').fine();
  expect(none.closedApp('a')).toBe(false);
  for (const text of ['', 'x', '3', '[]', '{"closed":3,"fine":"x"}']) {
    const book = makeLedger({ read: () => text, write: () => {} });
    book.tryOn('a').over();
    expect(book.closedApp('a')).toBe(false);
  }
});

/** Whatever gives the card a filter of somebody else writes it down first: what is worn, what is beside it, small pictures, files, and a browser. */
test('nothing draws one of somebody else without the book', async () => {
  for (const file of ['hooks/use-lens.ts', 'hooks/use-lens-swipe.ts', 'data/lens/painter.ts', 'data/lens/painter.web.ts', 'data/lens/bake.ts', 'hooks/use-trial.ts'])
    expect(`${file} ${(await Bun.file(file).text()).includes('tryOn(')}`).toBe(`${file} true`);
  for (const file of ['hooks/use-web-lens.ts', 'hooks/use-track-lens.web.ts']) expect(`${file} ${(await Bun.file(file).text()).includes('useTrial(')}`).toBe(`${file} true`);
  expect(await Bun.file('data/lens/wardrobe.ts').text()).toContain("if (closedApp(nameOf(it))) throw new CannotWear('closed')");
});
