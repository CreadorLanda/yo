import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, type StyleProp, type TextStyle } from 'react-native';

import { Text } from '@/components/ui/text';
import type { PreviewIcon } from '@/data/message-preview';

/**
 * One line that stands for a message: its icon, when it is not plain text,
 * then its words. The icon takes the colour and size of the text it opens, so
 * a row reads as one thing in every theme.
 */
export function PreviewLine({
  icon,
  text,
  style,
  numberOfLines,
}: {
  icon?: PreviewIcon;
  text: string;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) {
  const flat = StyleSheet.flatten(style) ?? {};
  return (
    <Text style={style} numberOfLines={numberOfLines} accessibilityLabel={text}>
      {icon ? <Ionicons name={icon} size={flat.fontSize ?? 15} color={flat.color} /> : null}
      {icon ? '  ' : null}
      {text}
    </Text>
  );
}
