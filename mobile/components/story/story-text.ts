import { Dimensions, Platform, StyleSheet, type TextStyle } from 'react-native';

import { Spacing } from '@/constants/theme';
import { type StoryTextFont } from '@/data/story-text-font';

/**
 * How the words on a story look, shared by the composer and the viewer.
 *
 * Each screen used to carry its own: the composer drew a text story at 32 px
 * about 280 px off the bottom, the viewer at 30 px under its header, and a
 * text story with a picture behind it came out at caption size once posted.
 * What the author saw was never what was shared. One style, one place.
 */

/**
 * The colours an author can give the text. The first is the default.
 *
 * Only the composer's choices: a caption carries any `#RRGGBB`, so a colour
 * added here reads the same on an older app.
 */
export const STORY_TEXT_COLORS = [
  '#FFFFFF',
  '#111111',
  '#FACC15',
  '#F43F5E',
  '#22C55E',
  '#3B82F6',
  '#A855F7',
  '#FB923C',
  '#9CA3AF',
  '#FDE68A',
  '#FDA4AF',
  '#EC4899',
  '#86EFAC',
  '#14B8A6',
  '#7DD3FC',
  '#1E3A8A',
  '#C4B5FD',
  '#92400E',
] as const;

export const DEFAULT_STORY_TEXT_COLOR = STORY_TEXT_COLORS[0];

/**
 * What sits behind the words: nothing, a solid pill in the text's colour (the
 * words turn dark or light against it), or a dark see-through one.
 */
export type StoryTextBg = 'solid' | 'soft';

/** The order the composer's toggle goes through; `undefined` is none. */
export const STORY_TEXT_BGS: readonly (StoryTextBg | undefined)[] = [undefined, 'solid', 'soft'];

export function isStoryTextBg(value: unknown): value is StoryTextBg {
  return value === 'solid' || value === 'soft';
}

/** A colour as the caption carries it: `#RRGGBB`, anything else is ignored. */
export function isStoryTextColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value);
}

/** Dark text gets a light halo instead of a dark one, so it never sinks into a photo. */
function isDark(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 96;
}

/**
 * The system face for each named typeface. `classic` is no family at all: it
 * is the app's own bold sans, as before. Weight and spacing go with the face,
 * because a monospace or a script at the sans's tight tracking collides.
 */
const FONT_FACES: Record<Exclude<StoryTextFont, 'classic'>, TextStyle> = {
  serif: {
    fontFamily: Platform.select({ ios: 'Georgia', default: 'serif' }),
    fontWeight: '700',
    letterSpacing: 0,
  },
  mono: {
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    fontWeight: '700',
    letterSpacing: 0,
  },
  condensed: {
    fontFamily: Platform.select({ ios: 'AvenirNextCondensed-Bold', default: 'sans-serif-condensed' }),
    fontWeight: Platform.select({ ios: '400', default: '700' }),
    letterSpacing: 0.4,
  },
  script: {
    fontFamily: Platform.select({ ios: 'Noteworthy-Bold', default: 'cursive' }),
    fontWeight: Platform.select({ ios: '400', default: '700' }),
    letterSpacing: 0,
  },
};

/** The face for a typeface name; `classic`, or none, adds nothing. */
export function storyTextFace(font?: StoryTextFont): TextStyle | undefined {
  return font && font !== 'classic' ? FONT_FACES[font] : undefined;
}

/** Where the words turn to a new line: the same in the composer and the viewer. */
export const STORY_TEXT_WIDTH = Math.min(320, Dimensions.get('window').width - 2 * Spacing.xl);

export const storyText = StyleSheet.create({
  /**
   * Words centred on the window, from its top. Not absoluteFill: the viewer
   * runs under the navigation bar and the composer stops above it, so "the
   * middle of the screen" was 30 px apart on the two.
   */
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: Dimensions.get('window').height,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
  },
  base: {
    textAlign: 'center',
    fontWeight: '700',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 10,
    // A TextInput pads itself on Android; the posted Text does not.
    padding: 0,
  },
  /** A text story: the words are the story. */
  large: { fontSize: 30, lineHeight: 38, letterSpacing: -0.4 },
  /** Words over a photo or a video. */
  overlay: { fontSize: 21, lineHeight: 26, letterSpacing: -0.3 },
});

/**
 * The style for a story's words, in the author's colour. On a solid pill the
 * colour goes to the pill and the words go dark or light against it; on any
 * pill the halo goes, it only smudged the edges.
 */
export function storyTextStyle(
  size: 'large' | 'overlay',
  color?: string,
  bg?: StoryTextBg,
  font?: StoryTextFont,
): TextStyle[] {
  const c = isStoryTextColor(color) ? color : DEFAULT_STORY_TEXT_COLOR;
  const face = storyTextFace(font);
  const base = face ? [storyText.base, storyText[size], face] : [storyText.base, storyText[size]];
  if (bg === 'solid') {
    return [...base, { color: storyTextInk(c, bg), textShadowRadius: 0 }];
  }
  if (bg === 'soft') {
    return [...base, { color: c, textShadowRadius: 0 }];
  }
  return [
    ...base,
    { color: c, textShadowColor: isDark(c) ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.4)' },
  ];
}

/** The words' own colour: on a solid pill, dark or light against it. */
export function storyTextInk(color?: string, bg?: StoryTextBg): string {
  const c = isStoryTextColor(color) ? color : DEFAULT_STORY_TEXT_COLOR;
  if (bg !== 'solid') return c;
  return isDark(c) ? '#FFFFFF' : '#111111';
}

type TextBox = { borderRadius: number; paddingHorizontal: number; paddingVertical: number; backgroundColor: string };

/** The pill behind the words, or nothing. Fits a View or a TextInput. */
export function storyTextBoxStyle(color?: string, bg?: StoryTextBg): TextBox | undefined {
  if (!bg) return undefined;
  const c = isStoryTextColor(color) ? color : DEFAULT_STORY_TEXT_COLOR;
  return { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: bg === 'solid' ? c : 'rgba(0,0,0,0.55)' };
}
