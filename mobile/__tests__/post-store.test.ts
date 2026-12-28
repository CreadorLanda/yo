import { beforeEach, describe, expect, mock, test } from 'bun:test';

import type { CreatePostBody, PostDTO } from '@/data/api/posts';

/** Posts and reels, one list for each author, and what people do on them. */
class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}
type Reply = PostDTO | Error;
let page: Record<string, PostDTO[]> = {};
let onGet: (id: string) => Reply;
let onReact: (id: string, emojis: string[]) => Promise<Reply>;
let onSettings: () => Reply;
let onSent: (name: string) => Reply;
let lost: Error | null = null;
let created: CreatePostBody[] = [];
let reacted: string[][] = [];
let settings: Record<string, unknown>[] = [];
let asked: { author?: string; before?: string }[] = [];
let toasts: string[] = [];
/** What the server says to whoever asks for the feed. */
let noFeed: Error | null = null;
const give = <T>(r: T | Error): T => {
  if (r instanceof Error) throw r;
  return r;
};

mock.module('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
mock.module('@/data/api/client', () => ({ ApiError }));
let went: string[] = [];
const named = (wear?: { id: string }) => (wear ? `+${wear.id}` : '');
mock.module('@/data/api/media', () => ({
  uploadMedia: async ({ uri }: { uri: string }) => {
    went.push(uri);
    return { id: `m${went.length}` };
  },
}));
mock.module('@/data/video-upload', () => ({ prepareVideo: async (uri: string, { wear }: { wear?: { id: string } }) => ({ uri: uri + named(wear) }) }));
mock.module('@/data/lens/bake', () => ({ bakeWear: async (uri: string, wear: { id: string }) => ({ uri: uri + named(wear) }) }));
mock.module('@/data/effect-render', () => ({
  effectRender: async (clip: { uri: string }, effect: { id: string }, { wear }: { wear?: { id: string } }) => `${clip.uri}${named(wear)}+${effect.id}`,
}));
mock.module('@/data/story-render', () => ({
  renderReel: async (parts: { uri: string; speed: number }[]) => {
    went.push(parts.map((p) => `${p.uri}@${p.speed}`).join(' '));
    return { id: `m${went.length}` };
  },
  renderStory: async (made: string) => {
    went.push(made);
    return { id: `m${went.length}` };
  },
}));
/** What is written on the phone, by its id. */
let disk: { id: string; kind: string; at: string; what: unknown }[] = [];
mock.module('@/data/on-its-way', () => ({
  keepOnItsWay: async (kind: string, id: string, what: unknown) => (disk.push({ id, kind, at: '2026-12-28T10:00:00Z', what }), what),
  forgetOnItsWay: async (id: string) => void (disk = disk.filter((d) => d.id !== id)),
  leftOnItsWay: async (kind: string) => disk.filter((d) => d.kind === kind),
}));
mock.module('@/data/share-out', () => ({ shareOut: async () => {} }));
mock.module('@/data/toast-store', () => ({ showToast: (text: string) => void toasts.push(text) }));
mock.module('@/i18n', () => ({ t: (k: string) => k }));
mock.module('@/data/api/posts', () => ({
  listPosts: async (o: { author: string; before?: string; limit: number }) => {
    asked.push(o);
    const all = page[o.author] ?? [];
    return all.filter((p) => !o.before || p.created_at < o.before).slice(0, o.limit);
  },
  listFeed: async (o: { before?: string; limit: number }) => {
    if (noFeed) throw noFeed;
    const all = page.feed ?? [];
    return all.filter((p) => !o.before || p.created_at < o.before).slice(0, o.limit);
  },
  getPost: async (id: string) => give(onGet(id)),
  sentPost: async (name: string) => give(onSent(name)),
  createPost: async (body: CreatePostBody) => {
    created.push(body);
    if (lost) throw lost;
    return dto('new', { visibility: body.visibility });
  },
  deletePost: async () => {},
  setPostReactions: async (id: string, emojis: string[]) => {
    reacted.push(emojis);
    return give(await onReact(id, emojis));
  },
  patchPostSettings: async (_: string, patch: Record<string, unknown>) => {
    settings.push(JSON.parse(JSON.stringify(patch)));
    return give(onSettings());
  },
}));

const store = await import('@/data/post-store');

const dto = (id: string, over: Partial<PostDTO> = {}): PostDTO => ({
  id,
  author_id: 'ana',
  kind: 'post',
  caption: id,
  visibility: 'contacts',
  media: [{ id: `m-${id}`, kind: 'image', url: `/api/media/m-${id}/file` }],
  is_own: true,
  created_at: '2026-12-26T10:00:00Z',
  allow_comments: true,
  allow_anonymous_replies: false,
  comments_private: false,
  allow_reactions: true,
  comment_count: 0,
  reactions: [],
  my_reactions: [],
  ...over,
});
/** The hooks are read as plain functions: `react` is a stand-in here. */
const grid = store.usePosts;
const ids = (author: string) => grid(author).posts.map((p) => p.id);
const one = (id: string) => store.findPost(id)!;

beforeEach(() => {
  store.resetPostStore();
  page = {};
  created = [];
  went = [];
  reacted = [];
  settings = [];
  asked = [];
  toasts = [];
  noFeed = null;
  onGet = (id) => dto(id);
  onReact = async (id, emojis) => dto(id, { my_reactions: emojis, reactions: emojis.map((emoji) => ({ emoji, count: 1 })) });
  onSettings = () => dto('a');
  onSent = () => new ApiError(404, 'post_not_found');
  lost = null;
  disk = [];
});

describe('one grid for each person', () => {
  test('mine and theirs do not mix', async () => {
    page = { me: [dto('a')], rui: [dto('b', { is_own: false })] };
    await Promise.all([store.refreshPosts('me'), store.refreshPosts('rui')]);
    expect([ids('me'), ids('rui'), ids('eva')]).toEqual([['a'], ['b'], []]);
  });

  test('older ones come a page at a time, and none twice', async () => {
    const at = (n: number) => new Date(Date.UTC(2026, 11, 26, 0, 0, 100 - n)).toISOString();
    page = { me: Array.from({ length: 35 }, (_, i) => dto(`p${i}`, { created_at: at(i) })) };
    await store.refreshPosts('me');
    expect([ids('me').length, grid('me').more]).toEqual([30, true]);
    await store.loadMorePosts('me');
    expect(ids('me')).toEqual(page.me.map((p) => p.id));
    expect(grid('me').more).toBe(false);
    await store.loadMorePosts('me');
    expect(asked).toHaveLength(2);
  });

  test('a server from before offers neither comments nor reactions', () => {
    const old = store.mapPostDTO({ id: 'o', author_id: 'x', kind: 'post', caption: '', visibility: 'public', media: [], is_own: false, created_at: '' });
    expect([old.allowComments, old.allowReactions, old.commentCount, old.reactions]).toEqual([false, false, 0, []]);
  });
});

describe('what the people I know have published', () => {
  test('is a list of its own, and what is left on a post shows in both', async () => {
    page = { feed: [dto('b', { is_own: false }), dto('a')], me: [dto('a')] };
    await Promise.all([store.refreshPosts(store.FEED), store.refreshPosts('me')]);
    expect([ids(store.FEED), ids('me')]).toEqual([['b', 'a'], ['a']]);
    await store.reactToPost('a', '🔥');
    expect([store.FEED, 'me'].map((l) => grid(l).posts.find((p) => p.id === 'a')!.myReactions)).toEqual([['🔥'], ['🔥']]);
    await store.removeMyPost('a');
    expect([ids(store.FEED), ids('me')]).toEqual([['b'], []]);
  });

  test('a server from before it has none, and that is not a failure', async () => {
    for (const status of [400, 404]) {
      noFeed = new ApiError(status, 'invalid_id');
      await store.refreshPosts(store.FEED);
      expect(grid(store.FEED)).toMatchObject({ posts: [], loaded: true, error: false });
    }
    noFeed = new Error('offline');
    await store.refreshPosts(store.FEED);
    expect(grid(store.FEED).error).toBe(true);
  });
});

describe('among the stories', () => {
  const at = Date.parse('2026-12-27T10:00:00Z');
  const hours = (n: number) => at + n * 3_600_000;
  test('a post is there for as long as its author chose, and a day when the server does not say', () => {
    const [chosen, silent] = [{ stories_until: '2026-12-29T10:00:00Z' }, {}].map((over) => store.mapPostDTO(dto('a', { created_at: '2026-12-27T10:00:00Z', ...over })));
    expect([hours(47), hours(49)].map((now) => store.isInStories(chosen, now))).toEqual([true, false]);
    expect([hours(23), hours(25)].map((now) => store.isInStories(silent, now))).toEqual([true, false]);
    expect(store.isInStories({ ...silent, uploadStatus: 'failed' }, hours(25))).toBe(true);
  });
});

describe('publishing', () => {
  const input = {
    kind: 'post' as const,
    caption: 'praia',
    visibility: 'contacts' as const,
    onlyShareWith: [],
    hideFrom: [],
    storiesHours: 48,
    policy: { allowComments: true, allowAnonReplies: false, commentsPrivate: true, allowReactions: false },
    items: [{ kind: 'image' as const, uri: 'file:///a.jpg' }],
    authorName: 'Ana',
    authorUsername: 'ana',
    authorAvatar: '',
  };
  const sent = async (over: object) => {
    store.queuePostPublish({ ...input, ...over } as never);
    for (let i = 0; i < 50 && created.length === 0; i++) await Bun.sleep(1);
    return created[0];
  };

  test('says who it is for and what they may do', async () => {
    expect(await sent({ hideFrom: ['rui'] })).toMatchObject({
      visibility: 'contacts',
      hide_from: ['rui'],
      stories_hours: 48,
      allow_comments: true,
      comments_private: true,
      allow_anonymous_replies: false,
      allow_reactions: false,
    });
    expect(created[0].only_share_with).toBeUndefined();
  });

  test('is seen at once on my profile and in the Stories tab, and once in each when it is out', async () => {
    await sent({});
    for (let i = 0; i < 50 && ids('me')[0] !== 'new'; i++) await Bun.sleep(1);
    expect([ids('me'), ids(store.FEED)]).toEqual([['new'], ['new']]);
  });

  test('a post for chosen people names them', async () => {
    expect(await sent({ visibility: 'custom', onlyShareWith: ['eva', 'rui'] })).toMatchObject({ visibility: 'custom', only_share_with: ['eva', 'rui'] });
    expect(created[0].hide_from).toBeUndefined();
  });

  test('goes out wearing its filter, and an effect is drawn over it', async () => {
    const wear = { id: 'zwo/filme', controls: [], seed: 0 };
    const effect = { id: 'my_year', title: '', rows: [] };
    const video = { kind: 'video' as const, durationMs: 9000 };
    const body = await sent({
      items: [
        { kind: 'image', uri: 'a.jpg', wear },
        { ...video, uri: 'b.mp4', wear },
        { ...video, uri: 'c.mp4', wear, effect },
        // Filmed through its filter, which is in the file.
        { ...video, uri: 'd.mp4', effect },
        { ...video, uri: 'e.mp4' },
      ],
    });
    expect(went).toEqual(['a.jpg+zwo/filme', 'b.mp4+zwo/filme', 'c.mp4+zwo/filme+my_year', 'd.mp4+my_year', 'e.mp4']);
    expect(body.media_ids).toEqual(['m1', 'm2', 'm3', 'm4', 'm5']);
  });

  test('a reel in parts is made into one video first, and it is that one that is posted', async () => {
    const parts = [
      { uri: 'a.mp4', durationMs: 3000, speed: 1 as const },
      { uri: 'b.mp4', durationMs: 6000, speed: 3 as const },
    ];
    store.queuePostPublish({
      kind: 'reel', caption: '', visibility: 'contacts', onlyShareWith: [], hideFrom: [], storiesHours: 24,
      policy: { allowComments: true, allowAnonReplies: false, commentsPrivate: false, allowReactions: false },
      items: [{ uri: 'a.mp4', kind: 'video', durationMs: 5000, parts }],
      authorName: '', authorUsername: '', authorAvatar: '',
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(went).toEqual(['a.mp4@1 b.mp4@3']);
    expect(created[0].media_ids).toEqual(['m1']);
    // The first part is not the reel: what is shown is what the server made.
    expect(grid('me').posts[0].slides[0].uri).not.toBe('a.mp4');
  });

  test('the tile on its way says it too', () => {
    store.queuePostPublish({ ...input, hideFrom: ['a', 'b'] } as never);
    expect(grid('me').posts[0]).toMatchObject({ uploadStatus: 'uploading', hideCount: 2, allowReactions: false, commentsPrivate: true });
  });
});

describe('reacting', () => {
  test('shows at once, in the grid and in the open post', async () => {
    page = { rui: [dto('a', { is_own: false, reactions: [{ emoji: '🔥', count: 3 }] })] };
    await store.refreshPosts('rui');
    let answer!: (r: Reply) => void;
    onReact = () => new Promise((done) => (answer = done));
    const going = store.reactToPost('a', '🔥');
    expect(grid('rui').posts[0]).toMatchObject({ myReactions: ['🔥'], reactions: [{ emoji: '🔥', count: 4 }] });
    answer(dto('a', { is_own: false, my_reactions: ['🔥'], reactions: [{ emoji: '🔥', count: 9 }] }));
    await going;
    expect(one('a').reactions).toEqual([{ emoji: '🔥', count: 9 }]);
  });

  test('quick taps go one after the other, and the last one stands', async () => {
    await store.loadPost('a');
    const answers: (() => void)[] = [];
    onReact = (id, emojis) => new Promise((done) => answers.push(() => done(dto(id, { my_reactions: emojis }))));
    const going = store.reactToPost('a', '❤️');
    void store.reactToPost('a', '❤️');
    void store.reactToPost('a', '😂');
    expect(reacted).toEqual([['❤️']]);
    answers[0]();
    await Bun.sleep(1);
    // What the first answer says is already old: the screen keeps the last tap.
    expect(one('a').myReactions).toEqual(['😂']);
    answers[1]();
    await going;
    expect(reacted).toEqual([['❤️'], ['😂']]);
    expect(one('a').myReactions).toEqual(['😂']);
  });

  test('a third emoji takes the place of the oldest', async () => {
    onGet = (id) => dto(id, { my_reactions: ['❤️', '🔥'] });
    await store.loadPost('a');
    await store.reactToPost('a', '😂');
    expect(reacted).toEqual([['🔥', '😂']]);
  });

  test('one that is refused goes back to what the server has', async () => {
    await store.loadPost('a');
    onReact = async () => new ApiError(403, 'reactions_disabled');
    onGet = (id) => dto(id, { allow_reactions: false });
    await store.reactToPost('a', '❤️');
    expect(one('a')).toMatchObject({ myReactions: [], allowReactions: false });
    expect(toasts).toEqual(['posts.react_failed']);
  });
});

describe('what the author allows', () => {
  test('only what changed is sent, and a refusal is undone', async () => {
    page = { me: [dto('a')] };
    await store.refreshPosts('me');
    onSettings = () => dto('a', { allow_comments: false });
    await store.changePostPolicy('a', { allowComments: false });
    expect(settings).toEqual([{ allow_comments: false }]);
    expect(grid('me').posts[0].allowComments).toBe(false);

    onSettings = () => new ApiError(500, 'internal');
    await store.changePostPolicy('a', { allowReactions: false });
    expect(one('a')).toMatchObject({ allowComments: false, allowReactions: true });
    expect(toasts).toEqual(['posts.settings_failed']);
  });
});

describe('the open post', () => {
  test('opened from a link it is in no grid', async () => {
    expect(await store.loadPost('x')).toBe('ok');
    expect(one('x').caption).toBe('x');
    expect(ids('me')).toEqual([]);
  });

  test('one that is gone, or no longer for me, leaves the grid; a bad connection does not take it away', async () => {
    page = { rui: [dto('a', { is_own: false })] };
    await store.refreshPosts('rui');
    onGet = () => new Error('offline');
    expect(await store.loadPost('a')).toBe('failed');
    expect(ids('rui')).toEqual(['a']);
    onGet = () => new ApiError(404, 'post_not_found');
    expect(await store.loadPost('a')).toBe('gone');
    expect(ids('rui')).toEqual([]);
  });

  test('its pictures stay the same objects when it is read again', async () => {
    await store.loadPost('a');
    const before = one('a').slides[0];
    await store.loadPost('a');
    expect(one('a').slides[0]).toBe(before);
  });
});

describe('what is on its way is not lost, nor sent twice (#815)', () => {
  const settle = () => new Promise((r) => setTimeout(r, 5));
  const reel = {
    kind: 'reel' as const, caption: 'oi', visibility: 'contacts' as const, onlyShareWith: [], hideFrom: [], storiesHours: 24,
    policy: { allowComments: true, allowAnonReplies: false, commentsPrivate: false, allowReactions: true },
    items: [{ uri: 'file:///r.mp4', kind: 'video' as const }], authorName: '', authorUsername: '', authorAvatar: '',
  };

  test('it is written down while it goes, and no longer once it is there', async () => {
    const id = store.queuePostPublish(reel);
    await Promise.resolve();
    expect(disk.map((d) => d.id)).toEqual([id]);
    await settle();
    expect(created[0].client_id).toBe(id);
    expect([disk, ids('me')]).toEqual([[], ['new']]);
  });

  test('the app closed on it: it is there to be tried again, with a list that comes after', async () => {
    lost = new TypeError('Network request failed');
    const id = store.queuePostPublish(reel);
    await settle();
    store.resetPostStore();
    page = { me: [dto('a')] };
    expect(await store.restorePosts()).toBe(1);
    expect(await store.restorePosts()).toBe(0);
    await store.refreshPosts('me');
    expect(ids('me')).toEqual([id, 'a']);
    expect(one(id).uploadStatus).toBe('failed');
    lost = null;
    store.retryPostPublish(id);
    await settle();
    expect(created.at(-1)?.client_id).toBe(id);
    expect([ids('me'), disk]).toEqual([['new', 'a'], []]);
  });

  test('only the answer was lost: another try finds it there, and uploads nothing', async () => {
    lost = new TypeError('Network request failed');
    const id = store.queuePostPublish(reel);
    await settle();
    const [uploads, posts] = [went.length, created.length];
    onSent = (name) => (name === id ? dto('there') : new ApiError(404, ''));
    store.retryPostPublish(id);
    await settle();
    expect([went.length, created.length, ids('me'), disk]).toEqual([uploads, posts, ['there'], []]);
  });

  test('it arrived, and the app was closed before knowing: it is not said to have failed', async () => {
    disk = [{ id: 'pending_x', kind: 'post', at: '2026-12-28T10:00:00Z', what: reel }];
    onSent = () => dto('there');
    expect(await store.restorePosts()).toBe(0);
    expect([ids('me'), disk]).toEqual([[], []]);
  });

  test('without a network nothing is known, and another try does not go blind', async () => {
    disk = [{ id: 'pending_x', kind: 'post', at: '2026-12-28T10:00:00Z', what: reel }];
    onSent = () => new TypeError('Network request failed');
    expect(await store.restorePosts()).toBe(1);
    store.retryPostPublish('pending_x');
    await settle();
    expect([created.length, one('pending_x').uploadStatus]).toEqual([0, 'failed']);
  });

  test('thrown away, it does not come back', async () => {
    lost = new TypeError('Network request failed');
    const id = store.queuePostPublish(reel);
    await settle();
    store.discardPendingPost(id);
    await settle();
    expect([ids('me'), await store.restorePosts()]).toEqual([[], 0]);
  });
});
