import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  BlurStyle,
  ImageFormat,
  loadData,
  PaintStyle,
  Skia,
  StrokeCap,
  type SkCanvas,
  type SkFont,
  type SkImage,
  type SkTypeface,
} from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';

import { EffectColors } from '@/constants/theme';
import type { EffectIcon, EffectTake } from '@/data/effect-decks';
import { EFFECT_GRID as G, sheetLayout } from '@/data/effect-motion';

/**
 * The pictures an effect is made of, drawn once for each go.
 *
 * Two of them, see-through: the line with its questions, and everything that
 * appears on it later. The preview shows these same files and the server
 * draws them into the video, so the letters are identical in both. Where each
 * piece is on them comes from `effect-motion`.
 */

export type EffectSheets = readonly [line: string, parts: string];
export type EffectFaces = { bold: SkTypeface; medium: SkTypeface; icons: SkTypeface };

/** Drawn larger than the frame, as the camera closes in on them. */
const SCALE = 1.5;

const LABEL_SIZE = 27;
const LABEL_HEIGHT = 46;
const ANSWER_PAD = 18;
const ANSWER_LINE = 1.18;

/** The words in at most two lines, as large as they go. */
export function fitWords(text: string, width: number, measure: (s: string, size: number) => number): { size: number; lines: string[] } {
  for (const size of [42, 38, 34]) {
    if (measure(text, size) <= width) return { size, lines: [text] };
  }
  const words = text.split(' ');
  for (const size of [34, 31, 28, 25, 22]) {
    // The break that leaves the two lines most alike.
    let best: { lines: string[]; widest: number } | null = null;
    for (let i = 1; i < words.length; i++) {
      const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
      const widest = Math.max(...lines.map((l) => measure(l, size)));
      if (widest <= width && (!best || widest < best.widest)) best = { lines, widest };
    }
    if (best) return { size, lines: best.lines };
    if (measure(text, size) <= width) return { size, lines: [text] };
  }
  return { size: 22, lines: [cut(text, width, (s) => measure(s, 22))] };
}

/** The same on one line, for the card. */
export function fitLine(text: string, width: number, measure: (s: string, size: number) => number): { size: number; text: string } {
  const sizes = [27, 24, 21, 19];
  const size = sizes.find((s) => measure(text, s) <= width) ?? sizes[sizes.length - 1];
  return { size, text: cut(text, width, (s) => measure(s, size)) };
}

function cut(text: string, width: number, measure: (s: string) => number): string {
  if (measure(text) <= width) return text;
  let end = text.length - 1;
  while (end > 1 && measure(`${text.slice(0, end).trimEnd()}…`) > width) end--;
  return `${text.slice(0, end).trimEnd()}…`;
}

const fill = (color: string) => {
  const paint = Skia.Paint();
  paint.setAntiAlias(true);
  paint.setColor(Skia.Color(color));
  return paint;
};

const shadow = (blur: number) => {
  const paint = fill(EffectColors.shadow);
  paint.setMaskFilter(Skia.MaskFilter.MakeBlur(BlurStyle.Normal, blur, true));
  return paint;
};

/** How far text goes from where it starts to where the next would. */
function advance(font: SkFont, text: string): number {
  return font.getGlyphWidths(font.getGlyphIDs(text)).reduce((sum, w) => sum + w, 0);
}

function surfaceOf(width: number, height: number, draw: (canvas: SkCanvas) => void): SkImage {
  const surface = Skia.Surface.MakeOffscreen(Math.round(width * SCALE), Math.round(height * SCALE));
  if (!surface) throw new Error('effect: no surface');
  try {
    const canvas = surface.getCanvas();
    canvas.clear(Skia.Color('transparent'));
    canvas.scale(SCALE, SCALE);
    draw(canvas);
    const texture = surface.makeImageSnapshot();
    const plain = texture.makeNonTextureImage();
    texture.dispose();
    return plain;
  } finally {
    surface.dispose();
  }
}

function glyph(canvas: SkCanvas, faces: EffectFaces, icon: EffectIcon, cx: number, cy: number, size: number, color: string) {
  const code = Number(Ionicons.glyphMap[icon]);
  const font = Skia.Font(faces.icons, size);
  // Every icon fills a square as wide as it is tall, its base a little under
  // the middle, whatever its own shape.
  canvas.drawText(String.fromCodePoint(code), cx - size / 2, cy + size * 0.5 - size * BASE, fill(color), font);
}
/** How far the base of an Ionicon is above the bottom of its square. */
const BASE = 0.0625;

function pill(canvas: SkCanvas, x: number, y: number, w: number, h: number, r: number, color: string) {
  canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(x, y, w, h), r, r), fill(color));
}

