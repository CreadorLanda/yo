import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PreviewLine } from '@/components/chat/preview-line';
import { Avatar } from '@/components/ui/avatar';
import { CachedImage } from '@/components/ui/cached-image';
import { DRAG_AWAY, KEEP_KEYBOARD } from '@/components/ui/keyboard-away';
import { FlatList, SheetModal } from '@/components/ui/sheet';
import { SheetEdge } from '@/components/ui/sheet-edge';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { listMessages, markRead, type MessageDTO } from '@/data/api/messages';
import { getCurrentUser } from '@/data/auth-store';
import { type PeekContent, peekContent } from '@/data/chat-peek';
import { markChatRead } from '@/data/chat-store';
import { closeMiniChat, useMiniChat, useMiniChatTick, type MiniChat } from '@/data/in-app-banner';
import { textOfBody } from '@/data/link-preview';
import { decryptMessageContent, mapApiMessage } from '@/data/message-map';
import { MINI_PAGE, mergeLines, newestIncoming, stillPending } from '@/data/mini-chat';
import type { MediaAttachment } from '@/data/mock';
import { getOpenChat, setOpenChat } from '@/data/notification-builder';
import { sendQuickReply } from '@/data/quick-reply';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

type Line = {
  id: number;
  mine: boolean;
  createdAt: string;
  sender: string;
  at: string;
  content: PeekContent;
  text?: string;
  media?: MediaAttachment;
};

type Pending = { key: string; text: string; at: number };

const SEALED = ['text', 'reply', 'image', 'video'];

async function toLine(m: MessageDTO, me: string | null, peer: string | null): Promise<Line> {
  const plain = SEALED.includes(m.message_type) ? await decryptMessageContent(m, me, peer, { history: true }).catch(() => null) : null;
  const content = peekContent(m, plain, textOfBody);
  // A photo or video shows its picture, never one meant to be seen once.
  let media: MediaAttachment | undefined;
  if (plain != null && !(m.view_limit && m.view_limit > 0) && (m.message_type === 'image' || m.message_type === 'video')) {
    media = mapApiMessage({ ...m, content: plain }, me).media;
  }
  return {
    id: m.id,
    mine: !!me && m.sender_id === me,
    createdAt: m.created_at,
    sender: m.sender_name ?? '',
    at: new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    content,
    text: content.kind === 'text' ? content.text : undefined,
    media,
  };
}

/** Mounted once at the root, like the dialog host: opened from the banner. */
export function MiniChatHost() {
  const asked = useMiniChat();
  // The one that is closing stays until it is off the screen.
  const [chat, setChat] = useState(asked);
  if (asked && asked !== chat) setChat(asked);
  if (!chat) return null;
  return <MiniChatSheet key={chat.chatId} chat={chat} open={asked != null} onGone={() => setChat(null)} />;
}

/**
 * The last messages of a conversation and a reply box, over whatever screen
 * is up, without leaving it (#656). Reading here marks the conversation read
 * as if it were open; a reply goes through the same outbox and encryption as
 * the notification's quick reply.
 */
