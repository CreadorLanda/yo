import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/ui/avatar';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { FlatList, SheetModal } from '@/components/ui/sheet';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { useRivalAsked, type Rival } from '@/data/opponent';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** From here on they are looked for by name. */
const MANY = 8;

/** Against whom, at a game for two (data/opponent). Once, over everything. */
export function RivalSheet() {
  const asked = useRivalAsked();
  return asked ? <Sheet key={asked.rivals.map((r) => r.id).join()} rivals={asked.rivals} answer={asked.answer} /> : null;
}

function Sheet({ rivals, answer }: { rivals: readonly Rival[]; answer: (ids: string[] | null) => void }) {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const [words, setWords] = useState('');
  const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const shown = words.trim() ? rivals.filter((r) => plain(r.name).includes(plain(words.trim()))) : rivals;
  const row = [styles.row, { borderTopColor: colors.divider }];
  return (
    <SheetModal visible onRequestClose={() => answer(null)}>
      <Pressable style={styles.backdrop} onPress={() => answer(null)} accessibilityLabel={t('common.close')}>
        <Pressable style={[styles.sheet, { paddingBottom: bottom + Spacing.md }]} onPress={(e) => e.stopPropagation()}>
          <SheetGlass color={colors.surface} />
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">{t('play.rival_title')}</Text>
          {rivals.length > MANY ? (
            <TextInput
              value={words}
              onChangeText={setWords}
              placeholder={t('common.search')}
              placeholderTextColor={colors.textMuted}
              style={[styles.search, { color: colors.text, backgroundColor: colors.surfaceMuted }]}
            />
          ) : null}
          <FlatList
            data={shown}
            keyExtractor={(r) => r.id}
            keyboardShouldPersistTaps="handled"
            style={styles.list}
            renderItem={({ item }) => (
              <Pressable onPress={() => answer([item.id])} style={({ pressed }) => [row, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={t('play.rival_with', { name: item.name })}>
                <Avatar uri={item.avatar} id={item.id} size={42} />
                <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Pressable>
            )}
          />
          <Pressable onPress={() => answer([])} style={({ pressed }) => [row, pressed && styles.pressed]} accessibilityRole="button">
            <View style={[styles.any, { backgroundColor: colors.surfaceMuted }]}>
              <Ionicons name="flash-outline" size={20} color={colors.primary} />
            </View>
            <Text style={[styles.name, { color: colors.text }]}>{t('play.rival_any')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 560, maxHeight: '78%', borderTopLeftRadius: Radii.xl, borderTopRightRadius: Radii.xl, overflow: 'hidden', paddingTop: Spacing.lg },
  title: { ...Typography.h3, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.md },
  search: { ...Typography.body, minHeight: Sizes.hitTarget, borderRadius: Radii.lg, paddingHorizontal: Spacing.md, marginHorizontal: Spacing.lg, marginBottom: Spacing.sm },
  list: { flexGrow: 0, flexShrink: 1 },
  row: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, borderTopWidth: StyleSheet.hairlineWidth },
  name: { ...Typography.body, flex: 1 },
  any: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
});
