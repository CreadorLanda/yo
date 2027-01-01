import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { displayChatName } from '@/data/chat-identity';
import { bootstrapChatPrefs, getChatPrefs, useLockedChatIds } from '@/data/chat-prefs';
import { refreshChats, useArchivedChats, useChats } from '@/data/chat-store';
import { appAlert } from '@/data/dialog-store';
import { formatBytes, removeCachedMedia } from '@/data/media-cache';
import { askToClearChat, measureStorage } from '@/data/storage-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** What the files of each chat take up on this phone, and the way to free it. */
export default function StorageScreen() {
  const { colors, card, isDark } = useTheme();
  const { chats } = useChats();
  const archived = useArchivedChats();
  const locked = useLockedChatIds();
  const [usage, setUsage] = useState<Awaited<ReturnType<typeof measureStorage>> | null>(null);
  // No name is shown before it is known which chats are locked.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void bootstrapChatPrefs().then(setReady);
    void refreshChats({ archived: true }).catch(() => {});
  }, []);

  const measure = useCallback(() => void measureStorage().then(setUsage), []);
  useFocusEffect(measure);

  const all = [...chats, ...archived];
  const rows = !usage || !ready
    ? []
    : [...usage.chats]
        .map(([id, use]) => ({ id, use, chat: all.find((c) => c.id === id) }))
        .filter((r) => !locked.has(r.id))
        .map((r) => ({
          id: r.id,
          use: r.use,
          // A chat the list does not have yet still keeps its own line, so that
          // its files are never taken for nobody's.
          name: !r.chat
            ? t('chats.unknown')
            : (r.chat.type === 'direct' && !r.chat.is_self && getChatPrefs(r.id).nickname) ||
              displayChatName(r.chat, t('chats.saved_messages'), t('chats.unknown')),
        }))
        .sort((a, b) => b.use.bytes - a.use.bytes);
  const lockedBytes = usage && ready
    ? [...usage.chats].reduce((sum, [id, u]) => (locked.has(id) ? sum + u.bytes : sum), 0)
    : 0;
  const otherBytes = usage?.other.bytes ?? 0;

  const askToClearOther = () =>
    appAlert(t('storage.other'), t('storage.other_confirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('storage.clear_all', { size: formatBytes(otherBytes) }),
        style: 'destructive',
        onPress: () => {
          removeCachedMedia(usage?.other.ids ?? []);
          measure();
        },
      },
    ]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.header, { borderBottomColor: colors.divider }]}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <Text style={[styles.heading, { color: colors.text }]} accessibilityRole="header">
          {t('storage.title')}
        </Text>
        <View style={styles.back} />
      </View>
      {usage && ready ? (
        <ScrollView contentContainerStyle={styles.body}>
          <View style={styles.total}>
            <Text style={[styles.totalSize, { color: colors.text }]}>{formatBytes(usage.total)}</Text>
            <Text style={[styles.note, { color: colors.textSecondary }]}>{t('storage.about')}</Text>
          </View>
          {usage.total === 0 ? <Text style={[styles.note, { color: colors.textSecondary }]}>{t('storage.empty')}</Text> : null}
          {rows.length ? (
            <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
              {rows.map((r, i) => (
                <Pressable
                  key={r.id}
                  onPress={() => askToClearChat(r.name, r.use, measure)}
                  style={({ pressed }) => [styles.row, i > 0 && [styles.divided, { borderTopColor: colors.divider }], pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>{r.name}</Text>
                  <Text style={[styles.size, { color: colors.textSecondary }]}>{formatBytes(r.use.bytes)}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {lockedBytes > 0 || otherBytes > 0 ? (
            <View style={[styles.card, { backgroundColor: card, borderColor: colors.border }]}>
              {lockedBytes > 0 ? (
                <View style={styles.row}>
                  <View style={styles.grow}>
                    <Text style={[styles.label, { color: colors.text }]}>{t('storage.locked')}</Text>
                    <Text style={[styles.note, { color: colors.textSecondary }]}>{t('storage.locked_hint')}</Text>
                  </View>
                  <Text style={[styles.size, { color: colors.textSecondary }]}>{formatBytes(lockedBytes)}</Text>
                </View>
              ) : null}
              {otherBytes > 0 ? (
                <Pressable
                  onPress={askToClearOther}
                  style={({ pressed }) => [styles.row, lockedBytes > 0 && [styles.divided, { borderTopColor: colors.divider }], pressed && styles.pressed]}
                  accessibilityRole="button"
                >
                  <View style={styles.grow}>
                    <Text style={[styles.label, { color: colors.text }]}>{t('storage.other')}</Text>
                    <Text style={[styles.note, { color: colors.textSecondary }]}>{t('storage.other_hint')}</Text>
                  </View>
                  <Text style={[styles.size, { color: colors.textSecondary }]}>{formatBytes(otherBytes)}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  back: { width: Sizes.hitTarget, height: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center' },
  heading: { ...Typography.bodyStrong, flex: 1, textAlign: 'center' },
  body: { padding: Spacing.lg, gap: Spacing.md },
  total: { alignItems: 'center', gap: Spacing.xs },
  totalSize: { ...Typography.h2 },
  note: { ...Typography.caption, textAlign: 'center' },
  card: { borderRadius: Radii.lg, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.md, minHeight: Sizes.hitTarget },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
  pressed: { opacity: 0.7 },
  grow: { flex: 1, alignItems: 'flex-start', gap: 2 },
  name: { ...Typography.body, flex: 1 },
  label: { ...Typography.body },
  size: { ...Typography.body },
});
