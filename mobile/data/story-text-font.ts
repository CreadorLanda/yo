/**
 * The typeface of a story's words. Named, not a font file: the caption carries
 * the name and each platform picks the system face that fits it, so a story
 * written on Android reads the same on an iPhone and nothing has to be loaded.
 */
export const STORY_TEXT_FONTS = ['classic', 'serif', 'mono', 'condensed', 'script'] as const;

export type StoryTextFont = (typeof STORY_TEXT_FONTS)[number];

/** The bold sans the words always had. Not written into the caption. */
export const DEFAULT_STORY_TEXT_FONT: StoryTextFont = 'classic';

export function isStoryTextFont(value: unknown): value is StoryTextFont {
  return typeof value === 'string' && (STORY_TEXT_FONTS as readonly string[]).includes(value);
}