function MiniChatSheet({ chat, open, onGone }: { chat: MiniChat; open: boolean; onGone: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const tick = useMiniChatTick();
  const [lines, setLines] = useState<Line[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [noMore, setNoMore] = useState(false);
  const [draft, setDraft] = useState('');
  const [pending, setPending] = useState<Pending[]>([]);

  const me = getCurrentUser()?.id ?? null;
  const peer = chat.isGroup ? null : (chat.peerUserId ?? null);

  // While it is open this conversation counts as on screen: no banner for
  // it, and whatever was on screen before gets its place back on close.
  useEffect(() => {
    if (!open) return;
    const before = getOpenChat();
    setOpenChat(chat.chatId);
    return () => setOpenChat(before);
  }, [chat.chatId, open]);

  const load = useCallback(async () => {
    try {
      const page = (await listMessages(chat.chatId, MINI_PAGE)) ?? [];
      const fresh = await Promise.all(
        page.filter((m) => !m.deleted_at && m.message_type !== 'system').map((m) => toLine(m, me, peer)),
      );
      setLines((prev) => mergeLines(prev, fresh));
      if (page.length < MINI_PAGE) setNoMore(true);
      setState('ready');
      const newest = newestIncoming(fresh);
      if (newest) {
        markChatRead(chat.chatId, newest);
        void markRead(chat.chatId, newest).catch(() => {});
      }
    } catch {
      setState((s) => (s === 'ready' ? s : 'failed'));
    }
  }, [chat.chatId, me, peer]);

  // On open, and again whenever a message for it arrives.
  useEffect(() => {
    if (open) void load();
  }, [load, tick, open]);

  const loadOlder = async () => {
    if (loadingOlder || noMore || lines.length === 0) return;
    setLoadingOlder(true);
    try {
      const page = (await listMessages(chat.chatId, MINI_PAGE, lines[0].id)) ?? [];
      const older = await Promise.all(
        page.filter((m) => !m.deleted_at && m.message_type !== 'system').map((m) => toLine(m, me, peer)),
      );
      setLines((prev) => mergeLines(older, prev));
      if (page.length < MINI_PAGE) setNoMore(true);
    } catch {
      /* the button stays; another try may work */
    } finally {
      setLoadingOlder(false);
    }
  };

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    setPending((p) => [...p, { key: `p${Date.now()}`, text, at: Date.now() }]);
    void sendQuickReply(chat.chatId, text)
      .then(() => setTimeout(() => void load(), 1500))
      .catch(() => {});
  };

  const openFull = () => {
    closeMiniChat();
    router.push(`/chat/${chat.chatId}`);
  };

  const shown = stillPending(pending, lines);
  // Newest at the bottom, the list drawn upside down so it starts there.
  const data = [...lines].reverse();

  return (
    <SheetModal visible={open} onGone={onGone} onRequestClose={closeMiniChat} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={closeMiniChat} accessibilityLabel={t('mini_chat.close')} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.avoid} pointerEvents="box-none">
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.background, borderColor: colors.border, height: Math.round(height * 0.66), paddingBottom: insets.bottom + Spacing.sm },
          ]}
        >
          <SheetEdge />
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <Avatar uri={chat.avatarUri} id={chat.peerUserId ?? chat.chatId} username={chat.name} size={36} />
            <Pressable onPress={openFull} style={styles.headerText} accessibilityRole="button" accessibilityLabel={t('mini_chat.open')}>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                {chat.name}
              </Text>
              <Text style={[styles.openHint, { color: colors.primary }]} numberOfLines={1}>
                {t('mini_chat.open')}
              </Text>
            </Pressable>
            <Pressable onPress={closeMiniChat} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('mini_chat.close')}>
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
          </View>

          {state === 'loading' ? (
            <View style={styles.center}>
              <ActivityIndicator color={colors.primary} />
            </View>
          ) : state === 'failed' ? (
            <View style={styles.center}>
              <Text style={[styles.note, { color: colors.textSecondary }]}>{t('chats.peek_failed')}</Text>
            </View>
          ) : (
            <FlatList
              keyboardDismissMode={DRAG_AWAY}
              inverted
              data={data}
              keyExtractor={(l) => String(l.id)}
              contentContainerStyle={styles.list}
              keyboardShouldPersistTaps="handled"
              onEndReached={() => void loadOlder()}
              onEndReachedThreshold={0.2}
              ListHeaderComponent={
                shown.length > 0 ? (
                  <View style={styles.pendingWrap}>
                    {shown.map((p) => (
                      <View key={p.key} style={[styles.row, styles.rowMine]}>
                        <View style={[styles.bubble, { backgroundColor: colors.primary, opacity: 0.7 }]}>
                          <Text style={[styles.text, { color: colors.onPrimary }]}>{p.text}</Text>
                          <Ionicons name="time-outline" size={12} color={colors.onPrimary} style={styles.clock} />
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null
              }
              ListFooterComponent={loadingOlder ? <ActivityIndicator color={colors.textMuted} style={styles.older} /> : null}
              ListEmptyComponent={
                shown.length === 0 ? (
                  <Text style={[styles.note, { color: colors.textSecondary }]}>{t('chats.peek_empty')}</Text>
                ) : null
              }
              renderItem={({ item }) => <Bubble line={item} isGroup={chat.isGroup} />}
            />
          )}

          <View style={[styles.composer, { borderTopColor: colors.border }]} {...KEEP_KEYBOARD}>
            <TextInput
              autoFocus
              value={draft}
              onChangeText={setDraft}
              placeholder={t('mini_chat.placeholder')}
              placeholderTextColor={colors.textMuted}
              multiline
              style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceMuted }]}
            />
            <Pressable
              onPress={send}
              disabled={!draft.trim()}
              style={[styles.send, { backgroundColor: colors.primary, opacity: draft.trim() ? 1 : 0.45 }]}
              accessibilityRole="button"
              accessibilityLabel={t('mini_chat.send')}
            >
              <Ionicons name="send" size={18} color={colors.onPrimary} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SheetModal>
  );
}

