import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AnimatedWallpaper } from '@/components/chat/animated-wallpaper';
import { useTheme } from '@/hooks/use-theme';

/** What is behind a conversation: the theme's colour, its photo, its movement. */
export function ChatWallpaper() {
  const { colors, chat: chrome, layout, isDark } = useTheme();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: chrome.wallpaper || colors.surfaceMuted }]}>
      {chrome.wallpaperImage ? (
        <Image
          source={{ uri: chrome.wallpaperImage }}
          style={StyleSheet.absoluteFillObject}
          contentFit="cover"
          blurRadius={layout.wallpaperBlur ? 12 : 0}
        />
      ) : null}
      {/* Over the photo, under the dim: the movement is part of the
          wallpaper, so it gets darkened along with it. `info` is the
          second hue on purpose — it is a token a pack can set, which is
          the only handle a theme author has on what the aurora does. */}
      <AnimatedWallpaper
        animation={layout.wallpaperAnimation}
        tint={colors.primary}
        accent={colors.info}
        base={chrome.wallpaper || colors.surfaceMuted}
        dark={isDark}
      />
      {chrome.wallpaperImage || layout.wallpaperDim > 0 ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFillObject,
            {
              backgroundColor: `rgba(0,0,0,${
                chrome.wallpaperImage ? layout.wallpaperDim / 100 : 0
              })`,
            },
          ]}
        />
      ) : null}
    </View>
  );
}
