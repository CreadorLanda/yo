import { expect, test } from 'bun:test';

import { planSticker, planTray, readJPEGSize, rejectKey, rejectSummary, sniffImage } from '@/data/sticker-intake';

/** A minimal WebP (lossless VP8L) header of the given size. */
function webp(width: number, height: number, bytes = 40): Uint8Array {
  const b = new Uint8Array(Math.max(bytes, 30));
  b.set([0x52, 0x49, 0x46, 0x46], 0);
  b.set([0x57, 0x45, 0x42, 0x50], 8);
  b.set([0x56, 0x50, 0x38, 0x4c], 12);
  b[20] = 0x2f;
  const bits = (width - 1) | ((height - 1) << 14);
  b[21] = bits & 255;
  b[22] = (bits >> 8) & 255;
  b[23] = (bits >> 16) & 255;
  b[24] = (bits >>> 24) & 255;
  return b;
}

/** An animated WebP: VP8X with the animation flag. */
function animated(width: number, height: number, bytes = 60): Uint8Array {
  const b = new Uint8Array(Math.max(bytes, 30));
  b.set([0x52, 0x49, 0x46, 0x46], 0);
  b.set([0x57, 0x45, 0x42, 0x50], 8);
  b.set([0x56, 0x50, 0x38, 0x58], 12);
  b[20] = 0x02;
  const w = width - 1;
  const h = height - 1;
  b[24] = w & 255; b[25] = (w >> 8) & 255; b[26] = (w >> 16) & 255;
  b[27] = h & 255; b[28] = (h >> 8) & 255; b[29] = (h >> 16) & 255;
  return b;
}

function png(width: number, height: number): Uint8Array {
  const b = new Uint8Array(40);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const v = new DataView(b.buffer);
  v.setUint32(16, width);
  v.setUint32(20, height);
  return b;
}

function jpeg(width: number, height: number): Uint8Array {
  // SOI, an APP0 segment to skip, then SOF0.
  return Uint8Array.from([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x04, 0x4a, 0x46,
    0xff, 0xc0, 0x00, 0x0b, 0x08, height >> 8, height & 255, width >> 8, width & 255, 0x01, 0x01, 0x11, 0x00,
    0xff, 0xd9,
  ]);
}

test('a JPEG size is read past the segments before its frame header', () => {
  expect(readJPEGSize(jpeg(300, 200))).toEqual({ width: 300, height: 200 });
  expect(readJPEGSize(Uint8Array.from([1, 2, 3, 4, 5]))).toBeNull();
});

test('the format is told from the bytes, not the name', () => {
  expect(sniffImage(webp(512, 512))?.format).toBe('webp');
  expect(sniffImage(png(500, 500))).toMatchObject({ format: 'png', width: 500 });
  expect(sniffImage(jpeg(10, 20))).toMatchObject({ format: 'jpeg', height: 20 });
  expect(sniffImage(new Uint8Array(50))).toBeNull();
});

test('a 512 x 512 WebP within the limit is kept as it is', () => {
  expect(planSticker(webp(512, 512)).action).toBe('keep');
});

test('other sizes are fitted, never refused: 500, 512 x 300, 1024', () => {
  for (const [w, h] of [[500, 500], [512, 300], [1024, 1024], [64, 64]]) {
    expect(planSticker(webp(w, h)).action).toBe('fit');
  }
});

test('a PNG or JPEG is converted even at 512 x 512, and a heavy WebP is re-encoded', () => {
  expect(planSticker(png(512, 512)).action).toBe('fit');
  expect(planSticker(jpeg(512, 512)).action).toBe('fit');
  expect(planSticker(webp(512, 512, 150 * 1024)).action).toBe('fit');
});

test('an animation is kept only when it is already right; otherwise the reason is plain', () => {
  expect(planSticker(animated(512, 512)).action).toBe('keep');
  expect(planSticker(animated(300, 300))).toEqual({ action: 'reject', reason: 'animated_size' });
  expect(planSticker(animated(512, 512, 600 * 1024))).toEqual({ action: 'reject', reason: 'too_large' });
});

test('garbage and absurdly large pictures are refused with a reason', () => {
  expect(planSticker(new Uint8Array(100))).toEqual({ action: 'reject', reason: 'unreadable' });
  expect(planSticker(png(10000, 10000))).toEqual({ action: 'reject', reason: 'too_many_pixels' });
});

test('an icon is kept at 96 x 96, fitted otherwise, and made when missing or unusable', () => {
  expect(planTray(webp(96, 96))?.action).toBe('keep');
  expect(planTray(webp(128, 128))?.action).toBe('fit');
  expect(planTray(png(96, 96))?.action).toBe('keep');
  expect(planTray(undefined)).toBeNull();
  expect(planTray(new Uint8Array(100))).toBeNull();
});

test('rejections are summarised by reason, with a plain-words key each', () => {
  const s = rejectSummary([{ rejected: 'animated_size' }, { rejected: 'unreadable' }, { rejected: 'animated_size' }, {}]);
  expect(s[0]).toEqual({ reason: 'animated_size', count: 2 });
  expect(s.find((x) => x.reason === 'unreadable')?.count).toBe(2);
  expect(rejectKey('animated_size')).toBe('stickers.reject_animated_size');
  expect(rejectKey('whatever')).toBe('stickers.reject_unreadable');
});

import { previewFromBundleBytes } from '@/data/sticker-bundle';
import { zipSync } from 'fflate';

test('a bundle with odd sizes and no icon keeps every still picture for fitting, in its listed order', () => {
  const zip = zipSync({
    'pack.json': new TextEncoder().encode(JSON.stringify({ name: 'Mix', stickers: [{ image_file: 'b.webp' }, { image_file: 'a.png' }] })),
    'a.png': png(500, 500),
    'b.webp': webp(512, 300),
    'c.webp': webp(512, 512),
    'd.webp': animated(300, 300),
    'junk.webp': new Uint8Array(100),
    '__MACOSX/._c.webp': webp(512, 512),
  });
  const p = previewFromBundleBytes(zip, 'mix.wastickers');
  expect(p.stickers.map((s) => s.name)).toEqual(['c.webp']);
  expect(p.toFit?.map((s) => s.name).sort()).toEqual(['a.png', 'b.webp']);
  expect(p.rejected.map((r) => r.rejected).sort()).toEqual(['animated_size', 'unreadable']);
  expect(p.tray).toBeUndefined();
  // ranks follow the metadata order: b before a, both before the unlisted c
  const rank = (n: string) => p.toFit!.find((s) => s.name === n)!.rank!;
  expect(rank('b.webp')).toBeLessThan(rank('a.png'));
});

test('a declared icon of the wrong size is kept to be fitted, not dropped', () => {
  const zip = zipSync({
    'pack.json': new TextEncoder().encode(JSON.stringify({ name: 'T', tray_image_file: 'tray.png', stickers: [] })),
    'tray.png': png(128, 128),
    's.webp': webp(512, 512),
  });
  const p = previewFromBundleBytes(zip, 't.zip');
  expect(p.trayRaw?.name).toBe('tray.png');
  expect(p.stickers.length).toBe(1);
});
