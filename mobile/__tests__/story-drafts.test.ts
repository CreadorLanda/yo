import { expect, mock, test } from 'bun:test';
import { randomBytes } from 'node:crypto';

import {
  addDraft,
  draftMediaUris,
  MAX_STORY_DRAFTS,
  parseDrafts,
  removeDraft,
  type StoryDraft,
} from '@/data/story-drafts-model';

const draft = (id: string, savedAt: number, localMediaUri?: string): StoryDraft => ({
  id,
  savedAt,
  input: { kind: 'image', caption: '', localMediaUri },
});

test('a saved story goes first and a re-save replaces it', () => {
  let list = addDraft([], draft('a', 1));
  list = addDraft(list, draft('b', 2));
  expect(list.map((d) => d.id)).toEqual(['b', 'a']);
  list = addDraft(list, draft('a', 3));
  expect(list.map((d) => d.id)).toEqual(['a', 'b']);
});

test('the oldest are dropped past the cap, never the newest', () => {
  let list: StoryDraft[] = [];
  for (let i = 0; i < MAX_STORY_DRAFTS + 5; i++) list = addDraft(list, draft(`d${i}`, i));
  expect(list).toHaveLength(MAX_STORY_DRAFTS);
  expect(list[0].id).toBe(`d${MAX_STORY_DRAFTS + 4}`);
  expect(list.some((d) => d.id === 'd0')).toBe(false);
});

test('removing and listing media', () => {
  const list = [draft('a', 2, 'file:///x/a.jpg'), draft('b', 1)];
  expect(draftMediaUris(list)).toEqual(['file:///x/a.jpg']);
  expect(removeDraft(list, 'a').map((d) => d.id)).toEqual(['b']);
});

test('what was written round-trips and garbage is dropped', () => {
  const list = [draft('a', 2, 'file:///x/a.jpg'), draft('b', 1)];
  expect(parseDrafts(JSON.parse(JSON.stringify(list)))).toEqual(list);
  expect(parseDrafts(null)).toEqual([]);
  expect(parseDrafts({})).toEqual([]);
  expect(
    parseDrafts([null, 3, { id: 'x' }, { id: 'y', savedAt: 1, input: { kind: 'nope', caption: '' } }, list[0]]),
  ).toEqual([list[0]]);
});

// ── The store, against an in-memory disk ────────────────────────────────────

let failMove = false;
const disk = new Map<string, Uint8Array>();
const dirs = new Set<string>();
const join = (base: unknown, parts: string[]) =>
  [typeof base === 'string' ? base : (base as { uri: string }).uri, ...parts].join('/').replace(/([^:/])\/{2,}/g, '$1/');

mock.module('expo-file-system', () => ({
  Paths: { document: { uri: 'file:///doc' }, cache: { uri: 'file:///cache' } },
  Directory: class {
    uri: string;
    constructor(base: unknown, ...parts: string[]) {
      this.uri = join(base, parts);
    }
    get exists() {
      return dirs.has(this.uri);
    }
    create() {
      dirs.add(this.uri);
    }
  },
  File: class {
    uri: string;
    constructor(base: unknown, ...parts: string[]) {
      this.uri = join(base, parts);
    }
    get exists() {
      return disk.has(this.uri);
    }
    create() {
      disk.set(this.uri, new Uint8Array());
    }
    write(c: string | Uint8Array) {
      disk.set(this.uri, typeof c === 'string' ? new TextEncoder().encode(c) : c);
    }
    async bytes() {
      const b = disk.get(this.uri);
      if (!b) throw new Error('missing');
      return b;
    }
    open() {
      const uri = this.uri;
      let at = 0;
      return {
        get size() {
          return disk.get(uri)?.length ?? 0;
        },
        offset: 0,
        readBytes(n: number) {
          const b = disk.get(uri);
          if (!b) throw new Error('missing');
          const out = b.slice(at, at + n);
          at += n;
          return out;
        },
        writeBytes(bytes: Uint8Array) {
          const b = disk.get(uri) ?? new Uint8Array();
          const out = new Uint8Array(b.length + bytes.length);
          out.set(b, 0);
          out.set(bytes, b.length);
          disk.set(uri, out);
        },
        close() {},
      };
    }
    delete() {
      disk.delete(this.uri);
    }
    move(to: { uri: string }) {
      if (failMove) throw new Error('crash before move');
      const b = disk.get(this.uri);
      if (!b) throw new Error('missing');
      if (disk.has(to.uri)) throw new Error('exists');
      disk.set(to.uri, b);
      disk.delete(this.uri);
    }
  },
}));

