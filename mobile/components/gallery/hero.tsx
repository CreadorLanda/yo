import { ScrollView, StyleSheet, useWindowDimensions, View, Pressable } from 'react-native';

import { useEdge } from '@/components/gallery/edge';
import { MainPill } from '@/components/gallery/main-button';
import { Scene, SCENE } from '@/components/gallery/scene';
import { useOpenCreation } from '@/components/gallery/tile';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { said, type Item } from '@/data/creations/model';
import { getLocale, t } from '@/i18n';

const GAP = 12;

/** How large a card of the first row is: most of the glass, with the edge of the next one in sight and something under it. */
export function heroOf(width: number, height: number, one: boolean): { w: number; picture: number } {
  const w = Math.min(one ? width - Spacing.lg * 2 : width - Spacing.lg * 2 - 26, 400);
  return { w, picture: Math.round(Math.min(w * SCENE, Math.max(260, height * 0.5))) };
}

/** What the gallery shows first, one after the other. */
export function Hero({ items, place, width }: { items: readonly Item[]; place: string; width: number }) {
  const { height } = useWindowDimensions();
  const edge = useEdge();
  const size = heroOf(width, height, items.length === 1);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={size.w + GAP} decelerationRate="fast" contentContainerStyle={[styles.row, { paddingHorizontal: edge }]}>
      {items.map((it) => <Card key={it.id} item={it} place={place} among={items} {...size} />)}
    </ScrollView>
  );
}

function Card({ item, place, among, w, picture }: { item: Item; place: string; among: readonly Item[]; w: number; picture: number }) {
  const c = useTable();
  const { ref, open } = useOpenCreation(item, place, among);
  const about = said(item.about, getLocale());
  // The button is beside what opens the page and not in it: one inside the other is out of a screen reader's reach.
  return (
    <View style={[styles.card, { width: w, backgroundColor: c.tile }]}>
      <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={t('gallery.tile', { name: item.name, kind: t(`gallery.kind_${item.kind}`), by: item.by.name, about })} style={({ pressed }) => pressed && styles.pressed}>
        <View ref={ref} collapsable={false} style={styles.picture}>
          <Scene item={item} w={w} h={picture} />
        </View>
        <View style={styles.words}>
          <Text style={[Typography.h2, { color: c.text }]} numberOfLines={1}>{item.name}</Text>
          <Text style={[Typography.callout, { color: c.soft }]} numberOfLines={2}>{about}</Text>
        </View>
      </Pressable>
      <View style={styles.foot}>
        <Text style={[Typography.caption, styles.by, { color: c.soft }]} numberOfLines={1}>{t('gallery.by', { name: item.by.name })}</Text>
        <MainPill item={item} spot={{ place, id: item.id }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: GAP },
  card: { borderRadius: Radii.xxl, overflow: 'hidden' },
  picture: { borderRadius: Radii.xxl, overflow: 'hidden' },
  words: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.md + 2, gap: 2 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.lg },
  by: { flex: 1 },
  pressed: { opacity: 0.94 },
});
