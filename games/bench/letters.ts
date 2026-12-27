// Only for games/bench: large letters, which a phone gives and a browser does
// not. Every `Text` of the app goes through here in the copy that runs.
import { PixelRatio, StyleSheet, type StyleProp, type TextProps, type TextStyle } from 'react-native';

export function larger(style: StyleProp<TextStyle>, { allowFontScaling, maxFontSizeMultiplier }: TextProps): StyleProp<TextStyle> {
  const by = allowFontScaling === false ? 1 : Math.min(PixelRatio.getFontScale(), maxFontSizeMultiplier || Infinity);
  if (by === 1) return style;
  const { fontSize = 14, lineHeight, ...rest } = StyleSheet.flatten(style) ?? {};
  return { ...rest, fontSize: fontSize * by, ...(lineHeight ? { lineHeight: lineHeight * by } : {}) };
}