const secrets = new Map<string, string>();
mock.module('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (k: string) => secrets.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => {
    secrets.set(k, v);
  },
  deleteItemAsync: async (k: string) => {
    secrets.delete(k);
  },
}));
mock.module('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(randomBytes(n)) }));

let currentUser: { id: string } | null = { id: 'ana' };
mock.module('@/data/auth-store', () => ({
  bootstrapAuth: async () => currentUser,
  getCurrentUser: () => currentUser,
}));
mock.module('./auth-store', () => ({
  bootstrapAuth: async () => currentUser,
  getCurrentUser: () => currentUser,
}));

const queued: {
  input: { localMediaUri?: string | null };
  onPublished?: (shared: Promise<void>) => void;
  onFailed?: (id: string) => void;
}[] = [];
const removedLocal: string[] = [];
const storyStoreMock = {
  removeStoryLocal: (id: string) => {
    removedLocal.push(id);
  },
  queueStoryPublish: (input: { localMediaUri?: string | null }, opts?: { onPublished?: (shared: Promise<void>) => void; onFailed?: (id: string) => void }) => {
    queued.push({ input, onPublished: opts?.onPublished, onFailed: opts?.onFailed });
    return 'pending';
  },
};
mock.module('@/data/story-store', () => storyStoreMock);
mock.module('./story-store', () => storyStoreMock);

const drafts = await import('@/data/story-drafts');
const tick = () => new Promise((r) => setTimeout(r, 0));

const PHOTO = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);

test('saving writes ciphertext and never the plain bytes or caption', async () => {
  disk.set('file:///cache/pick.jpg', PHOTO);
  const saved = await drafts.saveStoryDraft({
    kind: 'image',
    caption: 'segredo-do-story',
    localMediaUri: 'file:///cache/pick.jpg',
  });
  expect(saved).not.toBeNull();
  expect(drafts.getStoryDrafts().map((d) => d.id)).toEqual([saved!.id]);

  const written = [...disk.entries()].filter(([u]) => u.startsWith('file:///doc/'));
  expect(written.length).toBe(2); // the list and the media
  for (const [, bytes] of written) {
    const text = new TextDecoder().decode(bytes);
    expect(text).not.toContain('segredo-do-story');
    expect(Buffer.from(bytes).includes(Buffer.from(PHOTO))).toBe(false);
  }
  // The key is kept off backups.
  expect(secrets.has('story.drafts.key.v1')).toBe(true);
});

test('the list survives a restart and the media decrypts to the original', async () => {
  drafts.resetStoryDrafts();
  await drafts.bootstrapStoryDrafts();
  const [d] = drafts.getStoryDrafts();
  expect(d.input.caption).toBe('segredo-do-story');
  const uri = await drafts.draftPreviewUri(d);
  expect(uri).not.toBeNull();
  expect([...disk.get(uri!)!]).toEqual([...PHOTO]);
});

test('posting keeps the draft until the server confirms, then removes it', async () => {
  const [d] = drafts.getStoryDrafts();
  expect(await drafts.postStoryDraft(d.id)).toBe('started');
  expect(queued).toHaveLength(1);
  // Handed to the publisher with a readable file, still saved.
  expect([...disk.get(queued[0].input.localMediaUri!)!]).toEqual([...PHOTO]);
  await tick();
  expect(drafts.getStoryDrafts()).toHaveLength(1);

  // Server confirmed: now it goes, media included.
  queued[0].onPublished!(Promise.resolve());
  await tick();
  await tick();
  expect(drafts.getStoryDrafts()).toHaveLength(0);
  expect([...disk.keys()].filter((u) => u.includes('/doc/story-drafts/') && !u.endsWith('ana.sealed'))).toEqual([]);
});

