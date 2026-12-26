/**
 * How the photos and videos of a story sit on it: one shrunk over a blurred
 * background, several in a grid, or several scattered.
 *
 * Pure numbers, no drawing. The editor's screen, the photo written on the
 * phone (`bake-layout`) and the video put together by the server all take
 * their places from `resolveLayout`, so what is on screen is what comes out.
 */

import type { ComposeEffect, ComposeRequest } from '@/data/api/compose';
import type { Wear } from '@/data/lens/look';

export type Size = { width: number; height: number };

export type LayoutItem = {
  key: string;
  uri: string;
  kind: 'image' | 'video';
  /** As seen, after any rotation the file asks for. */
  width: number;
  height: number;
  durationMs?: number;
  /** A frame of a video, for where only a picture can be drawn. */
  still?: string;
};

/** Where a loose item is: its middle as a fraction of the canvas, 1 = the size it first fits at. */
export type Spot = { x: number; y: number; scale: number; rotation: number };
/** What a grid cell shows of its item: how much closer, and the middle of the shown part. */
export type CellCrop = { zoom: number; x: number; y: number };
/** `blur` is the first item, blurred; anything else is a colour. */
export type Backdrop = string;

export type StoryLayout = {
  /** `free`, or one of the ids `templatesFor` gives. */
  template: string;
  backdrop: Backdrop;
  spots: Record<string, Spot>;
  crops: Record<string, CellCrop>;
  /** Keys from back to front. */
  order: string[];
};

/** One item in its place, in canvas pixels. `crop` is the part shown, as fractions of the file. */
export type Placed = {
  key: string;
  cx: number;
  cy: number;
  w: number;
  h: number;
  /** Degrees, clockwise. */
  rotation: number;
  radius: number;
  crop: { x: number; y: number; w: number; h: number };
};

export const MAX_LAYOUT_ITEMS = 6;
/** Each one is a decoder running on the phone while the story is being made. */
export const MAX_LAYOUT_VIDEOS = 3;
/** The longest story put together from several files. */
export const MAX_COLLAGE_MS = 60_000;
export const BACKDROP_COLORS = ['#000000', '#FFFFFF', '#4F46E5', '#FF6FB5', '#F59E0B', '#10B981'] as const;

/** The blurred background, the same in the editor, the photo and the video: softness as a share of the width, and how much darker. */
export const BACKDROP_BLUR = 0.06;
export const BACKDROP_SHADE = 0.18;

export const MIN_SPOT_SCALE = 0.25;
export const MAX_CELL_ZOOM = 4;

/** Loose items among others start at half the size they would have alone. */
const SCATTER_BASE = 0.5;
const GAP = 0.02;
const RADIUS = 0.035;
/** Cropping away more than this is what people call "too expanded". */
const LEAST_SHOWN = 0.8;
/** Whole, but the shape of the screen: made this much smaller, or nothing would be seen to happen. */
const SHRUNK = 0.84;
const NEARLY_COVERS = 1.1;

const GRIDS: Record<number, number[][]> = {
  2: [[1, 1], [2]],
  3: [[1, 2], [2, 1], [1, 1, 1]],
  4: [[2, 2], [1, 3], [1, 2, 1]],
  5: [[2, 3], [2, 1, 2], [1, 2, 2]],
  6: [[2, 2, 2], [3, 3], [1, 2, 3]],
};
const SQUARES: Record<number, number[]> = { 2: [1, 1], 3: [1, 2], 4: [2, 2], 5: [2, 1, 2], 6: [2, 2, 2] };
const SCATTER: Record<number, [x: number, y: number, scale: number, rotation: number][]> = {
  2: [[0.38, 0.33, 1.3, -6], [0.62, 0.64, 1.3, 5]],
  3: [[0.34, 0.27, 1.1, -7], [0.67, 0.48, 1.1, 6], [0.36, 0.71, 1.1, -4]],
  4: [[0.31, 0.28, 1, -6], [0.69, 0.34, 1, 5], [0.32, 0.65, 1, 4], [0.69, 0.71, 1, -6]],
  5: [[0.3, 0.23, 0.9, -6], [0.7, 0.28, 0.9, 5], [0.5, 0.5, 0.9, -3], [0.3, 0.73, 0.9, 5], [0.7, 0.77, 0.9, -5]],
  6: [[0.3, 0.2, 0.85, -6], [0.7, 0.24, 0.85, 5], [0.32, 0.5, 0.85, 4], [0.7, 0.52, 0.85, -5], [0.3, 0.78, 0.85, -4], [0.7, 0.8, 0.85, 6]],
};

