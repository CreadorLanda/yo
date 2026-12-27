import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import type { Cursor, ImportedRow } from '@/data/db/imports';

/** Imported messages read a page at a time while other things read them too (#771). */

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const TOTAL = 1024;
const all: ImportedRow[] = Array.from({ length: TOTAL }, (_, i) => ({ importId: 'x', seq: i, at: 1000 + i, sender: 0, kind: 'text', text: `m${i}` }));
/** Reads under way: each one waits until the test lets it go. */
let reads: { go: () => void }[] = [];
let version = 0;
const list = [{ id: 'x', meta: { chatId: 'c', people: [{ name: 'Ana' }] } }];

mock.module('@/i18n', () => ({ t: (k: string) => k, getLocale: () => 'pt' }));
mock.module('@/data/message-map', () => ({ formatMsgTime: (s: string) => s, STICKER_BUBBLE_SIZE: 100 }));
mock.module('@/data/api/media', () => ({ mediaFileURL: (id: string) => id }));
mock.module('@/data/media-cache', () => ({ formatBytes: String }));
mock.module('@/data/imports-store', () => ({
  importsOfChat: () => list,
  loadImports: async () => {},
  useImports: () => ({ list }),
  useImportsVersion: () => version,
}));
mock.module('@/data/db/imports', () => ({
  searchImported: async () => [],
  importedBefore: (_: string[], before: Cursor | null, limit: number) =>
    new Promise<ImportedRow[]>((done) => {
      const page = all.filter((r) => !before || r.at < before.at).reverse().slice(0, limit);
      reads.push({ go: () => done(page) });
    }),
}));
const { useImportedThread } = await import('@/hooks/use-imported-thread');

let shown: ReturnType<typeof useImportedThread>;
let tree: ReactTestRenderer;
const IDS = ['x'];
function Thread({ since }: { since: number }) {
  shown = useImportedThread({ ids: IDS, since });
  return null;
}
const draw = (since = -Infinity) => act(async () => void (tree ? tree.update(<Thread since={since} />) : (tree = create(<Thread since={since} />))));
const more = () => act(async () => void shown.more());
/** Let the oldest read go, or the newest: a phone answers in either order. */
const answer = (which: 'first' | 'last' = 'first') => act(async () => (which === 'first' ? reads.shift() : reads.pop())?.go());
const settle = async () => {
  while (reads.length) await answer();
};
const seen = () => shown.messages.filter((m) => m.id !== 'wa:end').map((m) => m.text);
const newest = (n: number) => all.slice(-n).map((r) => r.text);

beforeEach(() => {
  reads = [];
  version = 0;
});
afterEach(async () => {
  await act(async () => tree.unmount());
  tree = undefined as unknown as ReactTestRenderer;
});

test('the end of the list is reached before the first page is here', async () => {
  await draw();
  await more();
  await settle();
  expect(new Set(seen()).size).toBe(seen().length);
  expect(seen()).toEqual(newest(seen().length));
});

test('a photo that finishes while a page is read takes nothing off the screen', async () => {
  for (const order of ['first', 'last'] as const) {
    reads = [];
    await draw();
    await settle();
    const before = seen().length;
    await more();
    version++;
    await draw();
    await answer(order);
    await settle();
    expect(seen()).toEqual(newest(seen().length));
    expect(seen().length).toBeGreaterThan(before);
  }
});

test('all of them are there in the end, each once, however often a photo finishes', async () => {
  await draw();
  await settle();
  for (let i = 0; i < 60 && !shown.done; i++) {
    await more();
    if (i % 2) {
      version++;
      await draw();
    }
    await settle();
  }
  expect(seen()).toEqual(newest(TOTAL));
});
