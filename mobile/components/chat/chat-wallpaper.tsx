import { Image } from 'expo-image';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { AnimatedWallpaper } from '@/components/chat/animated-wallpaper';
import { useChatPrefs } from '@/data/chat-prefs';
import type { ChatChrome, ThemeLayout } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';

/**
 * The theme as one chat wears it: the wallpaper chosen for that chat takes the
 * place of the theme's. The photo too: a colour that was chosen is not under it.
 */
export function useChatWears(chatId?: string): { chrome: ChatChrome; layout: ThemeLayout } {
  const { chat, layout } = useTheme();
  const { wallpaper } = useChatPrefs(chatId);
  return useMemo(
    () =>
      wallpaper
        ? {
            chrome: { ...chat, wallpaper: wallpaper.color ?? chat.wallpaper, wallpaperImage: wallpaper.imageUri ?? '' },
            layout: { ...layout, wallpaperDim: wallpaper.dim, wallpaperBlur: wallpaper.blur, wallpaperAnimation: wallpaper.animation },
          }
        : { chrome: chat, layout },
    [wallpaper, chat, layout],
  );
}

/** What is behind a conversation: its colour, its photo, its movement. Those of the theme, unless `chatId` has others. */
export function ChatWallpaper({ chatId }: { chatId?: string }) {
  const { colors, isDark } = useTheme();
  const { chrome, layout } = useChatWears(chatId);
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
