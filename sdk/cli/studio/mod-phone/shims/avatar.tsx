import { View, Text } from 'react-native';

import { PersonColors } from '@/constants/theme';
import { useTheme } from './theme';

/** Somebody's face: the picture that the Studio gave them, or the letter of their name. */
export function Avatar({ uri, username = '', size = 48 }: { uri?: string | null; id?: string; username?: string; size?: number }) {
  const { isDark } = useTheme();
  if (uri) return <img src={uri} alt="" width={size} height={size} style={{ borderRadius: size / 2, display: 'block', objectFit: 'cover' }} />;
  const colors = PersonColors[isDark ? 'dark' : 'light'];
  let sum = 0;
  for (const c of username) sum = (sum * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors[sum % colors.length], alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: size * 0.44 }}>{username.slice(0, 1).toUpperCase()}</Text>
    </View>
  );
}
