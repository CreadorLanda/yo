import Ionicons from '@expo/vector-icons/Ionicons';
import type { Ref } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { useEdge } from '@/components/gallery/edge';
import { useTable } from '@/components/play/table-theme';
import { Text, TextInput, type TextInputHandle } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { t } from '@/i18n';

type Icon = keyof typeof Ionicons.glyphMap;

export function BarButton({ icon, label, onPress, dot }: { icon: Icon; label: string; onPress: () => void; /** Something there waits for the person. */ dot?: boolean }) {
  const c = useTable();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.button, pressed && { backgroundColor: c.quiet }]} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={24} color={c.text} />
      {dot ? <View style={[styles.dot, { backgroundColor: c.main, borderColor: c.ground }]} /> : null}
    </Pressable>
  );
}

/** The search of the gallery, between the way out and what is on this phone. */
export function SearchBar({ ref, value, onChange, onBack, onMine, waiting }: {
  ref?: Ref<TextInputHandle>;
  value: string;
  onChange: (text: string) => void;
  onBack: () => void;
  onMine: () => void;
  /** Something installed waits for an answer. */
  waiting: boolean;
}) {
  const c = useTable();
  // The arrow and the pile hang out of the column by the room around them, so that they line up with it to the eye.
  const out = useEdge() - Spacing.lg;
  return (
    <View style={[styles.bar, { paddingHorizontal: Spacing.xs + out }]}>
      <BarButton icon="chevron-back" label={t('common.back')} onPress={onBack} />
      <View style={[styles.field, { backgroundColor: c.quiet }]}>
        <Ionicons name="search" size={18} color={c.soft} />
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChange}
          placeholder={t('gallery.search')}
          placeholderTextColor={c.soft}
          style={[Typography.body, styles.input, { color: c.text }]}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel={t('gallery.search')}
          maxLength={60}
        />
        {value ? (
          <Pressable onPress={() => onChange('')} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('gallery.search_clear')}>
            <Ionicons name="close-circle" size={19} color={c.soft} />
          </Pressable>
        ) : null}
      </View>
      <BarButton icon="albums-outline" label={t('gallery.mine')} onPress={onMine} dot={waiting} />
    </View>
  );
}

/** The bar of every other page of the gallery and of developer mode. */
export function TitleBar({ title, onBack, children }: { title?: string; onBack: () => void; children?: React.ReactNode }) {
  const c = useTable();
  return (
    <View style={styles.bar}>
      <BarButton icon="chevron-back" label={t('common.back')} onPress={onBack} />
      <Text style={[Typography.h3, styles.title, { color: c.text }]} numberOfLines={1} accessibilityRole="header">{title ?? ''}</Text>
      {children ?? <View style={styles.button} />}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingHorizontal: Spacing.xs, height: 56 },
  button: { width: Sizes.hitTarget, height: Sizes.hitTarget, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 8, right: 7, width: 11, height: 11, borderRadius: 6, borderWidth: 2 },
  field: { flex: 1, minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderRadius: Radii.pill, paddingHorizontal: Spacing.md },
  // A browser gives a field a width of its own, and it would push what is after it out of the bar.
  input: { flex: 1, minWidth: 0, paddingVertical: Platform.OS === 'web' ? 9 : 0, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
  title: { flex: 1, textAlign: 'center' },
});
