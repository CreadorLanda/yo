import { beforeEach, describe, expect, mock, test } from 'bun:test';

import type { ChannelPost } from '@/data/mock';

/** A channel's posts, drawn and sent as any message. */
mock.module('@/data/on-its-way', () => ({ keepOnItsWay: async (_k: string, _id: string, what: unknown) => what, forgetOnItsWay: async () => {}, leftOnItsWay: async () => [] }));
mock.module('@/data/video-upload', () => ({ prepareVideo: async (uri: string) => ({ uri }) }));
mock.module('@/data/message-map', () => ({ formatMsgTime: (at: string) => at.slice(11, 16) }));
mock.module('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
type Answer = () => Promise<unknown>;
const calls: [string, unknown][] = [];
let uploads: Answer[] = [];
let posts: Answer[] = [];
const merged: string[] = [];
const shared: unknown[] = [];
mock.module('@/data/api/media', () => ({
  mediaFileURL: (path: string) => path,
  uploadMedia: (o: { uri: string }) => {
    calls.push(['upload', o.uri]);
    return uploads.shift()!();
  },
}));
mock.module('@/data/api/channels', () => ({
  sentChannelPost: async () => ({}),
  createChannelPost: (_: string, post: unknown) => {
    calls.push(['post', post]);
    return posts.shift()!();
  },
}));
mock.module('@/data/channel-store', () => ({ postSent: (_: string, p: { id: string }) => merged.push(p.id) }));
mock.module('@/data/share-out', () => ({ shareOut: async (to: { apps: string[] }, what: unknown) => void shared.push([to.apps, what]) }));

const { landed, postBubbles } = await import('@/data/channel-thread');
const { dropPost, publishInChannel, resetChannelOutbox, retryPost, useChannelOutbox } = await import('@/data/channel-outbox');

const post = (id: string, over: Partial<ChannelPost> = {}): ChannelPost =>
  ({ id, text: id, timestamp: '', views: 0, authorId: 'ana', createdAt: '2026-12-25T10:00:00Z', ...over }) as ChannelPost;
const ctx = { me: 'me', channel: 'c1', team: new Map(), usernames: [], rows: new Map(), files: new Map() };
const ok = (v: unknown) => async () => v;
const no = async () => {
  throw new Error('offline');
};
const settle = () => new Promise((done) => setTimeout(done, 5));

describe('drawn', () => {
  test('a follower sees the channel speak, and its team sees who did', () => {
    const [asFollower] = postBubbles([post('a')], [], ctx);
    expect(asFollower).toMatchObject({ fromMe: false, senderId: 'c1', timestamp: '10:00', views: '0' });
    expect(asFollower.senderName).toBeUndefined();
    const team = new Map([['ana', { name: 'Ana', avatar: 'ana.jpg' }]]);
    const [asTeam, mine] = postBubbles([post('a'), post('b', { authorId: 'me' })], [], { ...ctx, team });
    expect(asTeam).toMatchObject({ senderId: 'ana', senderName: 'Ana', senderAvatarUri: 'ana.jpg' });
    expect(mine).toMatchObject({ fromMe: true });
    expect(mine.senderId).toBeUndefined();
  });

  test('a photo and a video take the room they need before they load', () => {
    const [photo, video, old, game] = postBubbles(
      [
        post('p', { type: 'image', mediaUri: 'p.jpg', media: { width: 300, height: 400 } }),
        post('v', { type: 'video', mediaUri: 'v.mp4', media: { width: 1, height: 2, durationSec: 9 } }),
        // From before a post said what it is.
        post('o', { mediaUri: 'o.jpg' }),
        post('g', { type: 'game' }),
      ],
      [],
      ctx,
    );
    expect(photo.media).toEqual({ type: 'image', uri: 'p.jpg', width: 300, height: 400 });
    expect(video.media).toEqual({ type: 'video', uri: 'v.mp4', width: 1, height: 2, durationSec: 9 });
    expect(old.media).toEqual({ type: 'image', uri: 'o.jpg' });
    expect(game.media).toBeUndefined();
  });

  test('what went from here keeps its row and its file', () => {
    const [m] = postBubbles([post('p', { type: 'image', mediaUri: 'https://x/p' })], [], {
      ...ctx, rows: new Map([['p', 'tmp_1']]), files: new Map([['p', 'file:///p.jpg']]),
    });
    expect(m).toMatchObject({ id: 'p', rowId: 'tmp_1', media: { uri: 'file:///p.jpg' } });
  });

  test('what is on its way comes last, and says so', () => {
    const w = { id: 'tmp_1', at: '2026-12-25T10:05:00Z', text: 'olá', type: 'image' as const, apps: [], file: { uri: 'f', width: 3, height: 4 } };
    const out = postBubbles([post('a')], [{ ...w, failed: false }, { ...w, id: 'tmp_2', failed: true }], ctx);
    expect(out.map((m) => [m.id, m.status])).toEqual([['a', undefined], ['tmp_1', 'sending'], ['tmp_2', 'failed']]);
    expect(out[1].media).toEqual({ type: 'image', uri: 'f', width: 3, height: 4 });
    expect(out[1].views).toBeUndefined();
  });
});

describe('the card of a link', () => {
  const words = 'veja https://exemplo.com/a';
  const linkPreview = { url: 'https://exemplo.com/a', title: 'Exemplo', site: 'exemplo.com' };

  test('has its place from the moment it is sent, and is only of the link in the words', () => {
    const w = { id: 'tmp_1', at: '2026-12-25T10:05:00Z', text: words, type: 'text' as const, apps: [], failed: false };
    const out = postBubbles(
      [post('a', { text: words, linkWait: true }), post('b', { text: words, linkPreview }), post('c', { text: 'afinal não', linkPreview })],
      [w, { ...w, id: 'tmp_2', failed: true }, { ...w, id: 'tmp_3', text: 'olá' }],
      ctx,
    );
    expect(out.map((m) => [m.id, m.linkWait, m.linkPreview?.title])).toEqual([
      ['a', true, undefined],
      ['b', undefined, 'Exemplo'],
      ['c', undefined, undefined],
      ['tmp_1', true, undefined],
      ['tmp_2', undefined, undefined],
      ['tmp_3', undefined, undefined],
    ]);
  });
});

describe('already there', () => {
  const w = { id: 'tmp_1', at: '2026-12-25T10:00:30Z', text: 'olá', type: 'text' as const, apps: [], failed: false };
  const mine = (id: string, over = {}) => post(id, { authorId: 'me', text: 'olá', type: 'text', ...over });

  test('the same words of mine from about now, once each', () => {
    expect([...landed([mine('a')], [w, { ...w, id: 'tmp_2' }], 'me')]).toEqual([['a', 'tmp_1']]);
    expect(landed([mine('a', { createdAt: '2026-12-25T09:00:00Z' })], [w], 'me').size).toBe(0);
    expect(landed([mine('a', { authorId: 'ana' })], [w], 'me').size).toBe(0);
    expect(landed([mine('a')], [w], undefined).size).toBe(0);
  });

  test('a photo is known by its file', () => {
    const p = { ...w, type: 'image' as const, file: { uri: 'f' } };
    const there = [mine('a', { type: 'image', mediaUri: 'https://x/api/media/1' })];
    expect(landed(there, [p], 'me').size).toBe(0);
    expect(landed(there, [{ ...p, media_url: '/api/media/2' }], 'me').size).toBe(0);
    expect(landed(there, [{ ...p, media_url: '/api/media/1' }], 'me').get('a')).toBe('tmp_1');
  });
});

describe('sent', () => {
  beforeEach(() => {
    resetChannelOutbox();
    uploads = [];
    posts = [];
    calls.length = merged.length = shared.length = 0;
  });

  test('one that does not go out stays, and another try does not upload it twice', async () => {
    uploads = [ok({ url: '/api/media/9', id: '9' })];
    posts = [no, ok({ id: 'p9' })];
    publishInChannel('c1', { text: ' olá ', type: 'image', file: { uri: 'file:///a.jpg' }, apps: ['instagram'] });
    expect(useChannelOutbox('c1').waiting[0]).toMatchObject({ text: 'olá', failed: false });
    await settle();
    const [failed] = useChannelOutbox('c1').waiting;
    expect(failed).toMatchObject({ failed: true, media_url: '/api/media/9' });
    expect([merged, shared]).toEqual([[], []]);
    retryPost('c1', failed.id);
    await settle();
    expect(calls.map(([what]) => what)).toEqual(['upload', 'post', 'post']);
    expect(useChannelOutbox('c1')).toMatchObject({ waiting: [], sent: [{ id: 'p9', file: 'file:///a.jpg' }] });
    expect(useChannelOutbox('c1').rows.get('p9')).toBe(failed.id);
    expect(merged).toEqual(['p9']);
    expect(shared).toEqual([[['instagram'], { kind: 'post', caption: 'olá', mediaIds: ['9'] }]]);
  });

  test('they go in the order they were written, each channel by itself', async () => {
    let first!: (v: unknown) => void;
    posts = [() => new Promise((done) => (first = done)), ok({ id: 'other' }), ok({ id: 'second' })];
    publishInChannel('c1', { text: 'um', type: 'text', apps: [] });
    await settle();
    publishInChannel('c1', { text: 'dois', type: 'text', apps: [] });
    publishInChannel('c2', { text: 'três', type: 'text', apps: [] });
    await settle();
    expect(merged).toEqual(['other']);
    first({ id: 'first' });
    await settle();
    expect(merged).toEqual(['other', 'first', 'second']);
  });

  test('one given up on goes away, and nobody else gets it after signing out', async () => {
    posts = [no];
    publishInChannel('c1', { text: 'um', type: 'text', apps: [] });
    await settle();
    dropPost('c1', [useChannelOutbox('c1').waiting[0].id]);
    expect(useChannelOutbox('c1').waiting).toEqual([]);

    let up!: (v: unknown) => void;
    uploads = [() => new Promise((done) => (up = done))];
    publishInChannel('c1', { text: '', type: 'image', file: { uri: 'x' }, apps: [] });
    await settle();
    resetChannelOutbox();
    up({ url: '/api/media/1', id: '1' });
    await settle();
    expect(calls.filter(([what]) => what === 'post')).toHaveLength(1);
    expect(useChannelOutbox('c1')).toMatchObject({ waiting: [], sent: [] });
  });
});
