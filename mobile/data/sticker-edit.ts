/**
 * What a sticker looks like while it is being edited, and the arithmetic to
 * draw it. Pure, so it runs under the test runner; the editor screen only
 * turns gestures into these numbers and paints them.
 *
 * Everything is in sticker pixels (the canvas is STICKER_DIMENSION square), so
 * the preview and the exported file are the same picture, only scaled.
 */
import { STICKER_DIMENSION } from './sticker-format';

export type Rotation = 0 | 90 | 180 | 270;

export type StickerOutline = { color: string; width: number };

export type StickerText = {
  value: string;
  color: string;
  /** Vertical centre as a fraction of the canvas height. */
  y: number;
};

export type StickerEdit = {
  rotation: Rotation;
  /** 1 = the whole picture fits the canvas; more zooms in (crop). */
  zoom: number;
  /** Pan, as a fraction of the canvas, from the centred position. */
  panX: number;
  panY: number;
  outline: StickerOutline | null;
  text: StickerText | null;
};

export const DEFAULT_EDIT: StickerEdit = {
  rotation: 0,
  zoom: 1,
  panX: 0,
  panY: 0,
  outline: null,
  text: null,
};

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;
export const MAX_TEXT_LENGTH = 40;

/** Outline widths offered, in sticker pixels. */
export const OUTLINE_WIDTHS = [6, 12, 20] as const;
export const OUTLINE_COLORS = ['#FFFFFF', '#000000', '#FFD60A', '#FF3B30', '#0A84FF'] as const;
export const TEXT_COLORS = ['#FFFFFF', '#000000', '#FFD60A', '#FF3B30', '#0A84FF'] as const;

const HEX = /^#[0-9A-Fa-f]{6}$/;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function rotateBy(edit: StickerEdit, turns: 1 | -1): StickerEdit {
  const next = ((edit.rotation + turns * 90 + 360) % 360) as Rotation;
  // Turning swaps which way is "left", so the pan is reset rather than guessed.
  return { ...edit, rotation: next, panX: 0, panY: 0 };
}

/**
 * The size the picture is drawn at on the canvas: the whole picture inside the
 * square (like the automatic fit), then zoomed. With an outline it is also
 * inset by the outline's width on every side, so the outline is never cut off
 * by the edge of the sticker.
 */
export function drawnSize(
  srcWidth: number,
  srcHeight: number,
  edit: StickerEdit,
  size = STICKER_DIMENSION,
): { width: number; height: number } {
  if (!(srcWidth > 0) || !(srcHeight > 0)) return { width: size, height: size };
  const turned = edit.rotation === 90 || edit.rotation === 270;
  const w = turned ? srcHeight : srcWidth;
  const h = turned ? srcWidth : srcHeight;
  const room = size - 2 * (edit.outline?.width ?? 0);
  const fit = Math.min(room / w, room / h);
  const zoom = clamp(edit.zoom, MIN_ZOOM, MAX_ZOOM);
  return { width: w * fit * zoom, height: h * fit * zoom };
}

/**
 * Keep a pan inside what the picture can cover: zoomed in, the picture may
 * slide until its edge reaches the canvas edge, never past it, so there is no
 * gap showing at a cropped side. Zoomed out (a small or narrow picture), it is
 * centred.
 */
export function clampPan(
  edit: StickerEdit,
  srcWidth: number,
  srcHeight: number,
  size = STICKER_DIMENSION,
): { panX: number; panY: number } {
  const drawn = drawnSize(srcWidth, srcHeight, edit, size);
  const maxX = Math.max(0, (drawn.width - size) / 2) / size;
  const maxY = Math.max(0, (drawn.height - size) / 2) / size;
  return {
    panX: clamp(Number.isFinite(edit.panX) ? edit.panX : 0, -maxX, maxX),
    panY: clamp(Number.isFinite(edit.panY) ? edit.panY : 0, -maxY, maxY),
  };
}

export function setZoom(edit: StickerEdit, zoom: number, srcWidth: number, srcHeight: number): StickerEdit {
  const next = { ...edit, zoom: clamp(Number.isFinite(zoom) ? zoom : 1, MIN_ZOOM, MAX_ZOOM) };
  return { ...next, ...clampPan(next, srcWidth, srcHeight) };
}

export function panBy(
  edit: StickerEdit,
  dxFraction: number,
  dyFraction: number,
  srcWidth: number,
  srcHeight: number,
): StickerEdit {
  const next = { ...edit, panX: edit.panX + dxFraction, panY: edit.panY + dyFraction };
  return { ...next, ...clampPan(next, srcWidth, srcHeight) };
}

/** Changing the outline changes the room the picture has, so the pan is re-clamped. */
export function setOutline(
  edit: StickerEdit,
  outline: StickerOutline | null,
  srcWidth: number,
  srcHeight: number,
): StickerEdit {
  const clean =
    outline && HEX.test(outline.color) && outline.width > 0
      ? { color: outline.color.toUpperCase(), width: clamp(Math.round(outline.width), 1, 40) }
      : null;
  const next = { ...edit, outline: clean };
  return { ...next, ...clampPan(next, srcWidth, srcHeight) };
}

/** Text is trimmed and capped; an empty one is no text at all. */
export function setText(edit: StickerEdit, text: StickerText | null): StickerEdit {
  if (!text) return { ...edit, text: null };
  const value = text.value.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT_LENGTH);
  if (!value) return { ...edit, text: null };
  return {
    ...edit,
    text: {
      value,
      color: HEX.test(text.color) ? text.color.toUpperCase() : '#FFFFFF',
      y: clamp(Number.isFinite(text.y) ? text.y : 0.82, 0.1, 0.9),
    },
  };
}

/** Whether the edit changes anything at all, so a plain save can skip the editor's render. */
export function isUntouched(edit: StickerEdit): boolean {
  return (
    edit.rotation === 0 &&
    edit.zoom === 1 &&
    edit.panX === 0 &&
    edit.panY === 0 &&
    edit.outline === null &&
    edit.text === null
  );
}
