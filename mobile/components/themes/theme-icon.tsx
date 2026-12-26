import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

/** The icon of a theme, drawn from it: its paper, and one bubble of each side. Square to its corners, which are cut where it is shown. */
export function ThemeIcon({ size }: { size: number }) {
  const { chat, layout } = useTheme('light');
  const round = { square: 0.07, rounded: 0.16, tail: 0.16, pill: 0.3 }[layout.bubbleShape] ?? 0.16;
  const bubble = (mine: boolean) => {
    const right = mine === (layout.myBubbleSide === 'right');
    return { [right ? 'right' : 'left']: size * 0.13, backgroundColor: mine ? chat.bubbleMine : chat.bubbleTheirs, borderRadius: size * round, [right ? 'borderBottomRightRadius' : 'borderBottomLeftRadius']: size * 0.04 };
  };
  return (
    <View style={{ width: size, height: size, backgroundColor: chat.wallpaper, overflow: 'hidden' }}>
      {chat.wallpaperImage ? <Image source={chat.wallpaperImage} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
      <View style={[styles.bubble, { top: size * 0.17, width: size * 0.56, height: size * 0.29 }, bubble(false)]} />
      <View style={[styles.bubble, { top: size * 0.54, width: size * 0.56, height: size * 0.29 }, bubble(true)]} />
    </View>
  );
}

const styles = StyleSheet.create({ bubble: { position: 'absolute' } });
