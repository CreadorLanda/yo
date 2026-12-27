import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTable } from '@/components/play/table-theme';
import { CoverPiece } from '@/components/web-games/cover';
import { aboutOf, tileSpot } from '@/components/web-games/shelf';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { COVER_CUT, type WebGame } from '@/data/web-games/model';
import { openWith } from '@/data/web-games/store';
import { useSize } from '@/hooks/use-size';
import { useZoomFrom } from '@/hooks/use-zoom-from';

/** A web game among the others of the Games screen: a tile as theirs, with its cover where they have their pieces. */
export function WebPoster({ game, height, style }: { game: WebGame; height: number; style?: StyleProp<ViewStyle> }) {
  const c = useTable();
  const { size: { w }, ref, onLayout } = useSize();
  const door = useZoomFrom(tileSpot(game.id), Radii.xl, { web: true });
  const about = aboutOf(game);
  return (
    <View style={style} ref={ref} onLayout={onLayout}>
      <Pressable
        onPress={() => {
          openWith(game.id);
          void door.open('/games/web/[id]', { id: game.id, at: tileSpot(game.id) });
        }}
        accessibilityRole="button"
        accessibilityLabel={`${game.name}. ${about}`}
        style={({ pressed }) => [styles.tile, { minHeight: height, backgroundColor: c.tile }, pressed && styles.pressed, Platform.OS === 'web' ? ({ outlineColor: c.text, outlineOffset: -6 } as object) : null]}
      >
        <View ref={door.ref} collapsable={false} style={styles.window}>
          {w > 0 ? <CoverPiece game={game} line={game.line} w={w} h={Math.round(height * PICTURE)} cut={COVER_CUT} /> : <View style={{ height: Math.round(height * PICTURE) }} />}
        </View>
        <View style={styles.words}>
          <Text style={[Typography.h3, styles.middle, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{game.name}</Text>
          <Text style={[Typography.caption, styles.middle, { color: c.soft }]} numberOfLines={2}>{about}</Text>
        </View>
      </Pressable>
    </View>
  );
}

/** Of the tile. The rest holds a name and two lines. */
const PICTURE = 0.56;

const styles = StyleSheet.create({
  tile: { borderRadius: Radii.xl, overflow: 'hidden' },
  window: { overflow: 'hidden' },
  words: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: Spacing.sm, paddingVertical: Spacing.xs },
  middle: { textAlign: 'center' },
  pressed: { opacity: 0.9 },
});
