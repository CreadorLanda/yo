import { beforeEach, expect, test } from 'bun:test';

import { createSticker, type StickerCreateSteps } from '@/data/sticker-create';

const calls: string[] = [];
let failAt: 'prepare' | 'upload' | 'save' | null = null;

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
};

beforeEach(() => {
  calls.length = 0;
  failAt = null;
});

test('one picture becomes one saved sticker: prepare, upload, save, refresh (#275)', async () => {
  await createSticker(steps, 'file:///photo.jpg', { width: 4000, height: 3000 });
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

test('a failed upload saves nothing, and a failed save refreshes nothing', async () => {
  failAt = 'upload';
  await expect(createSticker(steps, 'file:///a.jpg')).rejects.toThrow('network');
  expect(calls.some((c) => c.startsWith('save'))).toBe(false);

  calls.length = 0;
  failAt = 'save';
  await expect(createSticker(steps, 'file:///a.jpg')).rejects.toThrow('500');
  expect(calls).not.toContain('refresh');
});
