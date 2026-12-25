import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Thread } from '@/components/web-games/thread';
import { useTable } from '@/components/play/table-theme';
import { COVER_SHAPE, coverFor, type Line, type WebGame } from '@/data/web-games/model';
import { useTheme } from '@/hooks/use-theme';

/** The picture of a game in the colour of the theme in force. */
export function useCover(game: WebGame): string {
  const { colors, isDark } = useTheme();
  return coverFor(game, colors.primary, isDark);
}

/**
 * A piece of the cover of a game, all of its width and from `cut` of its height
 * down, with the thread of what was done in it.
 */
export function CoverPiece({ game, line, w, h, cut, draws, style, children }: {
  game: WebGame;
  line?: Line;
  w: number;
  h: number;
  cut: number;
  draws?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}) {
  const c = useTable();
  const uri = useCover(game);
  const tall = w / COVER_SHAPE;
  const top = tall * cut;
  return (
    <View style={[styles.piece, { width: w, height: h, backgroundColor: c.quiet }, style]}>
      <Image source={uri} style={{ position: 'absolute', left: 0, top: -top, width: w, height: tall }} contentFit="cover" cachePolicy="memory-disk" transition={140} accessible={false} />
      {line ? <Thread line={line} w={w} h={tall} top={top} draws={draws} /> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ piece: { overflow: 'hidden' } });
