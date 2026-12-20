/**
 * Finger drawing on a story.
 *
 * A drawing is a list of strokes. Every number is a fraction of the story
 * frame (x and y of its width and height, the brush of its width), so the
 * composer and every viewer draw the same picture on any screen size.
 *
 * It travels in the story's caption, as `draw`, beside the text and the
 * stickers. An app from before drawing ignores the field, so it still shows
 * the story, only without the lines.
 */

export type StoryStroke = {
  /** `#RRGGBB`. */
  color: string;
  /** Brush width, as a fraction of the frame's width. */
  width: number;
  /** Points on the line, each `[x, y]` as a fraction of the frame. */
  points: [number, number][];
  /**
   * Blurs the photo where it runs instead of drawing a colour (#559). It is
   * written into the photo before upload and never travels in the caption,
   * so what it hides is gone from the file, not covered by a layer.
   */
  blur?: true;
};

export const STORY_DRAW_COLORS = [
  '#FFFFFF',
  '#000000',
  '#FF3B30',
  '#FF9500',
  '#FFD60A',
  '#34C759',
  '#0A84FF',
  '#BF5AF2',
] as const;

/** Brush widths offered, thin to thick, as a fraction of the frame's width. */
export const STORY_DRAW_SIZES = [0.008, 0.018, 0.036] as const;

/** What one story may carry. Keeps the caption small enough to send and store. */
export const MAX_DRAW_STROKES = 40;
export const MAX_DRAW_POINTS = 1500;

const DRAW_COLOR = /^#[0-9A-Fa-f]{6}$/;
const MIN_WIDTH = 0.002;
const MAX_WIDTH = 0.1;
/** Points closer than this (as a fraction of the frame) add nothing visible. */
const MIN_STEP = 0.004;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const round = (n: number) => Math.round(n * 1000) / 1000;

function cleanStroke(stroke: StoryStroke): StoryStroke | undefined {
  if (!DRAW_COLOR.test(stroke.color)) return undefined;
  if (!Number.isFinite(stroke.width)) return undefined;
  const points: [number, number][] = [];
  for (const [x, y] of stroke.points) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    points.push([round(clamp01(x)), round(clamp01(y))]);
  }
  if (points.length === 0) return undefined;
  return {
    color: stroke.color.toUpperCase(),
    width: round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, stroke.width))),
    points,
    ...(stroke.blur ? { blur: true as const } : {}),
  };
}

/** The strokes that blur the photo; they are baked into it, not sent. */
export function blurStrokes(strokes: readonly StoryStroke[]): StoryStroke[] {
  return strokes.filter((s) => s.blur);
}

/** The strokes drawn in colour, the only ones the caption carries. */
export function inkStrokes(strokes: readonly StoryStroke[]): StoryStroke[] {
  return strokes.filter((s) => !s.blur);
}

/**
 * Thins a stroke that was sampled on every touch event: drops points that
 * barely move, always keeping the first and the last so the line ends where
 * the finger did. A tap stays a single point, which draws as a dot.
 */
export function simplifyStroke(stroke: StoryStroke): StoryStroke | undefined {
  const clean = cleanStroke(stroke);
  if (!clean) return undefined;
  const kept: [number, number][] = [clean.points[0]];
  for (let i = 1; i < clean.points.length - 1; i += 1) {
    const [px, py] = kept[kept.length - 1];
    const [x, y] = clean.points[i];
    if (Math.hypot(x - px, y - py) >= MIN_STEP) kept.push(clean.points[i]);
  }
  if (clean.points.length > 1) kept.push(clean.points[clean.points.length - 1]);
  return { ...clean, points: kept };
}

/** How many points a drawing holds in all. */
export function drawingPointCount(strokes: readonly StoryStroke[]): number {
  return strokes.reduce((sum, s) => sum + s.points.length, 0);
}

/** Whether the drawing is at its limit, so a new line would be dropped on lift. */
export function drawingIsFull(strokes: readonly StoryStroke[]): boolean {
  return strokes.length >= MAX_DRAW_STROKES || drawingPointCount(strokes) >= MAX_DRAW_POINTS;
}