test('a failed post (hook never called) leaves the draft saved', async () => {
  const saved = await drafts.saveStoryDraft({ kind: 'text', caption: 'ficou' });
  expect(await drafts.postStoryDraft(saved!.id)).toBe('started');
  await tick();
  expect(drafts.getStoryDrafts().map((d) => d.id)).toContain(saved!.id);
  // The failure hook frees the draft to be posted again, and drops the failed card.
  const job = queued[queued.length - 1];
  job.onFailed!('pending_x');
  expect(removedLocal).toContain('pending_x');
  expect(await drafts.postStoryDraft(saved!.id)).toBe('started');
  queued[queued.length - 1].onFailed!('pending_y');
});

test('a second tap while posting does not post it twice', async () => {
  const saved = await drafts.saveStoryDraft({ kind: 'text', caption: 'uma vez' });
  const before = queued.length;
  const first = drafts.postStoryDraft(saved!.id);
  const second = drafts.postStoryDraft(saved!.id);
  expect(await second).toBe('busy');
  expect(await first).toBe('started');
  expect(queued.length).toBe(before + 1);
  // Confirmed: it is gone and the guard is released.
  queued[queued.length - 1].onPublished!(Promise.resolve());
  await tick();
  await tick();
  expect(drafts.getStoryDrafts().some((d) => d.id === saved!.id)).toBe(false);
  expect(await drafts.postStoryDraft(saved!.id)).toBe('missing');
});

test('media that cannot be decrypted is reported, not posted', async () => {
  disk.set('file:///cache/c.jpg', PHOTO);
  const saved = await drafts.saveStoryDraft({ kind: 'image', caption: 'c', localMediaUri: 'file:///cache/c.jpg' });
  const sealed = disk.get(saved!.input.localMediaUri!)!.slice();
  sealed[sealed.length - 1] ^= 1;
  disk.set(saved!.input.localMediaUri!, sealed);
  const before = queued.length;
  expect(await drafts.postStoryDraft(saved!.id)).toBe('unreadable');
  expect(queued.length).toBe(before);
  // The guard is released: a later try is not stuck on "busy".
  expect(await drafts.postStoryDraft(saved!.id)).toBe('unreadable');
  await drafts.discardStoryDraft(saved!.id);
});

test('preview and post use different decrypted files', async () => {
  disk.set('file:///cache/d.jpg', PHOTO);
  const saved = await drafts.saveStoryDraft({ kind: 'image', caption: 'd', localMediaUri: 'file:///cache/d.jpg' });
  const preview = await drafts.draftPreviewUri(saved!);
  await drafts.postStoryDraft(saved!.id);
  const job = queued[queued.length - 1];
  expect(job.input.localMediaUri).not.toBe(preview);
  expect(disk.has(preview!)).toBe(true);
  // Cleaned once the post is over.
  job.onFailed!('pending_z');
  expect(disk.has(job.input.localMediaUri!)).toBe(false);
  expect(disk.has(preview!)).toBe(true);
  await drafts.discardStoryDraft(saved!.id);
});

test('a story still to be put together keeps every file, sealed, and one of them only once', async () => {
  disk.set('file:///cache/clip.mp4', PHOTO);
  disk.set('file:///cache/still.jpg', new Uint8Array([9, 9, 9]));
  const render = {
    width: 720,
    height: 1560,
    duration_ms: 4000,
    blur: 0,
    items: [],
    sources: [
      { uri: 'file:///cache/clip.mp4', kind: 'video' as const, durationMs: 4000 },
      { uri: 'file:///cache/still.jpg', kind: 'image' as const },
    ],
  };
  const mine = () => [...disk.keys()].filter((u) => u.includes('/doc/story-drafts/') && u.includes(saved!.id));
  const saved = await drafts.saveStoryDraft({ kind: 'video', caption: 'm', localMediaUri: 'file:///cache/clip.mp4', render });
  expect(mine()).toHaveLength(2);
  drafts.resetStoryDrafts();
  await drafts.bootstrapStoryDrafts();
  expect(await drafts.postStoryDraft(saved!.id)).toBe('started');
  const job = queued[queued.length - 1] as unknown as { input: { render: typeof render }; onPublished: (shared: Promise<void>) => void };
  const [clip, still] = job.input.render.sources;
  expect(clip.uri).toEndWith('.mp4');
  expect([...disk.get(clip.uri)!]).toEqual([...PHOTO]);
  expect([...disk.get(still.uri)!]).toEqual([9, 9, 9]);
  job.onPublished(Promise.resolve());
  await tick();
  await tick();
  expect(mine()).toEqual([]);
  expect(disk.has(clip.uri) || disk.has(still.uri)).toBe(false);
});

