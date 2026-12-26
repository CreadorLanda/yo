import { describe, expect, mock, test } from 'bun:test';

import type { Wear } from '@/data/lens/look';

/** What was asked of the drawing: which files, and what each of them wears. */
const opened: string[] = [];
const drawn: { uri: string; wears?: string }[] = [];
const paint = () => ({ setAntiAlias() {}, setImageFilter() {} });
const canvas = {
  drawColor() {},
  save() {},
  restore() {},
  translate() {},
  rotate() {},
  clipRRect() {},
  drawImageRectCubic(image: { uri: string }) {
    const [uri, wears] = image.uri.split('#');
    drawn.push(wears ? { uri, wears } : { uri });
  },
};
mock.module('@shopify/react-native-skia', () => ({
  ClipOp: { Intersect: 1 },
  ImageFormat: { JPEG: 3 },
  TileMode: { Clamp: 0 },
  Skia: {
    Surface: {
      MakeOffscreen: () => ({
        getCanvas: () => canvas,
        makeImageSnapshot: () => ({ encodeToBytes: () => new Uint8Array(1), dispose() {} }),
        dispose() {},
      }),
    },
    Data: { fromURI: async (uri: string) => uri },
    Image: {
      MakeImageFromEncoded: (uri: string) => {
        opened.push(uri);
        return uri.endsWith('.mp4') ? null : { uri, width: () => 100, height: () => 200, dispose() {} };
      },
    },
    Paint: paint,
    Color: (c: string) => c,
    ImageFilter: { MakeBlur: () => ({}) },
    XYWHRect: () => ({}),
    RRectXY: () => ({}),
  },
}));
mock.module('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: class {
    uri = 'file:///cache/layout.jpg';
    create() {}
    write() {}
  },
}));
mock.module('@/data/lens/bake', () => ({ bakeWear: async (uri: string, wear: { id: string }) => ({ uri: `${uri}#${wear.id}` }) }));
mock.module('@/data/photo-file', () => ({ asJpeg: async (uri: string) => ({ uri, width: 100, height: 200 }) }));

const { bakeLayout } = await import('@/data/bake-layout');
const { singleLayout, relayout } = await import('@/data/story-layout');

describe('a layout drawn as one picture', () => {
  const size = { width: 540, height: 1170 };
  const photo = { key: 'p', uri: 'file:///p.jpg', kind: 'image' as const, width: 900, height: 1600 };
  const clip = { key: 'v', uri: 'file:///v.mp4', kind: 'video' as const, width: 900, height: 1600, still: 'file:///v-still.jpg' };

  const mono = { id: 'mono' } as unknown as Wear;

  test('a video is drawn from its frame, as bare as the video on a phone that puts no filter on one', async () => {
    opened.length = drawn.length = 0;
    const items = [clip, photo];
    const layout = relayout(singleLayout(clip, size, false), 1, items, size);
    await bakeLayout({ layout, items, tiny: 'file:///tiny.jpg', wear: mono }, size);
    expect(opened).toEqual(['file:///tiny.jpg', 'file:///v-still.jpg', 'file:///p.jpg#mono']);
    expect(drawn).toEqual([{ uri: 'file:///tiny.jpg' }, { uri: 'file:///v-still.jpg' }, { uri: 'file:///p.jpg', wears: 'mono' }]);
  });

  test('and in its filter where the video has it too', async () => {
    drawn.length = 0;
    const items = [clip, photo];
    await bakeLayout({ layout: relayout(singleLayout(clip, size, false), 1, items, size), items, tiny: 'file:///tiny.jpg', wear: mono, videoWear: mono }, size);
    expect(drawn.map((d) => d.wears)).toEqual(['mono', 'mono', 'mono']);
  });

  test('photos keep their filter, and so does what is blurred behind them', async () => {
    drawn.length = 0;
    const other = { ...photo, key: 'q', uri: 'file:///q.jpg' };
    const items = [photo, other];
    await bakeLayout({ layout: relayout(singleLayout(photo, size, false), 1, items, size), items, tiny: 'file:///tiny.jpg', wear: mono }, size);
    expect(drawn.map((d) => d.wears)).toEqual(['mono', 'mono', 'mono']);
  });
});
