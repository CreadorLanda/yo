import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { FlatList, SheetModal } from '@/components/ui/sheet';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { commonCountries, countryName, flagOf, searchCountries, type Country } from '@/data/countries';
import { homeCountry } from '@/data/home-country';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

type Row = { key: string; title: string } | { key: string; country: Country };

/** Choose the country of a phone number: every one there is, by name or by code. */
export function CountrySheet({
  visible,
  chosen,
  onChoose,
  onClose,
  onGone,
}: {
  visible: boolean;
  /** The two letters of the country in force. */
  chosen: string;
  onChoose: (iso: string) => void;
  onClose: () => void;
  /** It has left the screen. */
  onGone?: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const locale = getLocale();
  const [query, setQuery] = useState('');

  const rows = useMemo<Row[]>(() => {
    if (!visible) return [];
    const all = searchCountries(query, locale).map((country) => ({ key: country.iso, country }));
    if (query.trim()) return all;
    return [
      { key: 'common', title: t('countries.common') },
      // The same country is also in its place in the whole list.
      ...commonCountries(chosen, homeCountry()).map((country) => ({ key: `common-${country.iso}`, country })),
      { key: 'all', title: t('countries.all') },
      ...all,
    ];
  }, [visible, query, locale, chosen]);

  return (
    <SheetModal
      visible={visible}
      onRequestClose={onClose}
      onGone={() => {
        setQuery('');
        onGone?.();
      }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.bottom}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
        <View style={styles.sheet}>
          <SheetGlass color={colors.surface} />
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
            {t('countries.title')}
          </Text>
          <View style={[styles.search, { backgroundColor: colors.surfaceMuted }]}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={t('countries.search')}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('countries.search')}
              style={[styles.searchInput, { color: colors.text }]}
            />
          </View>
          <FlatList
            data={rows}
            keyExtractor={(r) => r.key}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={DRAG_AWAY}
            initialNumToRender={16}
            style={styles.list}
            contentContainerStyle={{ paddingBottom: Spacing.lg + insets.bottom }}
            ListEmptyComponent={
              <Text style={[styles.empty, { color: colors.textMuted }]}>{t('countries.none')}</Text>
            }
            renderItem={({ item }) => {
              if ('title' in item) {
                return (
                  <Text style={[styles.section, { color: colors.textSecondary }]} accessibilityRole="header">
                    {item.title}
                  </Text>
                );
              }
              const { country } = item;
              const on = country.iso === chosen;
              const name = countryName(country, locale);
              return (
                <Pressable
                  onPress={() => onChoose(country.iso)}
                  style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
                  accessibilityRole="button"
                  accessibilityLabel={`${name}, +${country.dial}`}
                  accessibilityState={{ selected: on }}
                >
                  <Text style={styles.flag}>{flagOf(country.iso)}</Text>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
                    {name}
                  </Text>
                  <Text style={[styles.code, { color: colors.textSecondary }]}>+{country.dial}</Text>
                  <View style={styles.tick}>
                    {on ? <Ionicons name="checkmark" size={20} color={colors.primary} /> : null}
                  </View>
                </Pressable>
              );
            }}
          />
        </View>
      </KeyboardAvoidingView>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  bottom: { flex: 1, justifyContent: 'flex-end' },
  // As tall whatever is searched for: it must not jump with each letter.
  sheet: {
    height: '88%',
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    paddingTop: Spacing.sm,
    gap: Spacing.md,
    overflow: 'hidden',
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center' },
  title: { ...Typography.h3, paddingHorizontal: Spacing.lg },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: Sizes.hitTarget,
    marginHorizontal: Spacing.lg,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
  },
  searchInput: { flex: 1, ...Typography.body, paddingVertical: Spacing.sm },
  list: { flex: 1 },
  section: {
    ...Typography.caption,
    textTransform: 'uppercase',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: Sizes.control,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xs,
  },
  flag: { fontSize: 24, lineHeight: 30 },
  name: { ...Typography.body, flex: 1 },
  code: { ...Typography.callout },
  tick: { width: 20 },
  empty: { ...Typography.body, textAlign: 'center', paddingTop: Spacing.xl },
});