function clamp(n: number, min: number, max: number): number {
  'worklet';
  return Math.min(max, Math.max(min, n));
}
const even = (n: number) => 2 * Math.round(n / 2);

const canvasRatio = (screen: Size) =>
  screen.width > 0 ? clamp(screen.height / screen.width, 16 / 9, 22 / 9) : 16 / 9;

/** The canvas of a story made on a screen of this shape, `width` pixels wide. */
export function storyCanvas(screen: Size, width: number): Size {
  return { width: even(width), height: even(width * canvasRatio(screen)) };
}

/** The same canvas as the editor shows it, covering the screen exactly. */
export function screenCanvas(screen: Size): Size {
  return { width: screen.width, height: screen.width * canvasRatio(screen) };
}

/** The largest box of the item's shape inside the canvas. */
export function containBox(item: Size, canvas: Size): Size {
  const k = Math.min(canvas.width / item.width, canvas.height / item.height);
  return { width: item.width * k, height: item.height * k };
}

/** The scale at which an item alone covers the whole canvas. */
export function coverScale(item: Size, canvas: Size): number {
  const box = containBox(item, canvas);
  return Math.max(canvas.width / box.width, canvas.height / box.height);
}

/** How far a loose item can be enlarged: past the whole screen, but not to where drawing it costs too much. */
export function maxScale(item: Size, canvas: Size, count: number): number {
  const box = looseBox(item, canvas, count);
  const cover = coverScale(item, canvas) * (count > 1 ? 1 / SCATTER_BASE : 1);
  const heavy = Math.sqrt((11 * canvas.width * canvas.height) / (box.width * box.height));
  return Math.max(cover, Math.min(Math.max(3, cover * 1.2), heavy));
}

/** The box of a loose item at scale 1. */
export function looseBox(item: Size, canvas: Size, count: number): Size {
  const box = containBox(item, canvas);
  const k = count > 1 ? SCATTER_BASE : 1;
  return { width: box.width * k, height: box.height * k };
}

/** Rounded once it is loose; an item that reaches the edges keeps square corners. */
export function looseRadius(count: number, scale: number, rotation: number, canvas: Size): number {
  'worklet';
  return count > 1 || scale < 0.98 || rotation !== 0 ? RADIUS * canvas.width : 0;
}

export function templatesFor(count: number): string[] {
  if (count < 2) return [];
  const n = Math.min(count, MAX_LAYOUT_ITEMS);
  return [...GRIDS[n].map((rows) => `g:${rows.join('-')}`), `s:${SQUARES[n].join('-')}`, 'free'];
}

/** The cells of a grid template, left to right and top to bottom. */
export function gridCells(template: string, canvas: Size): { x: number; y: number; w: number; h: number }[] {
  const rows = template.slice(2).split('-').map(Number);
  const gap = GAP * canvas.width;
  if (template.startsWith('s:')) {
    const cols = Math.max(...rows);
    const side = Math.min(
      (canvas.width - gap * (cols + 1)) / cols,
      (canvas.height * 0.82 - gap * (rows.length - 1)) / rows.length,
    );
    const top = (canvas.height - side * rows.length - gap * (rows.length - 1)) / 2;
    return rows.flatMap((n, r) => {
      const left = (canvas.width - side * n - gap * (n - 1)) / 2;
      return Array.from({ length: n }, (_, c) => ({
        x: left + c * (side + gap),
        y: top + r * (side + gap),
        w: side,
        h: side,
      }));
    });
  }
  const h = (canvas.height - gap * (rows.length + 1)) / rows.length;
  return rows.flatMap((n, r) => {
    const w = (canvas.width - gap * (n + 1)) / n;
    return Array.from({ length: n }, (_, c) => ({ x: gap + c * (w + gap), y: gap + r * (h + gap), w, h }));
  });
}

/** The part of an item a cell shows, kept inside the item. */
export function cellCrop(item: Size, cell: { w: number; h: number }, at?: CellCrop): Placed['crop'] {
  'worklet';
  const zoom = clamp(at?.zoom ?? 1, 1, MAX_CELL_ZOOM);
  const ratio = cell.w / cell.h / (item.width / item.height);
  const w = Math.min(1, ratio) / zoom;
  const h = Math.min(1, 1 / ratio) / zoom;
  return {
    x: clamp((at?.x ?? 0.5) - w / 2, 0, 1 - w),
    y: clamp((at?.y ?? 0.5) - h / 2, 0, 1 - h),
    w,
    h,
  };
}

const CENTRE: Spot = { x: 0.5, y: 0.5, scale: 1, rotation: 0 };