/** Whether one more stroke still fits in what a story may carry. */
export function canAddStroke(strokes: readonly StoryStroke[], next: StoryStroke): boolean {
  return (
    strokes.length < MAX_DRAW_STROKES &&
    drawingPointCount(strokes) + next.points.length <= MAX_DRAW_POINTS
  );
}

/** Adds a finished stroke, simplified. Returns the list unchanged if it does not fit. */
export function addStroke(strokes: readonly StoryStroke[], stroke: StoryStroke): StoryStroke[] {
  const simple = simplifyStroke(stroke);
  if (!simple || !canAddStroke(strokes, simple)) return [...strokes];
  return [...strokes, simple];
}

/** Takes the last stroke back. */
export function undoStroke(strokes: readonly StoryStroke[]): StoryStroke[] {
  return strokes.slice(0, -1);
}

/**
 * Writes the drawing into a caption. No strokes leaves the caption as it was,
 * so a story without a drawing is byte for byte what it always was. Plain text
 * becomes `{v:1,text}`, which every installed app already reads.
 */
export function withDrawing(caption: string, strokes: readonly StoryStroke[]): string {
  const clean: StoryStroke[] = [];
  // Blur strokes never leave the phone as lines: they are already in the photo.
  for (const s of inkStrokes(strokes)) {
    const next = cleanStroke(s);
    if (next && canAddStroke(clean, next)) clean.push(next);
  }
  if (clean.length === 0) return caption;
  // Points travel as one flat list of thousandths (x0,y0,x1,y1,...): about 8
  // characters a point instead of 14 for [x,y] pairs, and the caption goes out
  // with every feed fetch. At the caps below a full drawing is ~12 KB.
  const draw = clean.map((s) => ({ c: s.color, w: s.width, p: s.points.flatMap(([x, y]) => [Math.round(x * 1000), Math.round(y * 1000)]) }));
  const raw = caption.trim();
  if (!raw.startsWith('{')) return JSON.stringify({ v: 1, text: raw, draw });
  try {
    return JSON.stringify({ ...(JSON.parse(raw) as object), draw });
  } catch {
    return caption;
  }
}

/** Reads the drawing back out of a caption. Anything malformed is skipped. */
export function readDrawing(caption: string): StoryStroke[] {
  const raw = (caption || '').trim();
  if (!raw.startsWith('{')) return [];
  let list: unknown;
  try {
    list = (JSON.parse(raw) as { draw?: unknown }).draw;
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  const strokes: StoryStroke[] = [];
  for (const item of list) {
    if (strokes.length >= MAX_DRAW_STROKES) break;
    if (!item || typeof item !== 'object') continue;
    const { c, w, p } = item as { c?: unknown; w?: unknown; p?: unknown };
    if (typeof c !== 'string' || typeof w !== 'number' || !Array.isArray(p)) continue;
    const points: [number, number][] = [];
    for (let i = 0; i + 1 < p.length; i += 2) {
      const x = p[i];
      const y = p[i + 1];
      if (typeof x === 'number' && typeof y === 'number') points.push([x / 1000, y / 1000]);
    }
    const stroke = cleanStroke({ color: c, width: w, points });
    if (stroke && drawingPointCount(strokes) + stroke.points.length <= MAX_DRAW_POINTS) {
      strokes.push(stroke);
    }
  }
  return strokes;
}

/** An SVG path for one stroke: a dot for a tap, a smoothed line otherwise. */
export function strokePath(stroke: StoryStroke, width: number, height: number): string {
  const pts = stroke.points.map(([x, y]) => [x * width, y * height] as const);
  if (pts.length === 0) return '';
  const f = (n: number) => Math.round(n * 10) / 10;
  if (pts.length === 1) {
    const [x, y] = pts[0];
    return `M ${f(x)} ${f(y)} l 0.01 0`;
  }
  let d = `M ${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i += 1) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2;
    const my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q ${f(pts[i][0])} ${f(pts[i][1])} ${f(mx)} ${f(my)}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L ${f(last[0])} ${f(last[1])}`;
}
