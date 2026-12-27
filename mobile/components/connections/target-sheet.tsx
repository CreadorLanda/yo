import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { FlatList, SheetModal } from '@/components/ui/sheet';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { listAppTargets, type AppTargetDTO } from '@/data/api/integrations';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Which repositories, or boards, an event is about, or the one page to use.
 * Each tap is saved at once, so closing it loses nothing.
 */
export function TargetSheet({
  app,
  title,
  kind,
  single = false,
  chosen,
  busy,
  onToggle,
  onClose,
}: {
  app: string;
  /** Null when it is closed. */
  title: string | null;
  kind: 'repo' | 'board' | 'page';
  /** Only one can be chosen. */
  single?: boolean;
  chosen: AppTargetDTO[];
  /** The ones being saved. */
  busy: string[];
  onToggle: (target: AppTargetDTO, on: boolean) => void;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const visible = title !== null;
  const [all, setAll] = useState<AppTargetDTO[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  // What it was called keeps it from going blank on its way out.
  const [shown, setShown] = useState(title);
  if (title !== null && title !== shown) setShown(title);

  useEffect(() => {
    if (!visible) return;
    let gone = false;
    setFailed(false);
    listAppTargets(app)
      .then((res) => !gone && setAll(res.targets))
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
    };
  }, [visible, app]);

  const rows = useMemo(() => {
    // One that is on stays in the list even when the app no longer has it, or
    // nothing could ever turn it off.
    const known = new Set((all ?? []).map((x) => x.id));
    const list = [...chosen.filter((x) => !known.has(x.id)), ...(all ?? [])];
    const q = query.trim().toLowerCase();
    return q ? list.filter((x) => x.name.toLowerCase().includes(q)) : list;
  }, [all, chosen, query]);

  return (
    <SheetModal visible={visible} onRequestClose={onClose} onGone={() => setQuery('')}>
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
          <View style={styles.head}>
            <Text style={[Typography.h3, { color: colors.text }]} accessibilityRole="header">
              {shown}
            </Text>
            <Text style={[Typography.caption, { color: colors.textSecondary }]}>{t(`connections.choose_${kind}`)}</Text>
          </View>
          <View style={[styles.search, { backgroundColor: colors.surfaceMuted }]}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={t(`connections.search_${kind}`)}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t(`connections.search_${kind}`)}
              style={[styles.searchInput, { color: colors.text }]}
            />
          </View>
          <FlatList
            data={rows}
            keyExtractor={(x) => x.id}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={DRAG_AWAY}
            style={styles.list}
            contentContainerStyle={{ paddingBottom: Spacing.lg + insets.bottom }}
            ListEmptyComponent={
              all || failed ? (
                <Text style={[styles.empty, { color: colors.textMuted }]}>
                  {t(failed ? 'connections.targets_failed' : kind === 'page' ? 'connections.pages_none' : 'connections.targets_none')}
                </Text>
              ) : (
                <ActivityIndicator color={colors.primary} style={styles.empty} />
              )
            }
            renderItem={({ item }) => {
              const on = chosen.some((x) => x.id === item.id);
              const saving = busy.includes(item.id);
              return (
                <Pressable
                  onPress={() => onToggle(item, !on)}
                  disabled={saving || (single && busy.length > 0)}
                  style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
                  accessibilityRole={single ? 'radio' : 'checkbox'}
                  accessibilityLabel={item.name}
                  accessibilityState={{ checked: on, busy: saving }}
                >
                  <Text style={[Typography.body, styles.name, { color: colors.text }]} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <View style={styles.tick}>
                    {saving ? (
                      <ActivityIndicator color={colors.primary} />
                    ) : (
                      <Ionicons
                        name={on ? 'checkmark-circle' : 'ellipse-outline'}
                        size={24}
                        color={on ? colors.primary : colors.textMuted}
                      />
                    )}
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
  sheet: {
    height: '80%',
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
  head: { paddingHorizontal: Spacing.lg, gap: Spacing.xxs },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.md,
  },
  searchInput: { ...Typography.body, flex: 1, minHeight: Sizes.hitTarget },
  list: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: Sizes.control,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  name: { flex: 1 },
  tick: { width: 28, alignItems: 'center' },
  empty: { ...Typography.callout, textAlign: 'center', padding: Spacing.xl },
});
