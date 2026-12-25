import * as Haptics from 'expo-haptics';
import { memo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Scene, SCENE } from '@/components/gallery/scene';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Springs } from '@/constants/motion';
import { Radii, Typography } from '@/constants/theme';
import { openAmong, tileOf } from '@/data/creations/browse';
import { said, type Item } from '@/data/creations/model';
import { useZoomFrom } from '@/hooks/use-zoom-from';
import { getLocale, t } from '@/i18n';

/** Under the picture: the name and one line of what there is to do. */
const WORDS = 8;
export const tileHeight = (w: number, fontScale: number) => Math.ceil(w * SCENE + WORDS + (Typography.bodyStrong.lineHeight + Typography.caption.lineHeight) * fontScale);

/** Opens a creation out of its picture, with the ones around it on either side. */
export function useOpenCreation(item: Item, place: string, among: readonly Item[]) {
  const { ref, open } = useZoomFrom(tileOf(place, item.id), Radii.xl, { web: true });
  return {
    ref,
    open: () => {
      void Haptics.selectionAsync().catch(() => {});
      openAmong({ place, items: among });
      void open('/gallery/[id]', { id: item.id, place });
    },
  };
}

/** One creation in a list: it shows itself, and says what it is called. */
export const Tile = memo(function Tile({ item, w, place, among }: { item: Item; w: number; place: string; among: readonly Item[] }) {
  const c = useTable();
  const { fontScale } = useWindowDimensions();
  const { ref, open } = useOpenCreation(item, place, among);
  const pressed = useSharedValue(0);
  const lies = useAnimatedStyle(() => ({ transform: [{ scale: 1 - 0.03 * pressed.value }] }));
  const about = said(item.about, getLocale());
  return (
    <Pressable
      onPress={open}
      onPressIn={() => pressed.set(withSpring(1, Springs.pop))}
      onPressOut={() => pressed.set(withSpring(0, Springs.pop))}
      accessibilityRole="button"
      accessibilityLabel={t('gallery.tile', { name: item.name, kind: t(`gallery.kind_${item.kind}`), by: item.by.name, about })}
      style={{ width: w, height: tileHeight(w, fontScale) }}
    >
      <Animated.View style={lies}>
        <View ref={ref} collapsable={false} style={styles.picture}>
          <Scene item={item} w={w} />
        </View>
      </Animated.View>
      <Text style={[Typography.bodyStrong, styles.name, { color: c.text }]} numberOfLines={1}>{item.name}</Text>
      <Text style={[Typography.caption, { color: c.soft }]} numberOfLines={1}>{about}</Text>
    </Pressable>
  );
});

/** The room of a tile that has not come yet. */
export function TileBone({ w }: { w: number }) {
  const c = useTable();
  const { fontScale } = useWindowDimensions();
  return (
    <View aria-hidden style={{ width: w, height: tileHeight(w, fontScale) }}>
      <View style={[styles.picture, { width: w, height: w * SCENE, backgroundColor: c.quiet }]} />
      <View style={[styles.bone, { width: w * 0.62, marginTop: WORDS + 5, backgroundColor: c.quiet }]} />
      <View style={[styles.bone, { width: w * 0.86, marginTop: 9, height: 9, backgroundColor: c.quiet }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { borderRadius: Radii.xl, overflow: 'hidden' },
  name: { marginTop: WORDS },
  bone: { height: 12, borderRadius: Radii.sm },
});
