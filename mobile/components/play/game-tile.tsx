import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

import { StillArt } from '@/components/play/game-art';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { foldNameKey } from '@/data/play-list';
import type { GameKind } from '@/data/play-theme';
import { useSize } from '@/hooks/use-size';
import { t } from '@/i18n';

/** Above the pieces, between them and the words, and under the words. */
const PAD = { top: 14, between: 8, bottom: 12 };
/** Pieces larger than this shout. */
const ART_MOST = 108;
/** Beside its words, with large type, a game's pieces have a column of this. */
export const ART_BESIDE = 84;

/** How tall the pieces can be in a tile `height` tall, over a name and `lines` of text. */
export function artHeight(height: number, lines: number, fontScale: number): number {
  const words = (Typography.h3.lineHeight + lines * Typography.caption.lineHeight) * fontScale;
  return Math.max(0, Math.min(ART_MOST, Math.floor(height - PAD.top - PAD.between - PAD.bottom - words)));
}

/** What a game is called and what is going on in it, in the theme's own letter. */
export function TileWords({ id, line, strong, lines = 1, across, lead }: {
  id: GameKind;
  line?: string;
  /** Someone is at it: the line counts. */
  strong?: boolean;
  lines?: number;
  /** Beside the pieces instead of under them. */
  across?: boolean;
  /** Before the line: who is there. */
  lead?: ReactNode;
}) {
  const c = useTable();
  return (
    <View style={across ? styles.beside : styles.under}>
      <Text style={[Typography.h3, !across && styles.middle, { color: c.text }]} numberOfLines={across ? 2 : 1} adjustsFontSizeToFit={!across} minimumFontScale={0.75}>
        {t(foldNameKey(id))}
      </Text>
      {line ? (
        <View style={[styles.second, !across && styles.centre]}>
          {lead}
          <Text style={[Typography.caption, styles.line, !across && !lead && styles.middle, strong && styles.strong, { color: strong ? c.text : c.soft }]} numberOfLines={across ? undefined : lines}>
            {line}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * A game lying still: its pieces, its name and a line. On a tile of its own,
 * or `bare`, at the head of a sheet or of a table's door.
 */
export function GameTile({ game, line, height, bare, style }: { game: GameKind; line?: string; height: number; bare?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useTable();
  const { fontScale } = useWindowDimensions();
  const { size: { w }, ref, onLayout } = useSize();
  const art = artHeight(height, bare ? 0 : 1, 1);
  return (
    <View style={[styles.tile, { minHeight: height }, bare ? null : { backgroundColor: c.tile }, style]} ref={ref} onLayout={onLayout}>
      <View style={[styles.art, { height: art }]}>{w > 0 ? <StillArt game={game} w={Math.min(Math.round(w) - Spacing.xl, art * 1.8)} h={art} /> : null}</View>
      <TileWords id={game} line={line} lines={bare || fontScale > 1 ? 3 : 1} />
    </View>
  );
}

export const tileStyles = StyleSheet.create({
  tile: { borderRadius: Radii.xl, overflow: 'hidden', paddingTop: PAD.top, paddingBottom: PAD.bottom },
  art: { alignItems: 'center', justifyContent: 'center', marginBottom: PAD.between },
});

const styles = StyleSheet.create({
  ...tileStyles,
  tile: { borderRadius: Radii.xl, overflow: 'hidden', paddingTop: PAD.top, paddingBottom: PAD.bottom, justifyContent: 'center' },
  art: { alignItems: 'center', justifyContent: 'center', marginBottom: PAD.between },
  under: { paddingHorizontal: Spacing.sm },
  beside: { flex: 1, justifyContent: 'center', paddingRight: Spacing.md },
  middle: { textAlign: 'center' },
  second: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  centre: { justifyContent: 'center' },
  line: { flexShrink: 1 },
  strong: { fontWeight: '600' },
});
