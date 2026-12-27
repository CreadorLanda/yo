import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from '@react-navigation/native';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ModSurface } from '@/components/mods/surface';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { dropSurface, useSurfaces } from '@/data/mods/crew';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * A page that a mod opened (data/mods/crew.ts keeps what is on it). The bar above it is
 * the app's: it says whose page this is, and is always the way out.
 */
export default function ModPage() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { colors } = useTheme();
  const focused = useIsFocused();
  const now = useSurfaces().find((s) => String(s.key) === key);
  const [it] = useState(now);
  const gone = !now;
  // The mod closed it, or it was opened by an address that means nothing any more.
  useEffect(() => {
    if (gone && router.canGoBack()) router.back();
    else if (gone) router.replace('/');
  }, [gone]);
  useEffect(() => () => {
    if (it) dropSurface(it);
  }, [it]);
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScreenBackdrop />
      <View style={[styles.head, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => (it && !gone ? dropSurface(it) : router.back())} style={({ pressed }) => [styles.hit, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={styles.names}>
          <Text style={[Typography.h3, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">{it?.title ?? it?.name}</Text>
          {it?.title ? <Text style={[Typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>{t('mods.via', { name: it.name })}</Text> : null}
        </View>
        <Pressable onPress={() => it && router.push(`/gallery/mine/${it.mod}` as never)} style={({ pressed }) => [styles.hit, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t('mods.about', { name: it?.name ?? '' })}>
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
        </Pressable>
      </View>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        {it ? <ModSurface mod={it.mod} name={it.name} what={it.what} still={!focused} style={styles.page} coming={<View style={styles.coming}><ActivityIndicator color={colors.primary} /></View>} /> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: Sizes.control, paddingHorizontal: Spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  hit: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  names: { flex: 1, alignItems: 'center' },
  page: { flex: 1 },
  coming: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
