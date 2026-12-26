import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BotRow } from '@/components/bots/bot-row';
import { EmptyState } from '@/components/ui/empty-state';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { listBotDirectory, type BotCategory, type BotEntryDTO } from '@/data/api/bots';
import { BOT_CATEGORIES, CATEGORY_ICONS } from '@/data/bot-directory';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const PAGE = 30;

/** Discover → Bots (#327): the verified bots, by category or by search. */
export default function BotDirectoryScreen() {
  const { colors, card } = useTheme();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<BotCategory | null>(null);
  const [bots, setBots] = useState<BotEntryDTO[] | null>(null);
  const [failed, setFailed] = useState(false);
  const more = useRef(false);
  // Each search has a number, so a slow answer never lands on a newer one.
  const run = useRef(0);

  const load = useCallback(
    async (offset: number) => {
      const mine = offset === 0 ? ++run.current : run.current;
      try {
        const page = await listBotDirectory({ q: query.trim(), category: category ?? undefined, limit: PAGE, offset });
        if (mine !== run.current) return;
        setFailed(false);
        more.current = page.length === PAGE;
        setBots((cur) => {
          if (offset === 0) return page;
          const seen = new Set((cur ?? []).map((b) => b.id));
          return [...(cur ?? []), ...page.filter((b) => !seen.has(b.id))];
        });
      } catch {
        if (mine !== run.current) return;
        more.current = false;
        if (offset === 0) setFailed(true);
      }
    },
    [query, category],
  );

  useEffect(() => {
    const wait = setTimeout(() => void load(0), query ? 300 : 0);
    return () => clearTimeout(wait);
  }, [load, query]);

  const loadMore = () => {
    if (!more.current || !bots) return;
    more.current = false;
    void load(bots.length);
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('bot_link.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.title, { color: colors.text }]}>{t('bots.directory')}</Text>
      </View>

      <View style={[styles.search, { backgroundColor: card, borderColor: colors.border }]}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('bots.directory_search')}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={64}
          style={[styles.searchInput, { color: colors.text }]}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('bots.directory_clear')}>
            <Ionicons name="close-circle" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
          {[null, ...BOT_CATEGORIES].map((c) => {
            const on = c === category;
            const ink = on ? colors.onPrimary : colors.textSecondary;
            return (
              <Pressable
                key={c ?? 'all'}
                onPress={() => setCategory(c)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={[styles.chip, { backgroundColor: on ? colors.primary : card, borderColor: on ? colors.primary : colors.border }]}
              >
                <Ionicons name={c ? CATEGORY_ICONS[c] : 'apps-outline'} size={14} color={ink} />
                <Text style={[styles.chipText, { color: ink }]}>{t(`bots.category_${c ?? 'all'}`)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {failed ? (
        <View style={styles.state}>
          <EmptyState icon="cloud-offline-outline" title={t('chats.action_failed_title')} description={t('chats.action_failed_body')} />
          <PrimaryButton label={t('connection.retry')} variant="secondary" onPress={() => void load(0)} />
        </View>
      ) : bots === null ? (
        <ActivityIndicator color={colors.primary} style={styles.state} />
      ) : (
        <FlatList
          data={bots}
          keyExtractor={(b) => b.id}
          keyboardDismissMode={DRAG_AWAY}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          renderItem={({ item, index }) => (
            <BotRow
              bot={item}
              first={index === 0}
              meta={item.groups > 0 ? t(item.groups === 1 ? 'bots.in_group_one' : 'bots.in_groups', { count: item.groups }) : undefined}
              onPress={() => router.push({ pathname: '/bot-link/[id]', params: { id: item.username } })}
            />
          )}
          ListEmptyComponent={
            <EmptyState icon="hardware-chip-outline" title={t('bots.directory_empty')} description={t('bots.directory_empty_body')} />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { ...Typography.h3, flex: 1 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderRadius: Radii.lg,
  },
  searchInput: { ...Typography.body, flex: 1, paddingVertical: Spacing.md },
  chips: { gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    borderWidth: 1,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  chipText: { ...Typography.label },
  state: { padding: Spacing.xl, gap: Spacing.lg },
  list: { paddingHorizontal: Spacing.sm, paddingBottom: Spacing.xxl, flexGrow: 1 },
});
