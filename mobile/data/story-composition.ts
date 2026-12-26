import { readRank, type RankShare } from '@/data/play-ranking';
import { readDrawing, type StoryStroke } from '@/data/story-drawing';
import { DEFAULT_STORY_TEXT_FONT, isStoryTextFont, type StoryTextFont } from '@/data/story-text-font';

export type StoryPosition = { x: number; y: number };
export type StoryTransform = { scale: number; rotation: number };
export const DEFAULT_STORY_TRANSFORM: StoryTransform = { scale: 1, rotation: 0 };
/** Absolute storage floor; the gesture floor is higher unless the canvas fit requires less. */
export const MIN_PERSISTED_STORY_SCALE = Number.MIN_VALUE;

/** Keep rotations continuous through a full turn while storing a compact degree value. */
export function normalizeStoryRotation(rotation: number): number {
  'worklet';
  if (!Number.isFinite(rotation)) return 0;
  const wrapped = ((rotation + 180) % 360 + 360) % 360 - 180;
  return wrapped === -180 ? 180 : wrapped;
}

export function clampStoryTransform(value: Partial<StoryTransform> = {}): StoryTransform {
  'worklet';
  const scale = Number.isFinite(value.scale) ? value.scale! : 1;
  const rotation = Number.isFinite(value.rotation) ? value.rotation! : 0;
  return { scale: Math.min(2.5, Math.max(MIN_PERSISTED_STORY_SCALE, scale)), rotation: normalizeStoryRotation(rotation) };
}
export function storyRotationToRadians(rotationDegrees: number): number {
  'worklet';
  return normalizeStoryRotation(rotationDegrees) * Math.PI / 180;
}
export function gestureRotationToDegrees(rotationRadians: number): number {
  'worklet';
  return normalizeStoryRotation(rotationRadians * 180 / Math.PI);
}

/** Translation from the centre of the full story window to a normalized position. */
export function storyPositionTranslation(position: StoryPosition, width: number, height: number) {
  return {
    x: (position.x - 0.5) * width,
    y: (position.y - 0.5) * height,
  };
}

/**
 * `answer` is one answer to a question, shared by the question's author on a
 * story of their own: the question and the answer, never who wrote it.
 *
 * `play` is a game table: whoever sees the story can sit down or ask to.
 *
 * `rank` is the author's place in a game, as it was when they shared it.
 */
export type StoryStickerType = 'poll' | 'question' | 'mention' | 'answer' | 'play' | 'rank';

/**
 * One interactive element on a story. A story holds a list of them; a
 * sticker's index in the list is how the server counts the votes on it.
 */
export type StorySticker = {
  type: StoryStickerType;
  question?: string;
  options?: string[];
  /** For a mention: who, without the @. */
  username?: string;
  /** For an answer sticker: the answer. `question` holds what it answers. */
  answer?: string;
  /** For a game table: which one, and the game when it was shared. */
  tableId?: string;
  game?: string;
  /** For a place in a ranking. */
  rank?: RankShare;
  position?: StoryPosition;
  scale?: number;
  rotation?: number;
};

/** The server refuses more (MaxStickers). */
export const MAX_STORY_STICKERS = 6;

export type ParsedStoryCaption = {
  displayCaption: string;
  /** Every sticker, in order. A story from before the list reads as a list of one. */
  stickers: StorySticker[];
  // The first sticker's fields, for code that only ever knew one.
  question?: string;
  options?: string[];
  position?: StoryPosition;
  mention?: string;
  /** The text's colour, `#RRGGBB`; absent means white. */
  textColor?: string;
  /** What sits behind the text; absent means nothing. */
  textBg?: 'solid' | 'soft';
  /** The typeface of the text; absent means the default bold sans. */
  textFont?: StoryTextFont;
  /** The finger drawing over the picture; absent when there is none. */
  drawing?: StoryStroke[];
  textPosition?: StoryPosition;
  textScale?: number;
  textRotation?: number;
  /** Passed along from somewhere else: the story shows a sign at the top (#602). */
  forwarded?: boolean;
};