/** The whole item with some of the background around it, whatever its shape. */
export const fitSpot = (item: Size, canvas: Size): Spot => ({
  ...CENTRE,
  scale: coverScale(item, canvas) < NEARLY_COVERS ? SHRUNK : 1,
});
export const fillSpot = (item: Size, canvas: Size): Spot => ({ ...CENTRE, scale: coverScale(item, canvas) });

/** Whether covering the screen with it would cut too much away. */
export function losesTooMuch(item: Size, canvas: Size): boolean {
  return 1 / coverScale(item, canvas) < LEAST_SHOWN;
}

/** The layout of one item, whole over its own blur or filling the screen. */
export function singleLayout(item: LayoutItem, canvas: Size, fit: boolean): StoryLayout {
  return {
    template: 'free',
    backdrop: 'blur',
    spots: { [item.key]: fit ? fitSpot(item, canvas) : fillSpot(item, canvas) },
    crops: {},
    order: [item.key],
  };
}

function scatterSpot(index: number, count: number): Spot {
  const [x, y, scale, rotation] = SCATTER[clamp(count, 2, MAX_LAYOUT_ITEMS)][index];
  return { x, y, scale, rotation };
}

export function scatter(items: readonly LayoutItem[]): Record<string, Spot> {
  return Object.fromEntries(items.map((it, i) => [it.key, scatterSpot(i, items.length)]));
}

/** After items were added or taken away: the nearest layout to the one there was. */
export function relayout(prev: StoryLayout, before: number, items: readonly LayoutItem[], canvas: Size): StoryLayout {
  const kept = new Set(items.map((it) => it.key));
  const order = [
    ...prev.order.filter((k) => kept.has(k)),
    ...items.filter((it) => !prev.order.includes(it.key)).map((it) => it.key),
  ];
  if (items.length === 1) {
    const only = singleLayout(items[0], canvas, losesTooMuch(items[0], canvas));
    return { ...only, backdrop: prev.backdrop };
  }
  const base = { backdrop: prev.backdrop, crops: prev.crops, order };
  if (before < 2) return { ...base, template: templatesFor(items.length)[0], spots: scatter(items) };
  if (prev.template === 'free') {
    const fresh = scatter(items);
    return { ...base, template: 'free', spots: Object.fromEntries(items.map((it) => [it.key, prev.spots[it.key] ?? fresh[it.key]])) };
  }
  const style = prev.template.slice(0, 2);
  const template = templatesFor(items.length).find((id) => id.startsWith(style)) ?? 'free';
  return { ...base, template, spots: scatter(items) };
}

/** Where a gesture leaves a loose item: near enough to straight, whole or full counts as exactly that. */
export function settleSpot(spot: Spot, item: Size, canvas: Size, count: number): Spot {
  let rotation = ((((spot.rotation + 180) % 360) + 360) % 360) - 180;
  if (Math.abs(rotation) < 4) rotation = 0;
  let scale = clamp(spot.scale, MIN_SPOT_SCALE, maxScale(item, canvas, count));
  let x = clamp(spot.x, 0.05, 0.95);
  let y = clamp(spot.y, 0.05, 0.95);
  if (Math.abs(x - 0.5) < 0.02) x = 0.5;
  if (Math.abs(y - 0.5) < 0.015) y = 0.5;
  if (count === 1 && rotation === 0) {
    const cover = coverScale(item, canvas);
    if (Math.abs(scale - 1) < 0.05) scale = 1;
    if (Math.abs(scale / cover - 1) < 0.06) {
      scale = cover;
      x = 0.5;
      y = 0.5;
    }
  }
  return { x, y, scale, rotation };
}

export function resolveLayout(layout: StoryLayout, items: readonly LayoutItem[], canvas: Size): Placed[] {
  const whole = { x: 0, y: 0, w: 1, h: 1 };
  if (layout.template === 'free' || items.length < 2) {
    const by = new Map(items.map((it) => [it.key, it]));
    return layout.order.flatMap((key) => {
      const item = by.get(key);
      if (!item) return [];
      const spot = layout.spots[key] ?? CENTRE;
      const box = looseBox(item, canvas, items.length);
      return {
        key,
        cx: spot.x * canvas.width,
        cy: spot.y * canvas.height,
        w: box.width * spot.scale,
        h: box.height * spot.scale,
        rotation: spot.rotation,
        radius: looseRadius(items.length, spot.scale, spot.rotation, canvas) * Math.min(1, spot.scale),
        crop: whole,
      };
    });
  }
  const cells = gridCells(layout.template, canvas);
  return items.slice(0, cells.length).map((item, i) => ({
    key: item.key,
    cx: cells[i].x + cells[i].w / 2,
    cy: cells[i].y + cells[i].h / 2,
    w: cells[i].w,
    h: cells[i].h,
    rotation: 0,
    radius: RADIUS * canvas.width,
    crop: cellCrop(item, cells[i], layout.crops[item.key]),
  }));
}

