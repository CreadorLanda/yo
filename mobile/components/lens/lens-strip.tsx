import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { memo, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { useGalleryDoor } from '@/data/creations/gallery';
import { said } from '@/data/creations/model';
import { BARE, NO_FILTER, type Look, type Wear } from '@/data/lens/look';
import { useLooks } from '@/data/lens/wardrobe';
import { TILE, useTiles } from '@/hooks/use-tiles';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

type Cell = { kind: 'none' } | { kind: 'look'; look: Look } | { kind: 'make' } | { kind: 'more' };

const RING = 3;
const CELL = TILE.width + 2 * RING;
const GAP = Spacing.sm;

/**
 * The filters, each on the picture it would go on. Choosing from a word or from a
 * coloured square means guessing how it falls on a face, and the guess is usually
 * wrong. Ours come first, then those that somebody brought from the gallery, and
 * at the end a way to make one, and a way to find more where there is a gallery
 * and this person may go in.
 */
export function LensStrip({
  still,
  wear,
  onChange,
  onControls,
  ground = 'stage',
  doors = true,
}: {
  /** A picture of what the filter would go on. Null while there is none. */
  still: string | null;
  wear: Wear;
  onChange: (wear: Wear) => void;
  /** Opens the sliders of the one that is on: a hold does it, and so does touching it again. */
  onControls: () => void;
  /** Over the camera and its editors, or over a page of the app. */
  ground?: 'stage' | 'page';
  /** Whether it ends with the ways to make one and to find more. Not over a page that would stay in front of where they lead. */
  doors?: boolean;
}) {
  const { colors } = useTheme();
  const looks = useLooks();
  const tiles = useTiles(still, looks, wear.id);
  const lang = getLocale();
  const gallery = useGalleryDoor();
  const list = useRef<FlatList<Cell>>(null);
  const [wide, setWide] = useState(0);
  const cells: Cell[] = [{ kind: 'none' }, ...looks.map((look): Cell => ({ kind: 'look', look })), ...(doors ? [{ kind: 'make' } as const] : []), ...(doors && gallery ? [{ kind: 'more' } as const] : [])];
  const at = wear.id === NO_FILTER ? 0 : 1 + looks.findIndex((l) => l.id === wear.id);
  const ink = ground === 'stage' ? CameraColors.onStage : colors.text;
  const soft = ground === 'stage' ? CameraColors.onStageMuted : colors.textSecondary;

  // A swipe on the viewfinder changes it too, and the row goes along.
  useEffect(() => {
    if (at >= 0 && wide) list.current?.scrollToOffset({ offset: Math.max(0, Spacing.lg + (CELL + GAP) * at + CELL / 2 - wide / 2), animated: true });
  }, [at, wide]);

  const touch = useStableCallback((cell: Cell, held: boolean) => {
    void Haptics.selectionAsync().catch(() => {});
    if (cell.kind === 'make' || cell.kind === 'more') {
      router.push((cell.kind === 'make' ? '/filter/new' : { pathname: '/gallery', params: { kind: 'filter' } }) as Href);
      return;
    }
    const id = cell.kind === 'look' ? cell.look.id : NO_FILTER;
    if (id === NO_FILTER) return onChange(BARE);
    if (id !== wear.id) onChange({ id, controls: [], seed: wear.seed || Math.random() });
    if (held || id === wear.id) onControls();
  });

  return (
    <FlatList
      ref={list}
      data={cells}
      horizontal
      style={styles.list}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      keyExtractor={(c) => (c.kind === 'look' ? c.look.id : c.kind)}
      contentContainerStyle={styles.row}
      getItemLayout={(_, index) => ({ length: CELL + GAP, offset: Spacing.lg + (CELL + GAP) * index, index })}
      onLayout={(e) => setWide(e.nativeEvent.layout.width)}
      initialNumToRender={8}
      windowSize={5}
      extraData={[wear.id, tiles, lang, colors]}
      renderItem={({ item, index }) => {
        const on = index === at;
        const name = nameOf(item, lang);
        return (
          <Tile
            cell={item}
            name={name}
            uri={item.kind === 'look' ? tiles[item.look.id] : item.kind === 'none' ? (tiles[NO_FILTER] ?? still ?? undefined) : undefined}
            on={on}
            ring={colors.primary}
            ink={on ? ink : soft}
            ground={ground === 'stage' ? CameraColors.controlActive : colors.surfaceMuted}
            glyph={ink}
            onTouch={touch}
          />
        );
      }}
    />
  );
}

function nameOf(cell: Cell, lang: string): string {
  if (cell.kind === 'look') return said(cell.look.name, lang);
  return t(cell.kind === 'none' ? 'lens.none' : cell.kind === 'make' ? 'lens.make' : 'lens.more');
}

const Tile = memo(function Tile({
  cell,
  name,
  uri,
  on,
  ring,
  ink,
  ground,
  glyph,
  onTouch,
}: {
  cell: Cell;
  name: string;
  uri?: string;
  on: boolean;
  ring: string;
  ink: string;
  ground: string;
  glyph: string;
  onTouch: (cell: Cell, held: boolean) => void;
}) {
  const by = cell.kind === 'look' ? cell.look.by : undefined;
  const way = cell.kind === 'make' || cell.kind === 'more';
  return (
    <Pressable
      onPress={() => onTouch(cell, false)}
      onLongPress={cell.kind === 'look' ? () => onTouch(cell, true) : undefined}
      delayLongPress={260}
      style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
      accessibilityRole={way ? 'button' : 'radio'}
      accessibilityState={way ? undefined : { checked: on }}
      accessibilityLabel={by ? t('lens.of', { name, by: by.name }) : name}
      accessibilityHint={on && cell.kind === 'look' ? t('lens.controls_hint') : undefined}
    >
      <View style={[styles.ring, { borderColor: on ? ring : 'transparent' }]}>
        <View style={[styles.picture, { backgroundColor: ground }]}>
          {uri ? <Image source={uri} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} accessible={false} /> : null}
          {way ? <Ionicons name={cell.kind === 'make' ? 'add' : 'sparkles-outline'} size={24} color={glyph} /> : null}
          {on && cell.kind === 'look' ? (
            <View style={styles.options}>
              <Ionicons name="options" size={13} color={CameraColors.onStage} />
            </View>
          ) : null}
        </View>
      </View>
      <Text style={[styles.name, { color: ink }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {name}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  // As tall as what is in it, wherever it is put.
  list: { flexGrow: 0, flexShrink: 0 },
  row: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.xs },
  cell: { width: CELL, marginRight: GAP, alignItems: 'center', gap: Spacing.xs },
  pressed: { opacity: 0.75, transform: [{ scale: 0.97 }] },
  ring: { width: CELL, height: TILE.height + 2 * RING, borderRadius: Radii.lg + RING, borderWidth: 2, padding: RING - 2 },
  picture: { flex: 1, borderRadius: Radii.lg, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  options: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.scrim,
  },
  name: { ...Typography.micro, maxWidth: CELL + GAP },
});