/** Keep interactive elements inside the story's safe canvas. */
export function clampStoryPosition(
  position: StoryPosition,
  bounds: { minX?: number; maxX?: number; minY?: number; maxY?: number } = {},
): StoryPosition {
  const minX = bounds.minX ?? 0.18;
  const maxX = bounds.maxX ?? 0.82;
  const minY = bounds.minY ?? 0.2;
  const maxY = bounds.maxY ?? 0.7;
  return {
    x: Math.min(maxX, Math.max(minX, Number.isFinite(position.x) ? position.x : 0.5)),
    y: Math.min(maxY, Math.max(minY, Number.isFinite(position.y) ? position.y : 0.4)),
  };
}

/** The words go anywhere on the canvas; the editor keeps them clear of its bars. */
function clampTextPosition(position: StoryPosition): StoryPosition {
  return clampStoryPosition(position, { minX: 0, maxX: 1, minY: 0, maxY: 1 });
}

export function normalizePollOptions(options: readonly string[]): string[] {
  return options.slice(0, 3).map((option) => option.trim());
}

export function pollValidationError(question: string, options: readonly string[]):
  | 'question_required'
  | 'poll_needs_two_options'
  | 'poll_option_required'
  | undefined {
  if (!question.trim()) return 'question_required';
  if (options.length < 2 || options.length > 3) return 'poll_needs_two_options';
  if (options.some((option) => !option.trim())) return 'poll_option_required';
  return undefined;
}

export function buildPollCaption(
  question: string,
  options: readonly string[],
  position: StoryPosition,
  mention?: string,
): string {
  return JSON.stringify({
    q: question.trim(),
    options: normalizePollOptions(options),
    position: clampStoryPosition(position),
    ...(mention?.trim() ? { mention: mention.trim().replace(/^@/, '') } : {}),
  });
}

export function buildQuestionCaption(
  question: string,
  position: StoryPosition,
  mention?: string,
): string {
  return JSON.stringify({
    q: question.trim(),
    position: clampStoryPosition(position),
    ...(mention?.trim() ? { mention: mention.trim().replace(/^@/, '') } : {}),
  });
}

export function buildMentionCaption(text: string, mention: string, position: StoryPosition): string {
  return JSON.stringify({
    v: 1,
    text: text.trim(),
    mention: mention.trim().replace(/^@/, ''),
    position: clampStoryPosition(position),
  });
}

/**
 * A caption with several stickers (v 2).
 *
 * Also written into it: the older single-sticker fields, from the first poll
 * or question and the first mention, so an app from before the list still
 * draws one of them instead of the raw JSON. `asksAlone` false leaves the
 * question out of them: on a photo, a video or words it would be read as the
 * story's own text and drawn a second time.
 */
export function buildStickersCaption(text: string, stickers: readonly StorySticker[], asksAlone = true): string {
  const primary = asksAlone
    ? (stickers.find((s) => s.type === 'poll') ?? stickers.find((s) => s.type === 'question'))
    : undefined;
  const mention = stickers.find((s) => s.type === 'mention');
  return JSON.stringify({
    v: 2,
    text: text.trim(),
    stickers: stickers.map((s) => ({
      type: s.type,
      ...(s.type !== 'mention' && s.type !== 'rank' ? { q: (s.question ?? '').trim() } : {}),
      ...(s.type === 'poll' ? { options: normalizePollOptions(s.options ?? []) } : {}),
      ...(s.type === 'mention' ? { username: (s.username ?? '').trim().replace(/^@/, '') } : {}),
      ...(s.type === 'answer' ? { answer: (s.answer ?? '').trim() } : {}),
      ...(s.type === 'rank' ? s.rank : {}),
      position: clampStoryPosition(s.position ?? { x: 0.5, y: 0.4 }),
      ...clampStoryTransform(s),
    })),
    ...(primary
      ? {
          q: (primary.question ?? '').trim(),
          ...(primary.type === 'poll' ? { options: normalizePollOptions(primary.options ?? []) } : {}),
          position: clampStoryPosition(primary.position ?? { x: 0.5, y: 0.4 }),
        }
      : {}),
    ...(mention?.username ? { mention: mention.username.trim().replace(/^@/, '') } : {}),
  });
}

