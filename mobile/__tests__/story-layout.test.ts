import { describe, expect, test } from 'bun:test';

import {
  buildRender,
  cellCrop,
  clipToCanvas,
  coverScale,
  fillSpot,
  fitSpot,
  gridCells,
  isPlain,
  layoutDurationMs,
  losesTooMuch,
  relayout,
  resolveLayout,
  scatter,
  settleSpot,
  singleLayout,
  storyCanvas,
  templatesFor,
  withBackdrop,
  type LayoutItem,
} from '@/data/story-layout';

const canvas = { width: 1080, height: 2340 };
const item = (key: string, width: number, height: number, more: Partial<LayoutItem> = {}): LayoutItem => ({
  key,
  uri: `file:///${key}`,
  kind: 'image',
  width,
  height,
  ...more,
});
const many = (n: number) => Array.from({ length: n }, (_, i) => item(`p${i}`, 1200, 1600));

describe('one item', () => {
  test('a wide video keeps its whole picture, a tall one fills the screen', () => {
    expect(losesTooMuch({ width: 1920, height: 1080 }, canvas)).toBe(true);
    expect(losesTooMuch({ width: 1000, height: 1000 }, canvas)).toBe(true);
    expect(losesTooMuch({ width: 1080, height: 1920 }, canvas)).toBe(false);
  });

  test('filling the screen is published as it is; shrunk or moved is not', () => {
    const it = item('a', 1080, 1920);
    const full = singleLayout(it, canvas, false);
    expect(isPlain(full, [it], canvas)).toBe(true);
    expect(isPlain(singleLayout(it, canvas, true), [it], canvas)).toBe(false);
    const moved = { ...full, spots: { a: { ...full.spots.a, x: 0.6 } } };
    expect(isPlain(moved, [it], canvas)).toBe(false);
  });

  test('whole, it touches both sides and keeps its shape', () => {
    const it = item('a', 1920, 1080);
    const [p] = resolveLayout(singleLayout(it, canvas, true), [it], canvas);
    expect(p.w).toBeCloseTo(1080);
    expect(p.h).toBeCloseTo(607.5);
    expect([p.cx, p.cy, p.radius]).toEqual([540, 1170, 0]);
  });

  test('whole always looks different from filling the screen, also for a photo of its very shape', () => {
    for (const it of [item('shot', 1080, 2340), item('near', 1080, 2200), item('wide', 1920, 1080)]) {
      const layout = singleLayout(it, canvas, true);
      expect(isPlain(layout, [it], canvas)).toBe(false);
      const [p] = resolveLayout(layout, [it], canvas);
      expect(p.w < canvas.width - 40 || p.h < canvas.height - 40).toBe(true);
      // Kept when a finger lets go of it, not pulled back to the edges.
      expect(settleSpot(layout.spots[it.key], it, canvas, 1)).toEqual(fitSpot(it, canvas));
    }
  });

  test('a background picked behind a photo that hides it brings the photo in', () => {
    const it = item('a', 1080, 2340);
    const full = singleLayout(it, canvas, false);
    const pink = withBackdrop(full, [it], canvas, '#FF6FB5');
    expect(pink.backdrop).toBe('#FF6FB5');
    expect(isPlain(pink, [it], canvas)).toBe(false);
    // Already in view: only the colour changes.
    expect(withBackdrop(pink, [it], canvas, 'blur').spots).toEqual(pink.spots);
    const two = many(2);
    const grid = relayout(full, 1, two, canvas);
    expect(withBackdrop(grid, two, canvas, '#000000')).toEqual({ ...grid, backdrop: '#000000' });
  });

  test('a pinch that ends near full or whole lands exactly there', () => {
    const it = item('a', 1080, 1920);
    const cover = coverScale(it, canvas);
    expect(settleSpot({ x: 0.52, y: 0.5, scale: cover * 1.04, rotation: 2 }, it, canvas, 1)).toEqual({
      x: 0.5,
      y: 0.5,
      scale: cover,
      rotation: 0,
    });
    expect(settleSpot({ x: 0.5, y: 0.5, scale: 0.97, rotation: 0 }, it, canvas, 1).scale).toBe(1);
    expect(settleSpot({ x: 0.5, y: 0.5, scale: 0.6, rotation: 30 }, it, canvas, 1)).toMatchObject({ scale: 0.6, rotation: 30 });
  });
});

