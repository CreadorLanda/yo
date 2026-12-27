import glyphs from '@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json';
import { Text, type TextProps } from 'react-native';

type Name = keyof typeof glyphs;
/** The icons of the app, from the font that lies beside the page. */
export default function Ionicons({ name, size = 24, color, style, ...rest }: TextProps & { name: Name; size?: number; color?: string }) {
  return (
    <Text {...rest} selectable={false} style={[{ fontFamily: 'ionicons', fontSize: size, lineHeight: size, color, fontWeight: '400' }, style]}>
      {String.fromCodePoint(glyphs[name] ?? 0x20)}
    </Text>
  );
}
Ionicons.glyphMap = glyphs;