/** The stickers a viewer answers, which need time on screen. */
export function asksSomething(stickers: readonly { type: StoryStickerType }[]): boolean {
  return stickers.some((s) => s.type === 'poll' || s.type === 'question');
}

/**
 * What a story goes out as. A poll or a question is a sticker on whatever is
 * under it, so the photos, the video, the recording or the words stay the
 * story. Only on a bare colour is the story the poll or question itself.
 */
export function storyKindFor(
  media: 'image' | 'video' | 'audio' | null,
  stickers: readonly { type: StoryStickerType }[],
  /** Words, or a picture behind where they go. */
  hasMore: boolean,
): 'image' | 'video' | 'audio' | 'text' | 'poll' | 'question' {
  if (media) return media;
  if (hasMore || !asksSomething(stickers)) return 'text';
  return stickers.some((s) => s.type === 'poll') ? 'poll' : 'question';
}

/**
 * The caption of a story of this kind: its words and its stickers.
 *
 * A story that is one plain poll or question, and one mention, are written the
 * way they always were, so every installed app reads them. Anything else is a
 * list.
 */
export function buildStoryCaption(
  kind: ReturnType<typeof storyKindFor>,
  text: string,
  stickers: readonly StorySticker[],
): string {
  if (stickers.length === 0) return text.trim();
  const [only] = stickers;
  if (stickers.length === 1 && (only.scale ?? 1) === 1 && (only.rotation ?? 0) === 0) {
    const position = only.position ?? { x: 0.5, y: 0.4 };
    if (only.type === 'poll' && kind === 'poll') return buildPollCaption(only.question ?? '', only.options ?? [], position);
    if (only.type === 'question' && kind === 'question') return buildQuestionCaption(only.question ?? '', position);
    if (only.type === 'mention') return buildMentionCaption(text, only.username ?? '', position);
  }
  return buildStickersCaption(text, stickers, kind === 'poll' || kind === 'question');
}

/** A story that shows a game table, with the words above it. */
export function buildPlayCaption(text: string, tableId: string, game: string): string {
  return JSON.stringify({
    v: 2,
    text: text.trim(),
    stickers: [{ type: 'play', table_id: tableId, game, position: { x: 0.5, y: 0.52 }, scale: 1, rotation: 0 }],
    text_position: { x: 0.5, y: 0.24 },
  });
}

const TEXT_COLOR = /^#[0-9A-Fa-f]{6}$/;

/**
 * Give the story's words a colour and a background. White on nothing is the
 * default and is not written, so plain text stays plain; anything else turns
 * plain text into `{v:1,text}`, which every installed app already reads (and
 * draws white, with no background).
 */
export function withTextStyle(
  caption: string,
  style: { color?: string; bg?: 'solid' | 'soft'; font?: StoryTextFont },
): string {
  const color =
    style.color && TEXT_COLOR.test(style.color) && style.color.toUpperCase() !== '#FFFFFF'
      ? style.color
      : undefined;
  const bg = style.bg === 'solid' || style.bg === 'soft' ? style.bg : undefined;
  const font = isStoryTextFont(style.font) && style.font !== DEFAULT_STORY_TEXT_FONT ? style.font : undefined;
  if (!color && !bg && !font) return caption;
  const raw = caption.trim();
  if (!raw) return caption;
  const extra = { ...(color ? { color } : {}), ...(bg ? { bg } : {}), ...(font ? { font } : {}) };
  if (!raw.startsWith('{')) return JSON.stringify({ v: 1, text: raw, ...extra });
  try {
    return JSON.stringify({ ...(JSON.parse(raw) as object), ...extra });
  } catch {
    return caption;
  }
}