describe('several', () => {
  test('every template holds each item once, inside the canvas, without overlap', () => {
    for (let n = 2; n <= 6; n++) {
      for (const id of templatesFor(n)) {
        if (id === 'free') continue;
        const cells = gridCells(id, canvas);
        expect(cells).toHaveLength(n);
        for (const [i, a] of cells.entries()) {
          expect(a.x).toBeGreaterThanOrEqual(0);
          expect(a.y).toBeGreaterThanOrEqual(0);
          expect(a.x + a.w).toBeLessThanOrEqual(canvas.width + 0.01);
          expect(a.y + a.h).toBeLessThanOrEqual(canvas.height + 0.01);
          for (const b of cells.slice(i + 1)) {
            const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
            expect(apart).toBe(true);
          }
        }
        if (id.startsWith('s:')) expect(cells.every((c) => Math.abs(c.w - c.h) < 0.01)).toBe(true);
      }
    }
  });

  test('a cell never shows past the edge of its photo', () => {
    const c = cellCrop({ width: 1600, height: 900 }, { w: 500, h: 500 }, { zoom: 2, x: 0, y: 1 });
    expect(c.x).toBe(0);
    expect(c.y + c.h).toBeCloseTo(1);
    // The same shape as the cell, so nothing is stretched.
    expect((c.w * 1600) / (c.h * 900)).toBeCloseTo(1);
  });

  test('scattered ones stay on the canvas and in the order they were touched', () => {
    for (let n = 2; n <= 6; n++) {
      const items = many(n);
      const order = [...items.map((it) => it.key)].reverse();
      const placed = resolveLayout({ template: 'free', backdrop: 'blur', spots: scatter(items), crops: {}, order }, items, canvas);
      expect(placed.map((p) => p.key)).toEqual(order);
      for (const p of placed) {
        expect(p.cx > 0 && p.cx < canvas.width && p.cy > 0 && p.cy < canvas.height).toBe(true);
      }
    }
  });

  test('adding and removing keeps the kind of layout, and what was already placed', () => {
    const three = many(3);
    const one = singleLayout(three[0], canvas, true);
    const grid = relayout(one, 1, three.slice(0, 2), canvas);
    expect(grid.template).toBe('g:1-1');
    expect(relayout(grid, 2, three, canvas).template).toStartWith('g:');
    const loose = { ...grid, template: 'free', spots: { ...grid.spots, p0: { x: 0.2, y: 0.2, scale: 2, rotation: 9 } } };
    const grown = relayout(loose, 2, three, canvas);
    expect(grown.spots.p0).toEqual({ x: 0.2, y: 0.2, scale: 2, rotation: 9 });
    expect(grown.order).toEqual(['p0', 'p1', 'p2']);
    const back = relayout(grown, 3, [three[1]], canvas);
    expect(back).toMatchObject({ template: 'free', order: ['p1'] });
  });
});

test('what falls outside the canvas is not sent', () => {
  const p = clipToCanvas(
    { key: 'a', cx: 540, cy: 1170, w: 2160, h: 2340, rotation: 0, radius: 0, crop: { x: 0, y: 0, w: 1, h: 1 } },
    canvas,
  );
  expect(p).toMatchObject({ cx: 540, cy: 1170, w: 1080, h: 2340 });
  expect(p.crop.x).toBeCloseTo(0.25);
  expect(p.crop.w).toBeCloseTo(0.5);
});

test('a story of several files lasts as long as its longest clip, up to a minute', () => {
  const clips = [item('a', 1, 1, { kind: 'video', durationMs: 8000 }), item('b', 1, 1, { kind: 'video', durationMs: 90_000 })];
  expect(layoutDurationMs(clips)).toBe(60_000);
  expect(layoutDurationMs([clips[1]])).toBe(90_000);
  expect(layoutDurationMs(many(2))).toBe(0);
});

test('the canvas has the shape of the screen, in even pixels', () => {
  expect(storyCanvas({ width: 393, height: 852 }, 720)).toEqual({ width: 720, height: 1560 });
  expect(storyCanvas({ width: 800, height: 1000 }, 720).height).toBe(1280);
});

describe('what the server is asked for', () => {
  const wide = item('v', 1920, 1080, { kind: 'video', durationMs: 8000 });
  const out = { width: 720, height: 1560 };

  test('a shrunk video over its own blur, with its sound', () => {
    const r = buildRender(singleLayout(wide, out, true), [wide], out, false);
    expect(r).toMatchObject({ width: 720, height: 1560, duration_ms: 8000, blur: 0, audio: 0 });
    expect(r.color).toBeUndefined();
    expect(r.items).toEqual([{ cx: 360, cy: 780, w: 720, h: 405, rotation: 0, radius: 0, crop: { x: 0, y: 0, w: 1, h: 1 } }]);
    expect(r.sources).toEqual([{ uri: 'file:///v', kind: 'video', durationMs: 8000 }]);
  });

  test('silent under a song, and a colour instead of the blur', () => {
    const r = buildRender({ ...singleLayout(wide, out, true), backdrop: '#4F46E5' }, [wide], out, true);
    expect(r.audio).toBeUndefined();
    expect(r.blur).toBeUndefined();
    expect(r.color).toBe('#4F46E5');
  });

  test('files follow the order they are drawn in, and the blur and the sound follow their file', () => {
    const items = [item('a', 1200, 1600), wide];
    const r = buildRender({ template: 'free', backdrop: 'blur', spots: scatter(items), crops: {}, order: ['v', 'a'] }, items, out, false);
    expect(r.sources.map((s) => s.uri)).toEqual(['file:///v', 'file:///a']);
    expect([r.blur, r.audio]).toEqual([1, 0]);
  });

  test('a video enlarged past the screen is cut to it', () => {
    const spot = { ...fillSpot(wide, out), x: 0.4 };
    const [p] = buildRender({ ...singleLayout(wide, out, true), spots: { v: spot } }, [wide], out, false).items;
    expect(p.w).toBeLessThanOrEqual(720);
    expect(p.h).toBeCloseTo(1560);
    expect(p.crop.x + p.crop.w).toBeLessThanOrEqual(1);
  });
});
