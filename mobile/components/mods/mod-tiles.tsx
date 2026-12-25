import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { OneByOne } from '@/components/chat/menu-motion';
import { glyph } from '@/components/mods/glyph';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { openScreenOf, pressButton, type Offering } from '@/data/mods/crew';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/** What the mods of this phone put in the "+" of a chat: their buttons and their pages, and the way to more. */
export function ModTiles({ mods, from, shown }: { mods: readonly Offering[]; from: number; shown: boolean }) {
  const { colors } = useTheme();
  const lang = getLocale() === 'pt' ? 'pt' : 'en';
  const tiles = mods.flatMap(({ id, name, icon, offers }) => [
    ...offers.buttons.map((b) => ({ key: `${id} ${b.id}`, label: b.label?.[lang] ?? name, by: name, glyph: glyph(b.icon), icon, press: () => void pressButton(id, b.id) })),
    ...offers.screens.map((s) => ({ key: `${id} page ${s.id}`, label: s.title[lang], by: name, glyph: glyph(s.icon), icon, press: () => openScreenOf(id, s.id, s.title[lang]) })),
  ]);
  if (!tiles.length) return null;
  const tile = (key: string, at: number, label: string, says: string, press: () => void, art: ReactNode) => (
    <OneByOne key={key} at={from + at} when={shown}>
      <Pressable onPress={press} style={({ pressed }) => [styles.tile, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={says}>
        <View style={[styles.square, { backgroundColor: colors.surfaceMuted }]}>{art}</View>
        <Text style={[styles.name, { color: colors.textSecondary }]} numberOfLines={1}>{label}</Text>
      </Pressable>
    </OneByOne>
  );
  return (
    <>
      <Text style={[styles.title, { color: colors.textSecondary }]}>{t('mods.in_chat')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {tiles.map((it, i) =>
          tile(it.key, i, it.label, it.label === it.by ? it.label : `${it.label}, ${it.by}`, it.press,
            it.glyph ? <Ionicons name={it.glyph} size={26} color={colors.text} />
            : it.icon ? <Image source={{ uri: it.icon }} style={styles.icon} contentFit="cover" />
            : <Ionicons name="extension-puzzle-outline" size={26} color={colors.text} />),
        )}
        {tile('more', tiles.length, t('mods.more'), t('mods.more'), () => router.push('/gallery?kind=mod' as never), <Ionicons name="add" size={26} color={colors.textSecondary} />)}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  title: { ...Typography.label, paddingHorizontal: Spacing.lg, marginTop: Spacing.sm, marginBottom: Spacing.sm },
  row: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.sm },
  tile: { width: 76, alignItems: 'center', gap: Spacing.xs },
  pressed: { opacity: 0.7, transform: [{ scale: 0.94 }] },
  square: { width: 56, height: 56, borderRadius: Radii.xl, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  icon: { width: 56, height: 56 },
  name: { ...Typography.caption, textAlign: 'center' },
});