/** One item filling the screen as it always has: nothing to put together. */
export function isPlain(layout: StoryLayout, items: readonly LayoutItem[], canvas: Size): boolean {
  if (items.length !== 1) return false;
  const spot = layout.spots[items[0].key] ?? CENTRE;
  const cover = coverScale(items[0], canvas);
  return spot.x === 0.5 && spot.y === 0.5 && spot.rotation === 0 && Math.abs(spot.scale / cover - 1) < 0.01;
}

/** Another background. One item covering all of it is made smaller, so the background picked is seen. */
export function withBackdrop(layout: StoryLayout, items: readonly LayoutItem[], canvas: Size, backdrop: Backdrop): StoryLayout {
  const next = { ...layout, backdrop };
  if (!isPlain(layout, items, canvas)) return next;
  return { ...next, spots: { ...layout.spots, [items[0].key]: fitSpot(items[0], canvas) } };
}

/** Drops what falls outside the canvas, so nothing is drawn larger than it is seen. */
export function clipToCanvas(p: Placed, canvas: Size): Placed {
  if (p.rotation !== 0) return p;
  const left = Math.max(0, p.cx - p.w / 2);
  const top = Math.max(0, p.cy - p.h / 2);
  const right = Math.min(canvas.width, p.cx + p.w / 2);
  const bottom = Math.min(canvas.height, p.cy + p.h / 2);
  if (right - left >= p.w - 0.5 && bottom - top >= p.h - 0.5) return p;
  const w = Math.max(2, right - left);
  const h = Math.max(2, bottom - top);
  return {
    ...p,
    cx: left + w / 2,
    cy: top + h / 2,
    w,
    h,
    crop: {
      x: p.crop.x + ((left - (p.cx - p.w / 2)) / p.w) * p.crop.w,
      y: p.crop.y + ((top - (p.cy - p.h / 2)) / p.h) * p.crop.h,
      w: (w / p.w) * p.crop.w,
      h: (h / p.h) * p.crop.h,
    },
  };
}

/** How long the video lasts: its longest clip; the shorter ones start over. */
export function layoutDurationMs(items: readonly LayoutItem[]): number {
  const longest = Math.max(0, ...items.map((it) => (it.kind === 'video' ? (it.durationMs ?? 0) : 0)));
  return items.length > 1 ? Math.min(longest, MAX_COLLAGE_MS) : longest;
}

/**
 * A story with a video that does not simply fill the screen, or with an effect
 * of the camera on it: the files and where each goes, for the server to make
 * into one video.
 */
export type StoryRender = Omit<ComposeRequest, 'items' | 'effect'> & {
  items: Omit<ComposeRequest['items'][number], 'media_id'>[];
  effect?: Omit<ComposeEffect, 'sheets'>;
  /** One file per item, in the same order, and then the sheets of the effect. */
  sources: { uri: string; kind: 'image' | 'video' | 'sheet'; durationMs?: number; /** The filter that goes on a video as it is sent. A photo has it already. */ wear?: Wear }[];
};

/** What the editor shows, as numbers for the server. `silent` when a song plays over it. */
export function buildRender(layout: StoryLayout, items: readonly LayoutItem[], canvas: Size, silent: boolean): StoryRender {
  const by = new Map(items.map((it) => [it.key, it]));
  const placed = resolveLayout(layout, items, canvas).map((p) => clipToCanvas(p, canvas));
  // The first video added is the one heard, as in the editor.
  const heard = silent ? undefined : items.find((it) => it.kind === 'video')?.key;
  const at = (key?: string) => {
    const i = placed.findIndex((p) => p.key === key);
    return i < 0 ? undefined : i;
  };
  return {
    width: canvas.width,
    height: canvas.height,
    duration_ms: Math.max(1000, Math.round(layoutDurationMs(items))),
    ...(layout.backdrop === 'blur' ? { blur: at(items[0]?.key) ?? 0 } : { color: layout.backdrop }),
    audio: at(heard),
    items: placed.map(({ key: _key, ...p }) => p),
    sources: placed.map((p) => {
      const it = by.get(p.key) as LayoutItem;
      return { uri: it.uri, kind: it.kind, durationMs: it.durationMs };
    }),
  };
}
