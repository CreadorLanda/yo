import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { DayPill } from '@/components/chat/day-pill';
import { ImportedBubble } from '@/components/chat/imported-bubble';
import { MediaViewer, type ViewerItem } from '@/components/chat/media-viewer';
import { EmptyState } from '@/components/ui/empty-state';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { groupThread } from '@/data/bubble-layout';
import { bootstrapChatPrefs, chatPrefsReady, useChatPrefs } from '@/data/chat-prefs';
import { appAlert } from '@/data/dialog-store';
import { keepImportedSticker } from '@/data/imported-sticker';
import { useImports } from '@/data/imports-store';
import type { Message } from '@/data/mock';
import { showToast } from '@/data/toast-store';
import { useImportedSearch, useImportedThread } from '@/hooks/use-imported-thread';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/** An imported conversation on its own (#771): to read and to search, and nothing else. */
export default function ImportedConversationRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const chatId = useImports().list.find((i) => i.id === id)?.meta.chatId ?? undefined;
  const { locked } = useChatPrefs(chatId);
  const [known, setKnown] = useState(chatPrefsReady);
  useEffect(() => {
    if (!known) void bootstrapChatPrefs().then(setKnown);
  }, [known]);
  // A locked chat asks for its PIN: this page must not be the way around it.
  if (chatId && !known) return null;
  if (chatId && locked) return <Redirect href={`/chat/${chatId}`} />;
  return <ImportedConversation id={id} />;
}

function ImportedConversation({ id }: { id: string }) {
  const { colors, chat: chrome, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { list, ready } = useImports();
  const imp = list.find((i) => i.id === id);
  const ids = useMemo(() => (id ? [id] : []), [id]);
  const { messages, more, done } = useImportedThread({ ids, since: -Infinity });

  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const looking = searching && query.trim().length > 0;
  const found = useImportedSearch(ids, query, 'all', looking);

  const newestFirst = useMemo(
    () => groupThread(looking ? found : messages.filter((m) => m.systemEvent?.kind !== 'imported_end')).reverse(),
    [looking, found, messages],
  );
  const pictures = useMemo<ViewerItem[]>(
    () =>
      [...newestFirst].reverse().flatMap((m) =>
        m.media && m.media.type !== 'audio'
          ? [
              {
                id: m.id,
                uri: m.media.uri,
                type: m.media.type === 'video' ? ('video' as const) : ('image' as const),
                senderName: m.fromMe ? t('chat.you') : m.senderName,
                timestamp: m.timestamp,
                mediaKey: m.media.key,
                mime: m.media.mime,
                lookOnly: true,
              },
            ]
          : [],
      ),
    [newestFirst],
  );
  const [viewing, setViewing] = useState<number | null>(null);
  const open = useCallback(
    (msg: Message) => {
      const i = pictures.findIndex((p) => p.id === msg.id);
      if (i >= 0) setViewing(i);
    },
    [pictures],
  );
  const hold = useCallback((msg: Message) => {
    const { attachment } = msg;
    if (attachment?.kind === 'sticker') {
      appAlert(t('chat.sticker'), undefined, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('stickers.save_sticker'), onPress: () => void keepImportedSticker(attachment) },
      ]);
      return;
    }
    const words = msg.text.trim();
    if (!words) return;
    Clipboard.setStringAsync(words).catch(() => {});
    showToast(t('wa_import.copied'), 'success');
  }, []);

  const group = imp?.meta.kind === 'group';
  const day = (ms: number) => new Date(ms).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable
          onPress={() => {
            if (searching) {
              setSearching(false);
              setQuery('');
            } else if (router.canGoBack()) router.back();
            else router.replace('/whatsapp-import');
          }}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel={t('auth.back')}
        >
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        {searching ? (
          <TextInput
            value={query}
            onChangeText={setQuery}
            autoFocus
            placeholder={t('wa_import.search')}
            placeholderTextColor={colors.textMuted}
            returnKeyType="search"
            style={[styles.field, { backgroundColor: colors.surfaceMuted, color: colors.text }]}
          />
        ) : (
          <>
            <View style={styles.grow}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">
                {imp?.meta.title ?? t('wa_import.title')}
              </Text>
              {imp ? (
                <Text style={[styles.hint, { color: colors.textSecondary }]} numberOfLines={1}>
                  {t('wa_import.period', { from: day(imp.meta.first), to: day(imp.meta.last) })}
                </Text>
              ) : null}
            </View>
            <Pressable onPress={() => setSearching(true)} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('wa_import.search')}>
              <Ionicons name="search" size={22} color={colors.text} />
            </Pressable>
          </>
        )}
      </View>

      <View style={[styles.grow, { backgroundColor: chrome.wallpaper || colors.surfaceMuted }]}>
        {!imp && ready ? (
          <EmptyState icon="archive-outline" title={t('wa_import.gone')} />
        ) : (
          <FlatList
            key={looking ? 'found' : 'all'}
            data={newestFirst}
            inverted={newestFirst.length > 0}
            keyExtractor={(m) => m.id}
            keyboardDismissMode={DRAG_AWAY}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: Spacing.md, paddingTop: Math.max(insets.bottom, Spacing.lg) }}
            renderItem={({ item }) => (
              <View>
                {item.dayStart ? <DayPill at={item.dayStart} /> : null}
                <ImportedBubble msg={item} group={group} onOpen={open} onHold={hold} />
              </View>
            )}
            onEndReached={looking ? undefined : () => void more()}
            onEndReachedThreshold={0.6}
            initialNumToRender={14}
            windowSize={7}
            ListFooterComponent={
              looking || !newestFirst.length ? null : done ? (
                <Text style={[styles.note, { color: chrome.systemText || colors.textSecondary }]}>{t('wa_import.archive_note')}</Text>
              ) : (
                <ActivityIndicator color={colors.primary} style={styles.more} />
              )
            }
            ListEmptyComponent={
              looking ? <EmptyState icon="search-outline" title={t('chat.search_empty_title')} description={t('chat.search_empty', { query: query.trim() })} /> : null
            }
          />
        )}
      </View>

      {viewing !== null ? <MediaViewer items={pictures} startIndex={viewing} onClose={() => setViewing(null)} /> : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  grow: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { ...Typography.bodyStrong },
  hint: { ...Typography.caption },
  field: { flex: 1, height: 38, borderRadius: Radii.pill, paddingHorizontal: Spacing.lg, paddingVertical: 0, ...Typography.body, fontSize: 15 },
  note: { ...Typography.caption, textAlign: 'center', paddingVertical: Spacing.xl },
  more: { paddingVertical: Spacing.xl },
});
