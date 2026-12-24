import { CameraColors } from '@/constants/theme';
import { isLiquidLayout, withAlpha, type ThemeLayout, type ThemeTokens } from '@/data/theme-model';

/**
 * The colours of a live or a call, taken from the theme in force.
 *
 * Both stand on one of two things. With a picture on it (a camera, a shared
 * screen, a cover) nothing about the ground is known, so what is written over it
 * is white on a dark scrim and only the accents are the theme's. With no
 * picture, as in a voice room or a camera that is off, it is a screen of the app
 * like any other: the theme's ground, light or dark, and its text.
 */
export type LiveLook = {
  dark: boolean;
  /** Written over a picture rather than over the theme's ground. */
  picture: boolean;
  ground: string;
  text: string;
  /** The second line: names, counts, hints. */
  soft: string;
  /** A chip or a round button. */
  chip: string;
  /** The same, chosen or pressed. */
  chipOn: string;
  /** Around a chip on a flat theme, where it is the ground's own colour. */
  line: string;
  /** Where something is written. */
  field: string;
  /** Hand to `SheetGlass`: what opens over the live. */
  sheet: string;
  main: string;
  mainInk: string;
  /** On air, and hearts. The same in every theme, like a traffic light. */
  live: string;
  liveInk: string;
  /** Around whoever is talking. */
  speaking: string;
  /** A microphone or a camera that is off. */
  off: string;
  offInk: string;
  /** Under the text over a picture. Null where the ground is known. */
  shade: string | null;
};

export function liveLook(colors: ThemeTokens, layout: ThemeLayout, dark: boolean, picture: boolean): LiveLook {
  const liquid = isLiquidLayout(layout);
  const accents = {
    main: colors.primary,
    mainInk: colors.onPrimary,
    live: CameraColors.live,
    liveInk: CameraColors.onStage,
    speaking: colors.success,
    sheet: colors.surface,
  };
  if (picture) {
    return {
      ...accents,
      dark: true,
      picture,
      ground: CameraColors.stage,
      text: CameraColors.onStage,
      soft: withAlpha(CameraColors.onStage, 0.82),
      chip: CameraColors.scrim,
      chipOn: withAlpha(CameraColors.onStage, 0.3),
      line: 'transparent',
      field: CameraColors.scrim,
      off: CameraColors.onStage,
      offInk: CameraColors.stage,
      shade: 'rgba(0,0,0,0.62)',
    };
  }
  return {
    ...accents,
    dark,
    picture,
    ground: colors.background,
    text: colors.text,
    // A fixed grey falls under 3:1 on moving colour, so there it is the text let
    // through. On a flat ground the theme's own second colour is right.
    soft: liquid ? withAlpha(colors.text, dark ? 0.84 : 0.8) : colors.textSecondary,
    chip: liquid ? withAlpha('#FFFFFF', dark ? 0.12 : 0.5) : colors.surface,
    chipOn: withAlpha(colors.primary, dark ? 0.42 : 0.24),
    line: liquid ? 'transparent' : colors.border,
    field: liquid ? withAlpha('#FFFFFF', dark ? 0.14 : 0.6) : colors.surface,
    off: colors.text,
    offInk: colors.background,
    shade: null,
  };
}
