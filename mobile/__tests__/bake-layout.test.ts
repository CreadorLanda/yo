import { describe, expect, mock, test } from 'bun:test';

/** What was asked of the drawing: which files, and which of them were tinted. */
const opened: string[] = [];
const drawn: { uri: string; tinted: boolean }[] = [];
const paint = () => ({
  tinted: false,
  setAntiAlias() {},
  setColorFilter() {
    this.tinted = true;
  },
  setImageFilter(f: { colours: unknown }) {
    this.tinted = !!f.colours;
  },
});
const canvas = {
  drawColor() {},
  save() {},
  restore() {},
  translate() {},
  rotate() {},
  clipRRect() {},
  drawImageRectCubic(image: { uri: string }, ...rest: unknown[]) {
    drawn.push({ uri: image.uri, tinted: (rest[rest.length - 1] as { tinted: boolean }).tinted });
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
    ColorFilter: { MakeMatrix: (m: unknown) => m },
    ImageFilter: { MakeColorFilter: (c: unknown) => c, MakeBlur: (_x: number, _y: number, _m: number, colours: unknown) => ({ colours }) },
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
mock.module('@/data/photo-file', () => ({ asJpeg: async (uri: string) => ({ uri, width: 100, height: 200 }) }));

const { bakeLayout } = await import('@/data/bake-layout');
const { singleLayout, relayout } = await import('@/data/story-layout');

describe('a layout drawn as one picture', () => {
  const size = { width: 540, height: 1170 };
  const photo = { key: 'p', uri: 'file:///p.jpg', kind: 'image' as const, width: 900, height: 1600 };
  const clip = { key: 'v', uri: 'file:///v.mp4', kind: 'video' as const, width: 900, height: 1600, still: 'file:///v-still.jpg' };

  test('a video is drawn from its frame, untinted like the video itself', async () => {
    opened.length = drawn.length = 0;
    const items = [clip, photo];
    const layout = relayout(singleLayout(clip, size, false), 1, items, size);
    await bakeLayout({ layout, items, tiny: 'file:///tiny.jpg', filter: 'mono' }, size);
    expect(opened).toEqual(['file:///tiny.jpg', 'file:///v-still.jpg', 'file:///p.jpg']);
    expect(drawn).toEqual([
      { uri: 'file:///tiny.jpg', tinted: false },
      { uri: 'file:///v-still.jpg', tinted: false },
      { uri: 'file:///p.jpg', tinted: true },
    ]);
  });

  test('photos keep their filter, and so does what is blurred behind them', async () => {
    drawn.length = 0;
    const other = { ...photo, key: 'q', uri: 'file:///q.jpg' };
    const items = [photo, other];
    await bakeLayout(
      { layout: relayout(singleLayout(photo, size, false), 1, items, size), items, tiny: 'file:///tiny.jpg', filter: 'mono' },
      size,
    );
    expect(drawn.map((d) => d.tinted)).toEqual([true, true, true]);
  });
});
