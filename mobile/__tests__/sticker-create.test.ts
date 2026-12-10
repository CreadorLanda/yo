import { beforeEach, expect, test } from 'bun:test';

import { createSticker, type StickerCreateSteps } from '@/data/sticker-create';

const calls: string[] = [];
let failAt: 'prepare' | 'upload' | 'save' | null = null;

let retryable = true;

const steps: StickerCreateSteps = {
  prepare: async (uri, size) => {
    calls.push(`prepare ${uri} ${size ? `${size.width}x${size.height}` : '-'}`);
    if (failAt === 'prepare') throw new Error('unreadable');
    return { uri: 'file:///tmp/s.webp', mime: 'image/webp' };
  },
  upload: async (f) => {
    calls.push(`upload ${f.uri} ${f.mimeType} ${/^sticker-\d+\.webp$/.test(f.name)}`);
    if (failAt === 'upload') throw new Error('network');
    return { id: 'media-1' };
  },
  save: async (id) => {
    calls.push(`save ${id}`);
    if (failAt === 'save') throw new Error('500');
  },
  refresh: async () => {
    calls.push('refresh');
  },
  queue: async (p) => {
    calls.push(`queue ${p.uri}`);
  },
  retryable: () => retryable,
};

beforeEach(() => {
  calls.length = 0;
  failAt = null;
  retryable = true;
});

test('one picture becomes one saved sticker: prepare, upload, save, refresh (#275)', async () => {
  const result = await createSticker(steps, 'file:///photo.jpg', { width: 4000, height: 3000 });
  expect(result).toBe('saved');
  expect(calls).toEqual([
    'prepare file:///photo.jpg 4000x3000',
    'upload file:///tmp/s.webp image/webp true',
    'save media-1',
    'refresh',
  ]);
});

test('the picture size is optional', async () => {
  await createSticker(steps, 'file:///photo.jpg');
  expect(calls[0]).toBe('prepare file:///photo.jpg -');
});

test('a picture that cannot be prepared uploads nothing', async () => {
  failAt = 'prepare';
  await expect(createSticker(steps, 'file:///bad.jpg')).rejects.toThrow('unreadable');
  expect(calls.some((c) => c.startsWith('upload'))).toBe(false);
});

test('offline: the finished sticker is kept for later instead of lost (#276)', async () => {
  failAt = 'upload';
  const result = await createSticker(steps, 'file:///a.jpg');
  expect(result).toBe('queued');
  expect(calls).toContain('queue file:///tmp/s.webp');
  expect(calls.some((c) => c.startsWith('save'))).toBe(false);
  expect(calls).not.toContain('refresh');
});

test('a save that failed after the upload is kept too', async () => {
  failAt = 'save';
  expect(await createSticker(steps, 'file:///a.jpg')).toBe('queued');
  expect(calls).toContain('queue file:///tmp/s.webp');
});

test('a refusal for good is thrown, not hidden in the queue', async () => {
  retryable = false;
  failAt = 'upload';
  await expect(createSticker(steps, 'file:///a.jpg')).rejects.toThrow('network');
  expect(calls.some((c) => c.startsWith('queue'))).toBe(false);
});

test('the edit reaches the preparation', async () => {
  let seen: unknown;
  await createSticker({ ...steps, prepare: async (_u, _s, e) => ((seen = e), { uri: 'file:///x', mime: 'image/webp' }) }, 'file:///a.jpg', undefined, { rotation: 90 });
  expect(seen).toEqual({ rotation: 90 });
});