/** Both sheets. The caller disposes them. */
export function drawEffect(take: EffectTake, faces: EffectFaces): [SkImage, SkImage] {
  const { rows } = take;
  const at = sheetLayout(rows.length);
  const lineX = G.line - G.left;
  const wordsX = G.words - G.left;
  const room = G.wordsEnd - G.words;
  const labels = Skia.Font(faces.medium, LABEL_SIZE);

  const line = surfaceOf(at.line.width, at.line.height, (canvas) => {
    const from = G.end;
    const to = G.end + (rows.length - 1) * G.gap;
    const soft = shadow(6);
    soft.setStyle(PaintStyle.Stroke);
    soft.setStrokeWidth(10);
    canvas.drawLine(lineX, from, lineX, to, soft);
    const rail = fill(EffectColors.line);
    rail.setStyle(PaintStyle.Stroke);
    rail.setStrokeWidth(7);
    rail.setStrokeCap(StrokeCap.Round);
    canvas.drawLine(lineX, from, lineX, to, rail);
    rows.forEach((row, i) => {
      const y = G.end + i * G.gap;
      canvas.drawCircle(lineX, y, G.node + 1, shadow(6));
      canvas.drawCircle(lineX, y, G.node, fill(EffectColors.line));
      canvas.drawCircle(lineX, y, G.node - 5, fill(EffectColors.onAnswer));
      glyph(canvas, faces, row.icon, lineX, y, 28, EffectColors.onGround);
      const text = cut(row.label, room - 40, (s) => advance(labels, s));
      pill(canvas, wordsX, y - LABEL_HEIGHT / 2, advance(labels, text) + 40, LABEL_HEIGHT, LABEL_HEIGHT / 2, EffectColors.ground);
      canvas.drawText(text, wordsX + 20, y + LABEL_SIZE * 0.36, fill(EffectColors.onGround), labels);
    });
  });

  const parts = surfaceOf(at.parts.width, at.parts.height, (canvas) => {
    rows.forEach((row, i) => {
      const y = i * G.answerHeight + G.answerAbove;
      canvas.drawCircle(lineX, y, G.node, fill(EffectColors.line));
      canvas.drawCircle(lineX, y, G.node - 5, fill(EffectColors.lit));
      glyph(canvas, faces, row.icon, lineX, y, 28, EffectColors.onLit);
      const fit = fitWords(row.value, room - ANSWER_PAD * 2, (s, size) => advance(Skia.Font(faces.bold, size), s));
      const font = Skia.Font(faces.bold, fit.size);
      const step = fit.size * ANSWER_LINE;
      const w = Math.max(...fit.lines.map((l) => advance(font, l))) + ANSWER_PAD * 2;
      const h = step * fit.lines.length + 24;
      const top = y + LABEL_HEIGHT / 2 + 12;
      canvas.drawRRect(Skia.RRectXY(Skia.XYWHRect(wordsX, top + 3, w, h), 18, 18), shadow(8));
      pill(canvas, wordsX, top, w, h, 18, EffectColors.answer);
      fit.lines.forEach((l, n) => canvas.drawText(l, wordsX + ANSWER_PAD, top + 12 + step * n + step * 0.5 + fit.size * 0.36, fill(EffectColors.onAnswer), font));
    });

    const c = G.ringBox / 2;
    const ring = (radius: number, width: number, color: string) => {
      const paint = fill(color);
      paint.setStyle(PaintStyle.Stroke);
      paint.setStrokeWidth(width);
      canvas.drawCircle(c, at.parts.ring + c, radius, paint);
    };
    const glow = shadow(5);
    glow.setStyle(PaintStyle.Stroke);
    glow.setStrokeWidth(9);
    canvas.drawCircle(c, at.parts.ring + c, G.ring, glow);
    ring(G.ring, 9, EffectColors.line);
    ring(G.ring, 5, EffectColors.ring);

    const top = at.parts.card;
    const width = G.cardWidth;
    pill(canvas, 0, top, width, at.parts.height - top, 32, EffectColors.card);
    const heading = fitWords(take.title, width - 64, (s, size) => advance(Skia.Font(faces.bold, size), s));
    const title = Skia.Font(faces.bold, heading.size);
    canvas.drawText(heading.lines.join(' '), 32, top + 64, fill(EffectColors.cardTitle), title);
    const small = Skia.Font(faces.medium, 25);
    rows.forEach((row, i) => {
      const y = top + G.cardTop + i * G.cardRow + G.cardRow / 2;
      const label = cut(row.label, 210, (s) => advance(small, s));
      canvas.drawText(label, 32, y + 9, fill(EffectColors.cardLabel), small);
      const value = fitLine(row.value, width - 64 - advance(small, label) - 24, (s, size) => advance(Skia.Font(faces.bold, size), s));
      const strong = Skia.Font(faces.bold, value.size);
      canvas.drawText(value.text, width - 32 - advance(strong, value.text), y + value.size * 0.35, fill(EffectColors.onGround), strong);
    });
  });
  return [line, parts];
}

let faces: Promise<EffectFaces> | null = null;

function loadFaces(): Promise<EffectFaces> {
  faces ??= (async () => {
    const face = async (source: string | number) => {
      const made = await loadData(source, (data) => Skia.Typeface.MakeFreeTypeFaceFromData(data));
      if (!made) throw new Error('effect: a font could not be read');
      return made;
    };
    const [bold, medium, icons] = await Promise.all([Inter_700Bold, Inter_600SemiBold, Object.values(Ionicons.font)[0]].map(face));
    return { bold, medium, icons };
  })();
  // A failed read is tried again the next time.
  faces.catch(() => (faces = null));
  return faces;
}

function save(image: SkImage, name: string): string {
  const bytes = image.encodeToBytes(ImageFormat.PNG, 100);
  image.dispose();
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(bytes);
  return file.uri;
}

/** The last few drawn: the lens, the editor and publishing ask for the same one. */
const drawn = new Map<string, Promise<EffectSheets>>();
const KEPT = 4;
let count = 0;

/** The pictures of this go, as files. */
export function effectSheets(take: EffectTake): Promise<EffectSheets> {
  const key = JSON.stringify(take);
  const known = drawn.get(key);
  if (known) return known;
  const made = (async (): Promise<EffectSheets> => {
    const [line, parts] = drawEffect(take, await loadFaces());
    const id = `${Date.now().toString(36)}-${count++}`;
    return [save(line, `effect-${id}-line.png`), save(parts, `effect-${id}-parts.png`)];
  })();
  drawn.set(key, made);
  made.catch(() => drawn.delete(key));
  for (const old of drawn.keys()) {
    if (drawn.size <= KEPT) break;
    drawn.delete(old);
  }
  return made;
}
