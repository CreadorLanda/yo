import { contrast, mix, over, tune } from '@/data/color-math';
import { withAlpha, type ChatChrome, type ThemeLayout, type ThemeTokens } from '@/data/theme-model';

/**
 * What a theme says of the bar of a chat, of its send button and of what is not
 * read yet, as it can be drawn: the grounds are the ones it chose, and what is
 * written on them moves only as far as reading needs. Where a theme says nothing
 * it is what the app has always been. Pure.
 */
type Colors = Pick<ThemeTokens, 'surface' | 'surfaceMuted' | 'text' | 'textSecondary' | 'primary' | 'onPrimary' | 'danger' | 'success' | 'divider'>;

/** Words need this much, and a sign half as much. */
const WORDS = 4.5;
const SIGNS = 3;

export type BarWears = { ground: string; ink: string; soft: string; danger: string; online: string; pressed: string; line: string; /** Its words are light, so the clock over it is too. */ light: boolean; /** How much of the colour is laid on, at the least, where the bar is glass. */ least: number };

/** How much of its colour a bar of glass has, as thin as the theme asks for it. */
export const glassTint = (intensity: number): number => 0.72 - (Math.max(10, Math.min(100, intensity)) / 100) * 0.42;

export function barOf(chat: Pick<ChatChrome, 'headerBg' | 'headerFg'> & Partial<Pick<ChatChrome, 'wallpaper'>>, colors: Colors, layout: Pick<ThemeLayout, 'showHeaderBorder'> & Partial<Pick<ThemeLayout, 'glassChrome' | 'glassIntensity'>>): BarWears {
  const ground = over(chat.headerBg || colors.surface, colors.surface);
  const own = ground !== over(colors.surface, colors.surface) || (!!chat.headerFg && chat.headerFg !== colors.text);
  // Glass over a pale chat washes a painted bar out, and then it is painted whole.
  const through = layout.glassChrome ? over(withAlpha(ground, glassTint(layout.glassIntensity ?? 45)), over(chat.wallpaper || colors.surfaceMuted, colors.surface)) : ground;
  const thin = contrast(chat.headerFg || colors.text, through) >= WORDS;
  const seen = thin ? through : ground;
  const ink = own ? tune(chat.headerFg || colors.text, [seen], WORDS) : colors.text;
  return {
    ground: own ? ground : colors.surface,
    ink,
    soft: own ? tune(mix(ink, ground, 0.28), [seen], WORDS) : colors.textSecondary,
    danger: own ? tune(colors.danger, [seen], SIGNS) : colors.danger,
    online: own ? tune(colors.success, [seen], SIGNS) : colors.success,
    pressed: own ? withAlpha(ink, 0.14) : colors.surfaceMuted,
    line: !layout.showHeaderBorder ? 'transparent' : own ? withAlpha(ink, 0.14) : colors.divider,
    light: contrast('#FFFFFF', ground) > contrast('#000000', ground),
    least: own && !thin ? 1 : 0,
  };
}

/** `ground` is null where the button is only its sign, which then lies on what the field is made of. */
export type SendWears = { ground: string | null; ink: string; width: number };

const ROUND = 44;
/** A pill is longer than it is tall. The microphone in the same place is as long, so nothing moves when there are words to send. */
const PILL = 58;

export function sendOf(chat: Pick<ChatChrome, 'sendBtnBg' | 'inputBg'>, colors: Colors, layout: Pick<ThemeLayout, 'sendButtonStyle'>): SendWears {
  const width = layout.sendButtonStyle === 'pill' ? PILL : ROUND;
  const paint = over(chat.sendBtnBg || colors.primary, colors.surface);
  if (layout.sendButtonStyle === 'icon') return { ground: null, ink: tune(paint, [over(chat.inputBg || colors.surface, colors.surface)], SIGNS), width };
  return { ground: paint, ink: paint === over(colors.primary, colors.surface) ? colors.onPrimary : tune(colors.onPrimary, [paint], SIGNS), width };
}

export function unreadOf(chat: Pick<ChatChrome, 'unreadBadge'>, colors: Colors): { ground: string; ink: string } {
  const ground = over(chat.unreadBadge || colors.primary, colors.surface);
  const same = ground === over(colors.primary, colors.surface);
  return { ground, ink: same ? colors.onPrimary : tune(colors.onPrimary, [ground], WORDS) };
}

/** What is being answered, over the field. */
export function answeringOf(chat: Pick<ChatChrome, 'replyBarBg' | 'replyBarAccent' | 'inputBg'>, colors: Colors): { ground: string; accent: string; ink: string; soft: string } {
  const field = over(chat.inputBg || colors.surface, colors.surface);
  const ground = chat.replyBarBg || withAlpha(colors.primary, 0.12);
  const seen = [over(ground, field)];
  return { ground, accent: tune(chat.replyBarAccent || colors.primary, seen, WORDS), ink: tune(colors.text, seen, WORDS), soft: tune(colors.textSecondary, seen, WORDS) };
}