function Bubble({ line, isGroup }: { line: Line; isGroup: boolean }) {
  const { colors } = useTheme();
  const calm = useReduceMotion();
  const fg = line.mine ? colors.onPrimary : colors.text;
  // A photo with no caption needs no "Photo" line under its own picture.
  const label =
    line.content.kind === 'label' && !(line.media && !line.content.caption)
      ? { icon: line.content.icon, text: line.content.caption || t(line.content.key) }
      : null;
  return (
    <View style={[styles.row, line.mine && styles.rowMine]}>
      <View style={[styles.bubble, { backgroundColor: line.mine ? colors.primary : colors.surfaceMuted }]}>
        {isGroup && !line.mine && line.sender ? (
          <Text style={[styles.sender, { color: colors.textSecondary }]} numberOfLines={1}>
            {line.sender}
          </Text>
        ) : null}
        {line.media ? (
          <View style={[styles.thumb, { backgroundColor: colors.surface }]}>
            {line.media.type === 'image' ? (
              <CachedImage url={line.media.uri} mediaKey={line.media.key} mime={line.media.mime} paused={calm} style={styles.thumbImage} contentFit="cover" />
            ) : (
              // A video is a still plate with a play mark: nothing plays, so
              // nothing makes a sound, here.
              <View style={styles.thumbVideo}>
                <Ionicons name="play-circle" size={36} color={colors.textSecondary} />
              </View>
            )}
          </View>
        ) : null}
        {line.content.kind === 'text' ? (
          <Text style={[styles.text, { color: fg }]}>{line.content.text}</Text>
        ) : label ? (
          <PreviewLine icon={label.icon} text={label.text} style={[styles.text, { color: fg }]} />
        ) : line.content.kind === 'generic' ? (
          <Text style={[styles.text, { color: fg }]}>{t('chat.message')}</Text>
        ) : null}
        <Text style={[styles.time, { color: line.mine ? colors.onPrimary : colors.textSecondary }]}>{line.at}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, },
  avoid: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerText: { flex: 1 },
  name: { ...Typography.bodyStrong },
  openHint: { ...Typography.caption, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md, gap: Spacing.sm },
  pendingWrap: { gap: Spacing.sm },
  older: { paddingVertical: Spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'flex-start' },
  rowMine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '82%', borderRadius: Radii.lg, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, gap: Spacing.xxs },
  sender: { ...Typography.micro },
  text: { ...Typography.body },
  time: { ...Typography.micro, alignSelf: 'flex-end', opacity: 0.7 },
  clock: { alignSelf: 'flex-end' },
  thumb: { width: 180, height: 180, borderRadius: Radii.md, overflow: 'hidden' },
  thumbImage: { width: '100%', height: '100%' },
  thumbVideo: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  note: { ...Typography.caption, textAlign: 'center', padding: Spacing.lg },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    ...Typography.body,
    flex: 1,
    maxHeight: 120,
    borderRadius: Radii.xl,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  send: { width: 40, height: 40, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
});
