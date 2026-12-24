import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { ClothGround } from '@/components/play/cloth-ground';
import { FOLD_WORDS } from '@/components/play/drawings/arrange';
import { StillArt } from '@/components/play/game-art';
import { GameName } from '@/components/play/game-name';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { MAKA } from '@/data/play-model';
import type { ClothId } from '@/data/play-theme';

/**
 * A fold of the games list on its own, lying still: the cloth, the game's name,
 * a line under it and its pieces. `half` is one of two side by side; `long` is
 * for a line about people, which reaches further than what the game is; `tall`
 * is the least height that shows the pieces, dropped when there are none.
 */
export function GamePatch({ game, line, size = 40, half, long, tall, style }: {
  game: ClothId;
  line?: string;
  size?: number;
  half?: boolean;
  long?: boolean;
  tall?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const cloth = useTable().cloth[game];
  const { fontScale } = useWindowDimensions();
  const [box, setBox] = useState({ w: 0, h: 0 });
  const left = half ? Spacing.lg : Spacing.xl - Spacing.xs;
  const words = FOLD_WORDS * fontScale;
  // Where the type leaves the pieces no room, the words have it all.
  const art = box.w > 0 && (half ? fontScale <= 1.3 : box.w - left - words > 80);
  // Half a fold gives its corner to the pieces and the rest to the words.
  const share = !half || box.w >= 260 ? 1 : box.w < 160 ? 0.62 : 0.72;
  return (
    <View
      style={[styles.patch, (art || !box.w) && { minHeight: tall }, style]}
      onLayout={(e) => setBox({ w: Math.round(e.nativeEvent.layout.width), h: Math.round(e.nativeEvent.layout.height) })}
    >
      <ClothGround cloth={cloth} />
      {art ? (
        <View style={[styles.art, { width: box.w * share, height: box.h * share }]}>
          <StillArt game={game} w={box.w * share} h={box.h * share} words={game === MAKA ? words + (long ? 38 : 12) : words} />
        </View>
      ) : null}
      <View style={[styles.words, { paddingLeft: left }, art && !half ? { width: left + Math.max(words, box.w * 0.45) } : { paddingRight: half ? Spacing.sm : left }]}>
        <View style={half && game === 'connect4' ? { maxWidth: 104 * fontScale } : null}>
          <GameName id={game} size={half && box.w ? Math.min(size, box.w * 0.19) : size} color={cloth.ink} room={box.w ? box.w - left - Spacing.sm : undefined} />
        </View>
        {line ? <Text style={[Typography.callout, styles.line, { color: cloth.ink }]}>{line}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  patch: { overflow: 'hidden' },
  art: { position: 'absolute', right: 0, bottom: 0 },
  words: { paddingTop: Spacing.xl, paddingBottom: Spacing.md },
  line: { marginTop: Spacing.xs },
});
