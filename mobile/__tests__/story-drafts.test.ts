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

const queued: { input: { localMediaUri?: string | null }; onPublished?: () => void }[] = [];
const storyStoreMock = {
  queueStoryPublish: (input: { localMediaUri?: string | null }, opts?: { onPublished?: () => void }) => {
    queued.push({ input, onPublished: opts?.onPublished });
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
  expect(await drafts.postStoryDraft(d.id)).toBe(true);
  expect(queued).toHaveLength(1);
  // Handed to the publisher with a readable file, still saved.
  expect([...disk.get(queued[0].input.localMediaUri!)!]).toEqual([...PHOTO]);
  await tick();
  expect(drafts.getStoryDrafts()).toHaveLength(1);

  // Server confirmed: now it goes, media included.
  queued[0].onPublished!();
  await tick();
  await tick();
  expect(drafts.getStoryDrafts()).toHaveLength(0);
  expect([...disk.keys()].filter((u) => u.includes('/doc/story-drafts/') && !u.endsWith('ana.sealed'))).toEqual([]);
});

test('a failed post (hook never called) leaves the draft saved', async () => {
  const saved = await drafts.saveStoryDraft({ kind: 'text', caption: 'ficou' });
  await drafts.postStoryDraft(saved!.id);
  await tick();
  expect(drafts.getStoryDrafts().map((d) => d.id)).toContain(saved!.id);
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
