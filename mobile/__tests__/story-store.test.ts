import { beforeEach, expect, mock, test } from 'bun:test';

/** A story on its way, a feed that is read meanwhile, and an app that is closed (#815). */
class ApiError extends Error {
  constructor(public status: number, public code = '') {
    super(code);
  }
}
let disk: { id: string; kind: string; at: string; what: unknown }[] = [];
let lost = false;
let sent: (name: string) => unknown = () => { throw new ApiError(404); };
let created: string[] = [];
let uploads = 0;
const dto = (id: string) => ({ id, own: true });
mock.module('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
mock.module('react-native', () => ({ AppState: { addEventListener: () => ({}) } }));
mock.module('@/data/api/client', () => ({ ApiError }));
mock.module('@/data/api/media', () => ({ mediaFileURL: (u: string) => u, uploadMedia: async () => ({ id: `m${++uploads}`, url: '/u' }) }));
mock.module('@/data/media-cache', () => ({ mediaIdFromURL: () => 'm' }));
mock.module('@/data/story-render', () => ({ renderStory: async () => ({}) }));
mock.module('@/data/video-upload', () => ({ prepareVideo: async (uri: string) => ({ uri }) }));
mock.module('@/data/moment-store', () => ({ refreshMoments: async () => {} }));
mock.module('@/data/share-out', () => ({ shareOut: async () => {} }));
mock.module('@/data/toast-store', () => ({ showToast: () => {} }));
mock.module('@/i18n', () => ({ t: (k: string) => k, getLocale: () => 'pt' }));
mock.module('@/data/on-its-way', () => ({
  keepOnItsWay: async (kind: string, id: string, what: unknown) => (disk.push({ id, kind, at: '', what }), what),
  forgetOnItsWay: async (id: string) => void (disk = disk.filter((d) => d.id !== id)),
  leftOnItsWay: async () => [...disk],
}));
mock.module('@/data/api/stories', () => ({
  createStory: async (body: { client_id: string }) => {
    created.push(body.client_id);
    if (lost) throw new TypeError('Network request failed');
    return dto('new');
  },
  sentStory: async (name: string) => sent(name),
  listStories: async () => [dto('a')],
  mapStoryDTO: ({ id }: { id: string }) => ({ id, isOwn: true }),
  getStory: async () => dto('a'),
  mapPoll: () => undefined, mapPolls: () => [], reactStory: async () => ({}), setCommentSettings: async () => {}, voteStoryPoll: async () => ({}),
}));
const store = await import('@/data/story-store');
const settle = () => new Promise((r) => setTimeout(r, 5));
const ids = () => store.getStoriesLocal().map((s) => [s.id, s.uploadStatus]);
const photo = { kind: 'image' as const, caption: '', localMediaUri: 'file:///p.jpg' };
beforeEach(() => {
  store.resetStoryStore();
  [disk, lost, created, uploads] = [[], false, [], 0];
  sent = () => { throw new ApiError(404); };
});

test('reading the feed again does not take away one that did not get there', async () => {
  lost = true;
  const id = store.queueStoryPublish(photo);
  await settle();
  await store.refreshStories();
  expect(ids()).toEqual([[id, 'failed'], ['a', undefined]]);
});

test('the app closed on it: it is there to be tried again, by the same name', async () => {
  lost = true;
  const id = store.queueStoryPublish(photo);
  await settle();
  store.resetStoryStore();
  expect([await store.restoreStories(), await store.restoreStories()]).toEqual([1, 0]);
  lost = false;
  store.retryStoryPublish(id);
  await settle();
  expect([created, ids(), disk]).toEqual([[id, id], [['new', undefined]], []]);
});

test('one that arrived is not published again, also when its day has passed', async () => {
  lost = true;
  const id = store.queueStoryPublish(photo);
  await settle();
  const before = uploads;
  sent = () => { throw new ApiError(410, 'story_over'); };
  store.retryStoryPublish(id);
  await settle();
  expect([uploads, created.length, ids(), disk]).toEqual([before, 1, [], []]);
});

test('a draft goes by its own name, is kept where it was, and says when it is out', async () => {
  let out = 0;
  sent = (name) => (name === 'draft_1' ? dto('there') : null);
  store.queueStoryPublish({ ...photo, clientId: 'draft_1' }, { onPublished: () => (out += 1), onFailed: () => {} });
  await settle();
  expect([out, created, uploads, disk]).toEqual([1, [], 0, []]);
});