export function withTextTransform(caption: string, transform: StoryTransform, position: StoryPosition): string {
  const { scale, rotation } = clampStoryTransform(transform);
  const safePosition = clampTextPosition(position);
  if (scale === 1 && rotation === 0 && safePosition.x === 0.5 && safePosition.y === 0.5) return caption;
  const raw = caption.trim();
  if (!raw) return caption;
  try {
    const value = raw.startsWith('{') ? JSON.parse(raw) as Record<string, unknown> : { v: 1, text: raw };
    return JSON.stringify({ ...value, text_position: safePosition, text_scale: scale, text_rotation: rotation });
  } catch { return caption; }
}

function readPosition(p: { x?: unknown; y?: unknown } | undefined): StoryPosition | undefined {
  return typeof p?.x === 'number' && typeof p?.y === 'number'
    ? clampStoryPosition({ x: p.x, y: p.y })
    : undefined;
}

/** Reads sticker lists, single-sticker captions and older `{q,a,b}` stories. */
export function parseStoryCaption(kind: string, caption: string): ParsedStoryCaption {
  const strokes = readDrawing(caption);
  const parsed = {
    ...parseCaptionFields(kind, caption),
    textColor: readTextColor(caption),
    textBg: readTextBg(caption),
    textFont: readTextFont(caption),
    ...(strokes.length > 0 ? { drawing: strokes } : {}),
    ...(readForwarded(caption) ? { forwarded: true } : {}),
    ...(readTextPosition(caption) ? { textPosition: readTextPosition(caption) } : {}),
    ...(readTextTransform(caption, 'text_scale') === undefined ? {} : { textScale: readTextTransform(caption, 'text_scale') }),
    ...(readTextTransform(caption, 'text_rotation') === undefined ? {} : { textRotation: readTextTransform(caption, 'text_rotation') }),
  };
  if (parsed.stickers) return parsed as ParsedStoryCaption;
  // One sticker, the way stories were written before the list.
  const stickers: StorySticker[] = [];
  if (kind === 'poll' && parsed.question) {
    stickers.push({ type: 'poll', question: parsed.question, options: parsed.options, position: parsed.position });
  } else if (kind === 'question' && parsed.question) {
    stickers.push({ type: 'question', question: parsed.question, position: parsed.position });
  }
  if (parsed.mention) stickers.push({ type: 'mention', username: parsed.mention, position: parsed.position });
  return { ...parsed, stickers };
}

/** What a story says, for a list: its words, or its question when that is all it has. */
export function storyWords(kind: string, caption: string): string {
  const { displayCaption, stickers } = parseStoryCaption(kind, caption);
  return displayCaption.trim() || stickers.find((s) => s.question)?.question?.trim() || '';
}

function readTextPosition(caption: string): StoryPosition | undefined {
  const raw = (caption || '').trim();
  if (!raw.startsWith('{')) return undefined;
  try {
    const p = (JSON.parse(raw) as { text_position?: { x?: unknown; y?: unknown } }).text_position;
    return typeof p?.x === 'number' && typeof p?.y === 'number' ? clampTextPosition({ x: p.x, y: p.y }) : undefined;
  } catch { return undefined; }
}
function readTextTransform(caption: string, field: 'text_scale' | 'text_rotation'): number | undefined {
  const raw = (caption || '').trim();
  if (!raw.startsWith('{')) return undefined;
  try {
    const value = JSON.parse(raw) as Record<string, unknown>;
    if (typeof value[field] !== 'number') return undefined;
    return clampStoryTransform(field === 'text_scale' ? { scale: value[field] as number } : { rotation: value[field] as number })[field === 'text_scale' ? 'scale' : 'rotation'];
  } catch { return undefined; }
}

