import { Dimensions, StyleSheet, type TextStyle } from 'react-native';

import { Spacing } from '@/constants/theme';

/**
 * How the words on a story look, shared by the composer and the viewer.
 *
 * Each screen used to carry its own: the composer drew a text story at 32 px
 * about 280 px off the bottom, the viewer at 30 px under its header, and a
 * text story with a picture behind it came out at caption size once posted.
 * What the author saw was never what was shared. One style, one place.
 */

/** The colours an author can give the text. The first is the default. */
export const STORY_TEXT_COLORS = [
  '#FFFFFF',
  '#111111',
  '#FACC15',
  '#F43F5E',
  '#22C55E',
  '#3B82F6',
  '#A855F7',
  '#FB923C',
] as const;

export const DEFAULT_STORY_TEXT_COLOR = STORY_TEXT_COLORS[0];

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

/** The style for a story's words, in the author's colour. */
export function storyTextStyle(size: 'large' | 'overlay', color?: string): TextStyle[] {
  const c = isStoryTextColor(color) ? color : DEFAULT_STORY_TEXT_COLOR;
  return [
    storyText.base,
    storyText[size],
    { color: c, textShadowColor: isDark(c) ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.4)' },
  ];
}
