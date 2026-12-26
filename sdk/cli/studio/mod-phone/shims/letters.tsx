import { forwardRef, useSyncExternalStore } from 'react';
import { StyleSheet, Text as PlainText, TextInput as PlainInput, type TextInputProps, type TextProps, type TextStyle } from 'react-native-web';
import { listen, read } from '../phone';

/**
 * React Native, and its words as large as the person likes them. A phone does that by itself to
 * everything that is written; a page does not, and then nobody would see here what is cut there.
 */
export * from 'react-native-web';

const lettersOf = () => read().look.letters;
function useSized(style: TextProps['style'], held?: number | null): TextProps['style'] {
  const letters = Math.min(useSyncExternalStore(listen, lettersOf), held || Infinity);
  const { fontSize, lineHeight } = StyleSheet.flatten(style) ?? ({} as TextStyle);
  if (letters === 1 || (!fontSize && !lineHeight)) return style;
  return [style, fontSize ? { fontSize: fontSize * letters } : null, lineHeight ? { lineHeight: lineHeight * letters } : null];
}
export const Text = forwardRef<unknown, TextProps>(function Text({ allowFontScaling = true, maxFontSizeMultiplier, ...props }, ref) {
  const style = useSized(props.style, allowFontScaling ? maxFontSizeMultiplier : 1);
  return <PlainText {...props} ref={ref as never} style={style} />;
});
export const TextInput = forwardRef<unknown, TextInputProps>(function TextInput({ allowFontScaling = true, maxFontSizeMultiplier, ...props }, ref) {
  const style = useSized(props.style, allowFontScaling ? maxFontSizeMultiplier : 1);
  return <PlainInput {...props} ref={ref as never} style={style} />;
});