function readTextBg(caption: string): 'solid' | 'soft' | undefined {
  const raw = (caption || '').trim();
  if (!raw.startsWith('{')) return undefined;
  try {
    const bg = (JSON.parse(raw) as { bg?: unknown }).bg;
    return bg === 'solid' || bg === 'soft' ? bg : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Marks a caption as forwarded. A field of its own, apart from the words, so
 * the sign sits at the top of the story and the caption can be edited or
 * deleted without it. Older apps read the same JSON and ignore the field.
 */
export function withForwarded(caption: string): string {
  const raw = caption.trim();
  if (!raw.startsWith('{')) return JSON.stringify({ v: 1, text: raw, forwarded: true });
  try {
    return JSON.stringify({ ...(JSON.parse(raw) as object), forwarded: true });
  } catch {
    return caption;
  }
}

export function readForwarded(caption: string): boolean {
  const raw = (caption || '').trim();
  if (!raw.startsWith('{')) return false;
  try {
    return (JSON.parse(raw) as { forwarded?: unknown }).forwarded === true;
  } catch {
    return false;
  }
}

function readTextFont(caption: string): StoryTextFont | undefined {
  const raw = (caption || '').trim();
  if (!raw.startsWith('{')) return undefined;
  try {
    const font = (JSON.parse(raw) as { font?: unknown }).font;
    return isStoryTextFont(font) && font !== DEFAULT_STORY_TEXT_FONT ? font : undefined;
  } catch {
    return undefined;
  }
}

function readTextColor(caption: string): string | undefined {
  const raw = (caption || '').trim();
  if (!raw.startsWith('{')) return undefined;
  try {
    const color = (JSON.parse(raw) as { color?: unknown }).color;
    return typeof color === 'string' && TEXT_COLOR.test(color) ? color : undefined;
  } catch {
    return undefined;
  }
}

function parseCaptionFields(
  kind: string,
  caption: string,
): Omit<ParsedStoryCaption, 'stickers'> & { stickers?: StorySticker[] } {
  const raw = (caption || '').trim();
  if (!raw.startsWith('{')) return { displayCaption: raw };
  try {
    const value = JSON.parse(raw) as {
      v?: number;
      stickers?: unknown;
      q?: string;
      a?: string;
      b?: string;
      text?: string;
      options?: unknown;
      mention?: string;
      position?: { x?: unknown; y?: unknown };
    };
    const position = readPosition(value.position);
    const mention = typeof value.mention === 'string' ? value.mention.replace(/^@/, '') : undefined;
    const question = typeof value.q === 'string' ? value.q : undefined;
    const options = Array.isArray(value.options)
      ? value.options.filter((option): option is string => typeof option === 'string')
      : [value.a, value.b].filter((option): option is string => typeof option === 'string');

    if (value.v === 2 && Array.isArray(value.stickers)) {
      const stickers: StorySticker[] = [];
      for (const item of value.stickers as Record<string, unknown>[]) {
        if (!item || typeof item !== 'object') continue;
        const type = item.type;
        if (type !== 'poll' && type !== 'question' && type !== 'mention' && type !== 'answer' && type !== 'play' && type !== 'rank') continue;
        const rank = type === 'rank' ? readRank(item) : null;
        if (type === 'rank' && !rank) continue;
        stickers.push({
          type,
          question: typeof item.q === 'string' ? item.q : undefined,
          options: Array.isArray(item.options)
            ? item.options.filter((o): o is string => typeof o === 'string')
            : undefined,
          username: typeof item.username === 'string' ? item.username.replace(/^@/, '') : undefined,
          answer: typeof item.answer === 'string' ? item.answer : undefined,
          tableId: typeof item.table_id === 'string' ? item.table_id : undefined,
          game: typeof item.game === 'string' ? item.game : undefined,
          ...(rank ? { rank } : {}),
          position: readPosition(item.position as { x?: unknown; y?: unknown } | undefined),
          ...clampStoryTransform({ scale: item.scale as number, rotation: item.rotation as number }),
        });
      }
      const text = typeof value.text === 'string' ? value.text : '';
      return { displayCaption: text || question || '', stickers, question, options, mention, position };
    }
    if (value.v === 1 && typeof value.text === 'string') {
      return { displayCaption: value.text, mention, position };
    }
    if (kind === 'poll' || kind === 'question') {
      return {
        displayCaption: question || raw,
        question,
        ...(kind === 'poll' ? { options } : {}),
        mention,
        position,
      };
    }
  } catch {
    // Malformed historical content stays readable as plain text.
  }
  return { displayCaption: raw };
}
