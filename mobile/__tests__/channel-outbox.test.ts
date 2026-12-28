import { expect, mock, test } from 'bun:test';

/** What goes to a channel with a filter on. */
const uploaded: { uri: string; mimeType?: string }[] = [];
let worn = 0;
let down = false;
mock.module('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
mock.module('@/data/api/media', () => ({
  uploadMedia: async (it: { uri: string; mimeType?: string }) => {
    uploaded.push(it);
    if (down) throw new Error('offline');
    return { id: 'm1', url: 'https://x/m1' };
  },
}));
/** What is written on the phone, by its id. */
let disk: { id: string; kind: string; at: string; what: unknown }[] = [];
mock.module('@/data/on-its-way', () => ({
  keepOnItsWay: async (kind: string, id: string, what: unknown) => (disk.push({ id, kind, at: '2026-12-28T10:00:00Z', what }), what),
  forgetOnItsWay: async (id: string) => void (disk = disk.filter((d) => d.id !== id)),
  leftOnItsWay: async (kind: string) => disk.filter((d) => d.kind === kind),
}));
const names: (string | undefined)[] = [];
let there = false;
mock.module('@/data/api/channels', () => ({
  createChannelPost: async (_: string, body: { client_id?: string }) => (names.push(body.client_id), { id: 'p1' }),
  sentChannelPost: async () => {
    if (!there) throw new Error('404');
    return { id: 'p1' };
  },
}));
mock.module('@/data/channel-store', () => ({ postSent: () => {} }));
mock.module('@/data/share-out', () => ({ shareOut: async () => {} }));
mock.module('@/data/video-upload', () => ({ prepareVideo: async (uri: string, o: { wear: { id: string } }) => (worn++, { uri: `${uri}#${o.wear.id}` }) }));

const { publishInChannel, resetChannelOutbox, restoreChannelPosts, retryPost, useChannelOutbox } = await import('@/data/channel-outbox');
const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r));
};
const mono = { id: 'mono', controls: [], seed: 0 } as never;

test('a video goes out wearing the filter that it was seen with, which is put on once', async () => {
  down = true;
  publishInChannel('c', { text: 'oi', type: 'video', apps: [], file: { uri: 'file:///v.mov', mime: 'video/quicktime', durationMs: 4000, wear: mono } });
  await settle();
  down = false;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const box = () => useChannelOutbox('c');
  retryPost('c', box().waiting[0].id);
  await settle();
  expect(uploaded.map((u) => [u.uri, u.mimeType])).toEqual([['file:///v.mov#mono', 'video/mp4'], ['file:///v.mov#mono', 'video/mp4']]);
  expect(worn).toBe(1);
  expect(box().sent).toEqual([{ id: 'p1', file: 'file:///v.mov#mono' }]);
});

test('and one with none goes as it is', async () => {
  publishInChannel('d', { text: '', type: 'video', apps: [], file: { uri: 'file:///w.mov', mime: 'video/quicktime' } });
  await settle();
  expect(uploaded.at(-1)).toMatchObject({ uri: 'file:///w.mov', mimeType: 'video/quicktime' });
  expect(worn).toBe(1);
});

test('what the app was closed on is there to be tried again, unless it had arrived (#815)', async () => {
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const box = () => useChannelOutbox('e');
  down = true;
  publishInChannel('e', { text: 'oi', type: 'image', apps: [], file: { uri: 'file:///p.jpg', mime: 'image/jpeg' } });
  await settle();
  const [{ id }] = box().waiting;
  const left = [...disk];
  resetChannelOutbox();
  expect(box().waiting).toEqual([]);
  expect(await restoreChannelPosts()).toBe(1);
  expect(box().waiting.map((w) => [w.id, w.failed])).toEqual([[id, true]]);
  down = false;
  retryPost('e', id);
  await settle();
  expect([names.at(-1), box().waiting, disk]).toEqual([id, [], []]);
  disk = left;
  there = true;
  expect([await restoreChannelPosts(), disk]).toEqual([0, []]);
});