test('a story filmed with an effect keeps its pictures and its numbers for later', async () => {
  disk.set('file:///cache/me.mp4', PHOTO);
  disk.set('file:///cache/line.png', new Uint8Array([1, 2]));
  disk.set('file:///cache/parts.png', new Uint8Array([3, 4]));
  const render = {
    width: 720,
    height: 1280,
    duration_ms: 4000,
    items: [],
    effect: { layers: [], zoom: [[0, 1]] as [number, number][], focus: { x: 0.2, y: 0.4 }, dim: [[0, 0]] as [number, number][] },
    sources: [
      { uri: 'file:///cache/me.mp4', kind: 'video' as const, durationMs: 4000 },
      { uri: 'file:///cache/line.png', kind: 'sheet' as const },
      { uri: 'file:///cache/parts.png', kind: 'sheet' as const },
    ],
  };
  const saved = await drafts.saveStoryDraft({ kind: 'video', caption: 'x', localMediaUri: 'file:///cache/me.mp4', render });
  // The phone empties its cache whenever it needs the room.
  for (const { uri } of render.sources) disk.delete(uri);
  drafts.resetStoryDrafts();
  await drafts.bootstrapStoryDrafts();
  expect(await drafts.postStoryDraft(saved!.id)).toBe('started');
  const job = queued[queued.length - 1] as unknown as { input: { render: typeof render }; onPublished: (shared: Promise<void>) => void };
  const { effect, sources } = job.input.render;
  expect(effect).toEqual(render.effect);
  expect(sources.map((s) => s.kind)).toEqual(['video', 'sheet', 'sheet']);
  expect(sources.slice(1).every((s) => s.uri.endsWith('.png'))).toBe(true);
  expect(sources.map((s) => [...disk.get(s.uri)!])).toEqual([[...PHOTO], [1, 2], [3, 4]]);
  job.onPublished(Promise.resolve());
  await tick();
  await tick();
});

test('the picture of its words for other apps is sealed too, and outlives the post here', async () => {
  disk.set('file:///cache/e.jpg', PHOTO);
  disk.set('file:///cache/words.png', new Uint8Array([7, 7, 7]));
  const saved = await drafts.saveStoryDraft({
    kind: 'image', caption: 'e', localMediaUri: 'file:///cache/e.jpg', shareOut: { apps: ['instagram'], overlayUri: 'file:///cache/words.png' },
  });
  const mine = () => [...disk.keys()].filter((u) => u.includes('/doc/story-drafts/') && u.includes(saved!.id));
  expect(mine()).toHaveLength(2);
  expect([...disk.get(saved!.input.shareOut!.overlayUri!)!]).not.toEqual([7, 7, 7]);
  drafts.resetStoryDrafts();
  await drafts.bootstrapStoryDrafts();

  const post = async () => {
    expect(await drafts.postStoryDraft(saved!.id)).toBe('started');
    const job = queued[queued.length - 1] as unknown as {
      input: { shareOut: { apps: string[]; overlayUri: string } };
      onPublished: (shared: Promise<void>) => void;
      onFailed: (id: string) => void;
    };
    expect(job.input.shareOut.apps).toEqual(['instagram']);
    expect([...disk.get(job.input.shareOut.overlayUri)!]).toEqual([7, 7, 7]);
    return job;
  };
  // It did not get here: nothing is left behind, and it can be posted again.
  const lost = await post();
  lost.onFailed('pending_e');
  expect(disk.has(lost.input.shareOut.overlayUri)).toBe(false);

  const job = await post();
  let sent = () => {};
  job.onPublished(new Promise<void>((r) => (sent = r)));
  await tick();
  await tick();
  // Posted here and the draft gone, but the other app still needs it.
  expect(mine()).toEqual([]);
  expect(disk.has(job.input.shareOut.overlayUri)).toBe(true);
  sent();
  await tick();
  expect(disk.has(job.input.shareOut.overlayUri)).toBe(false);
});

