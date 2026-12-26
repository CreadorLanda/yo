import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SourceFace, sourceName } from '@/components/notifications/source-face';
import { DRAG_AWAY, Modal } from '@/components/ui/keyboard-away';
import { PeoplePicker } from '@/components/ui/people-picker';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { ScreenSafeArea } from '@/components/ui/screen-safe-area';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { NotifSource } from '@/data/api/notifications';
import { bootstrapChannels, useMyChannels } from '@/data/channel-store';
import { useChats } from '@/data/chat-store';
import { useOffered } from '@/data/play-offered';
import { useWebGames } from '@/data/web-games/store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Fewer than these fit on one screen: nothing to search. */
const SEARCH_FROM = 9;

const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * Choose who or what to be notified of. People come from the picker every other
 * list of people uses; groups, channels and games are the ones the account has.
 */
export function SourcePicker({
  kind,
  chosen,
  onClose,
  onConfirm,
}: {
  /** What is being chosen, or null while nothing is. */
  kind: NotifSource['kind'] | null;
  chosen: NotifSource[];
  onClose: () => void;
  onConfirm: (kind: NotifSource['kind'], picked: NotifSource[]) => void;
}) {
  const mine = chosen.filter((c) => c.kind === kind);
  return (
    <>
      <PeoplePicker
        visible={kind === 'person'}
        title={t('notify_only.pick_person')}
        confirmLabel={t('common.done')}
        allowEmpty
        initialPicked={mine.map((c) => ({
          id: c.id,
          name: sourceName(c),
          username: c.username ?? '',
          avatarUri: c.avatar ?? '',
        }))}
        onClose={onClose}
        onConfirm={(people) =>
          onConfirm(
            'person',
            people.map((p) => ({ kind: 'person', id: p.id, name: p.name, username: p.username, avatar: p.avatarUri })),
          )
        }
      />
      {kind && kind !== 'person' ? (
        <OwnPicker kind={kind} chosen={mine} onClose={onClose} onConfirm={(picked) => onConfirm(kind, picked)} />
      ) : null}
    </>
  );
}

function useOwn(kind: 'group' | 'channel' | 'game'): NotifSource[] {
  const { chats } = useChats();
  const channels = useMyChannels();
  const games = useOffered();
  const pages = useWebGames();
  useEffect(() => {
    if (kind === 'channel') void bootstrapChannels().catch(() => {});
  }, [kind]);
  return useMemo(() => {
    if (kind === 'game') {
      // Of the ones in a page, those that somebody can be called to.
      const together = (pages ?? []).filter((g) => g.seats > 1 && !g.channel).map((g) => `web:${g.id}`);
      return [...games, ...together].map((id) => ({ kind, id }));
    }
    if (kind === 'channel') {
      return channels.map((c) => ({ kind, id: c.id, name: c.name, username: c.handle, avatar: c.avatarUri }));
    }
    return chats
      .filter((c) => c.type === 'group')
      .map((c) => ({ kind, id: c.id, name: c.title ?? '', avatar: c.avatar_url }));
  }, [kind, chats, channels, games, pages]);
}

function OwnPicker({
  kind,
  chosen,
  onClose,
  onConfirm,
}: {
  kind: 'group' | 'channel' | 'game';
  chosen: NotifSource[];
  onClose: () => void;
  onConfirm: (picked: NotifSource[]) => void;
}) {
  const { colors } = useTheme();
  const own = useOwn(kind);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<NotifSource[]>(chosen);

  const wanted = plain(query.trim());
  const list = wanted ? own.filter((s) => plain(sourceName(s)).includes(wanted)) : own;
  const toggle = (s: NotifSource) =>
    setPicked((prev) => (prev.some((x) => x.id === s.id) ? prev.filter((x) => x.id !== s.id) : [...prev, s]));

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider style={styles.flex}>
        <ScreenSafeArea
          style={[styles.flex, { backgroundColor: colors.background }]}
          edges={['top', 'bottom', 'left', 'right']}
          extraTop={Spacing.sm}
        >
          <ScreenBackdrop />
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
            <View style={[styles.header, { borderBottomColor: colors.border }]}>
              <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
                <Ionicons name="close" size={24} color={colors.text} />
              </Pressable>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {t(`notify_only.pick_${kind}`)}
              </Text>
              <Pressable
                onPress={() => {
                  onConfirm(picked);
                  onClose();
                }}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={[styles.confirm, { color: colors.primary }]}>{t('common.done')}</Text>
              </Pressable>
            </View>

            {own.length >= SEARCH_FROM ? (
              <View style={[styles.search, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons name="search" size={16} color={colors.textMuted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  autoCorrect={false}
                  placeholder={t('notify_only.search')}
                  placeholderTextColor={colors.textMuted}
                  style={[styles.searchInput, { color: colors.text }]}
                />
              </View>
            ) : null}

            <FlatList
              keyboardDismissMode={DRAG_AWAY}
              keyboardShouldPersistTaps="handled"
              data={list}
              keyExtractor={(s) => s.id}
              contentContainerStyle={styles.list}
              ListEmptyComponent={
                <Text style={[styles.empty, { color: colors.textMuted }]}>
                  {t(wanted ? 'notify_only.no_results' : `notify_only.none_${kind}`)}
                </Text>
              }
              renderItem={({ item }) => {
                const on = picked.some((x) => x.id === item.id);
                return (
                  <Pressable
                    onPress={() => toggle(item)}
                    style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
                    accessibilityRole="checkbox"
                    aria-checked={on}
                  >
                    <SourceFace source={item} size={44} />
                    <View style={styles.flex}>
                      <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                        {sourceName(item)}
                      </Text>
                      {kind === 'channel' && item.username ? (
                        <Text style={[styles.handle, { color: colors.textSecondary }]} numberOfLines={1}>
                          @{item.username.replace(/^@/, '')}
                        </Text>
                      ) : null}
                    </View>
                    <View
                      style={[
                        styles.check,
                        { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : 'transparent' },
                      ]}
                    >
                      {on ? <Ionicons name="checkmark" size={14} color={colors.onPrimary} /> : null}
                    </View>
                  </Pressable>
                );
              }}
            />
          </KeyboardAvoidingView>
        </ScreenSafeArea>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { ...Typography.h3, flex: 1, textAlign: 'center' },
  confirm: { ...Typography.bodyStrong },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.md,
    height: 42,
    borderRadius: Radii.pill,
  },
  searchInput: { flex: 1, ...Typography.body, padding: 0 },
  list: { paddingVertical: Spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
  },
  name: { ...Typography.bodyStrong },
  handle: { ...Typography.caption },
  check: { width: 24, height: 24, borderRadius: Radii.pill, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  empty: { ...Typography.body, textAlign: 'center', padding: Spacing.xl },
});
