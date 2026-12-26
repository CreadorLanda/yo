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
mock.module('@/data/api/channels', () => ({ createChannelPost: async () => ({ id: 'p1' }) }));
mock.module('@/data/channel-store', () => ({ postSent: () => {} }));
mock.module('@/data/share-out', () => ({ shareOut: async () => {} }));
mock.module('@/data/video-upload', () => ({ prepareVideo: async (uri: string, o: { wear: { id: string } }) => (worn++, { uri: `${uri}#${o.wear.id}` }) }));

const { publishInChannel, retryPost, useChannelOutbox } = await import('@/data/channel-outbox');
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