test('a write that fails on the move keeps the old list intact', async () => {
  const keep = await drafts.saveStoryDraft({ kind: 'text', caption: 'sobrevive' });
  failMove = true;
  const lost = await drafts.saveStoryDraft({ kind: 'text', caption: 'a meio' });
  failMove = false;
  expect(lost).toBeNull();
  expect([...disk.keys()].some((u) => u.endsWith('.tmp'))).toBe(false);
  drafts.resetStoryDrafts();
  await drafts.bootstrapStoryDrafts();
  const captions = drafts.getStoryDrafts().map((d) => d.input.caption);
  expect(captions).toContain('sobrevive');
  expect(captions).not.toContain('a meio');
  await drafts.discardStoryDraft(keep!.id);
});

test('the list is read from the temp file when the real one is gone', async () => {
  await drafts.saveStoryDraft({ kind: 'text', caption: 'no tmp' });
  const f = [...disk.keys()].find((u) => u.endsWith('/ana.sealed'))!;
  const bytes = disk.get(f)!;
  disk.delete(f);
  disk.set(f + '.tmp', bytes);
  drafts.resetStoryDrafts();
  await drafts.bootstrapStoryDrafts();
  expect(drafts.getStoryDrafts().length).toBeGreaterThan(0);
  disk.set(f, bytes);
  disk.delete(f + '.tmp');
  await drafts.discardStoryDraft(drafts.getStoryDrafts()[0].id);
});

test('discarding removes the draft and its media', async () => {
  disk.set('file:///cache/b.jpg', PHOTO);
  const saved = await drafts.saveStoryDraft({ kind: 'image', caption: 'x', localMediaUri: 'file:///cache/b.jpg' });
  const media = saved!.input.localMediaUri!;
  expect(disk.has(media)).toBe(true);
  await drafts.discardStoryDraft(saved!.id);
  expect(drafts.getStoryDrafts().some((d) => d.id === saved!.id)).toBe(false);
  expect(disk.has(media)).toBe(false);
});

test('another account never sees these drafts, and they come back for the first', async () => {
  await drafts.saveStoryDraft({ kind: 'text', caption: 'da ana' });
  const mine = drafts.getStoryDrafts().map((d) => d.id);
  expect(mine.length).toBeGreaterThan(0);

  currentUser = { id: 'rui' };
  drafts.resetStoryDrafts();
  await drafts.bootstrapStoryDrafts();
  expect(drafts.getStoryDrafts()).toEqual([]);
  await drafts.saveStoryDraft({ kind: 'text', caption: 'do rui' });
  expect(drafts.getStoryDrafts().map((d) => d.input.caption)).toEqual(['do rui']);

  currentUser = { id: 'ana' };
  drafts.resetStoryDrafts();
  await drafts.bootstrapStoryDrafts();
  expect(drafts.getStoryDrafts().map((d) => d.id)).toEqual(mine);
  expect(drafts.getStoryDrafts().some((d) => d.input.caption === 'do rui')).toBe(false);
});

test('a list sealed with another key reads as empty, not as an error', async () => {
  secrets.set('story.drafts.key.v1', Buffer.from(randomBytes(32)).toString('base64url'));
  const crypto = await import('@/data/story-drafts-crypto');
  crypto.resetDraftKeyCache();
  drafts.resetStoryDrafts();
  await drafts.bootstrapStoryDrafts();
  expect(drafts.getStoryDrafts()).toEqual([]);
});
