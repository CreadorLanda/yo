import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, StyleSheet, View, type FlatList } from 'react-native';

import type { MenuTarget } from '@/components/chat/bubble-row';
import type { MenuItem } from '@/components/chat/focus-menu';
import { MediaEditor, type EditorAsset, type EditorResult } from '@/components/chat/media-editor';
import { MediaViewer, type ViewerItem } from '@/components/chat/media-viewer';
import { ThreadBubble, ThreadMenu } from '@/components/chat/thread-bubble';
import { ThreadComposer } from '@/components/chat/thread-composer';
import { HeaderAction, ThreadHeader } from '@/components/chat/thread-header';
import { threadStyles } from '@/components/chat/thread-styles';
import { ThreadView } from '@/components/chat/thread-view';
import { ManageInboxSheet } from '@/components/inbox/manage-sheet';
import { InboxPerson } from '@/components/inbox/person';
import { EmptyState } from '@/components/ui/empty-state';
import { closeKeyboard } from '@/components/ui/keyboard-away';
import { PrimaryButton } from '@/components/ui/primary-button';
import { Text, type TextInputHandle } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { getInboxThread, reactInInbox, type InboxKind, type InboxMessageDTO, type InboxPageDTO } from '@/data/api/inbox';
import { openElsewhere, openInApp } from '@/data/browser';
import { bubbleInk } from '@/data/bubble-ink';
import { groupThread, type ThreadMessage } from '@/data/bubble-layout';
import { appAlert } from '@/data/dialog-store';
import { dropFromInbox, retryInInbox, sendToInbox, useInboxOutbox } from '@/data/inbox-outbox';
import { inboxKindLabel } from '@/data/inbox-rows';
import { putInboxThread, setInboxOnScreen, useInbox } from '@/data/inbox-store';
import { apart, cardOf, inboxBubbles, overlay, quoteOfInbox, reacted, reactionPills, stillWaiting } from '@/data/inbox-thread';
import { byteLength, inboxAppName, replyWindow } from '@/data/inbox-window';
import { preparePicked } from '@/data/picked-photo';
import { showToast } from '@/data/toast-store';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const ICONS: Partial<Record<InboxKind, keyof typeof Ionicons.glyphMap>> = {
  photo: 'image-outline',
  video: 'videocam-outline',
  audio: 'mic-outline',
  file: 'document-outline',
  sticker: 'happy-outline',
  share: 'albums-outline',
  story_mention: 'at-outline',
  story_reply: 'arrow-undo-outline',
};

/** How often what is said is asked for while the conversation is on screen. */
const ASK_MS = 30_000;

/**
 * One conversation on Instagram or Facebook (#337), as any other here. It can
 * be answered for 24 hours after the other person last wrote; then it says so,
 * and opens the app.
 */
export default function InboxThreadScreen() {
  const { colors, chat } = useTheme();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { inbox } = useInbox();
  const { waiting, sent, rows } = useInboxOutbox(id);
  const [page, setPage] = useState<InboxPageDTO | null>(null);
  const [messages, setMessages] = useState<InboxMessageDTO[]>([]);
  const [failed, setFailed] = useState<'gone' | 'offline' | null>(null);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const [managing, setManaging] = useState(false);
  const [viewer, setViewer] = useState<{ items: ViewerItem[]; at: number } | null>(null);
  const [editing, setEditing] = useState<(EditorAsset & { width?: number; height?: number; mime?: string }) | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const field = useRef<TextInputHandle>(null);
  const list = useRef<FlatList<ThreadMessage>>(null);
  /** Kept out of the state: only the next request reads them. */
  const older = useRef<{ next?: string; asking: boolean }>({ asking: false });
  const asking = useRef(false);
  const have = useRef<InboxMessageDTO[]>([]);

  const show = (next: InboxMessageDTO[]) => {
    have.current = next;
    setMessages(next);
  };

  const load = useCallback(async () => {
    if (!id || asking.current) return;
    asking.current = true;
    try {
      const next = await getInboxThread(id);
      const old = have.current;
      if (old.length === 0 || apart(old, next.messages, next.next)) {
        older.current.next = next.next;
        show(next.messages);
      } else {
        show(overlay(old, next.messages));
      }
      setPage(next);
      setFailed(null);
      putInboxThread(next.thread);
    } catch (e) {
      setFailed(e instanceof ApiError && e.status === 404 ? 'gone' : 'offline');
    } finally {
      asking.current = false;
      setNow(Date.now());
    }
  }, [id]);

  const loadOlder = useCallback(async () => {
    const cursor = older.current.next;
    if (!cursor || older.current.asking) return;
    older.current.asking = true;
    try {
      const more = await getInboxThread(id, cursor);
      // The conversation was asked for again meanwhile, and starts somewhere else.
      if (older.current.next !== cursor) return;
      older.current.next = more.next;
      const known = new Set(have.current.map((m) => m.id));
      show([...more.messages.filter((m) => !known.has(m.id)), ...have.current]);
    } catch {
      // Scrolling there again asks again.
    } finally {
      older.current.asking = false;
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      setInboxOnScreen(id);
      void load();
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') void load();
      }, ASK_MS);
      return () => {
        clearInterval(timer);
        setInboxOnScreen(null);
      };
    }, [id, load]),
  );

  // The list heard of something newer before this screen asked again.
  const row = inbox?.threads.find((x) => x.id === id);
  const newer = !!page && !!row && (row.unread > 0 || Date.parse(row.last_at) > Date.parse(page.thread.last_at));
  useEffect(() => {
    if (newer) void load();
  }, [newer, load]);

  // Sent from here: they are in the conversation before the app itself has them.
  const all = useMemo(() => {
    const known = new Set(messages.map((m) => m.id));
    return overlay(sent.filter((m) => !known.has(m.id)), messages, new Set(sent.map((m) => m.id)));
  }, [messages, sent]);
  const left = useMemo(() => stillWaiting(waiting, all), [waiting, all]);
  useEffect(() => {
    // One that seemed not to go out, and is there.
    if (left.length < waiting.length) dropFromInbox(id, waiting.filter((w) => !left.includes(w)).map((w) => w.id));
  }, [left, waiting, id]);

  const thread = row ?? page?.thread;
  const app = thread?.app ?? '';
  const appName = inboxAppName(app);
  const name = thread?.name || t('inbox.someone');
  const w = replyWindow(thread ?? {}, now);
  const can = page?.can ?? { quote: false, react: false, photo: false };
  const tooLong = !!page && byteLength(text.trim()) > page.max_bytes;

  const thread_id = thread?.id ?? id;
  const bubbles = useMemo(
    () => groupThread(inboxBubbles(all, left, { id: thread_id, name }, rows)),
    [all, left, thread_id, name, rows],
  );
  const byId = useMemo(() => new Map(all.map((m) => [m.id, m])), [all]);

  const send = () => {
    if (!text.trim() || tooLong) return;
    sendToInbox(id, { text, reply_to: replyTo ?? undefined });
    setText('');
    setReplyTo(null);
  };

  const react = async (messageId: string, emoji: string) => {
    const before = byId.get(messageId);
    if (!before || !can.react) return;
    Haptics.selectionAsync().catch(() => {});
    const { message, send: asked } = reacted(before, emoji);
    const put = (m: InboxMessageDTO) => show(have.current.map((x) => (x.id === m.id ? m : x)));
    put(message);
    try {
      await reactInInbox(id, messageId, asked);
    } catch (e) {
      put(before);
      const code = e instanceof ApiError ? e.code : '';
      showToast(t(code === 'window_closed' ? 'inbox.closed_title' : code === 'try_later' ? 'inbox.try_later' : 'inbox.react_failed', { name: appName }), 'error', 4200);
    }
  };

  const openThere = () => {
    if (page?.open) void openElsewhere(page.open);
  };

  const openMedia = (msg: ThreadMessage) => {
    const items = bubbles
      .filter((m) => m.media && m.media.type !== 'audio')
      .map((m): ViewerItem => ({
        id: m.id,
        uri: m.media!.uri,
        type: m.media!.type === 'video' ? 'video' : 'image',
        senderName: m.fromMe ? t('chat.you') : name,
        timestamp: m.timestamp,
        elsewhere: true,
      }));
    closeKeyboard();
    setViewer({ items, at: Math.max(0, items.findIndex((x) => x.id === msg.id)) });
  };

  const openPicked = async (asset: ImagePicker.ImagePickerAsset) => {
    try {
      const ready = await preparePicked(asset);
      setEditing({ uri: ready.uri, type: 'image', width: ready.width, height: ready.height, mime: ready.mimeType });
    } catch {
      appAlert(t('chats.action_failed_title'), t('stickers.create_failed_unreadable'));
    }
  };

  const fromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (!result.canceled && result.assets[0]) await openPicked(result.assets[0]);
  };

  const fromCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return fromLibrary();
    try {
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!result.canceled && result.assets[0]) await openPicked(result.assets[0]);
    } catch {
      // No camera on this device.
      await fromLibrary();
    }
  };

  const edited = (result: EditorResult) => {
    const was = editing;
    setEditing(null);
    if (!was) return;
    // The apps take one thing in a message: its words go right after the photo.
    if (result.caption.trim() && page && byteLength(result.caption.trim()) > page.max_bytes) {
      showToast(t('inbox.too_long', { name: appName }), 'error', 4200);
      setText(result.caption);
      sendToInbox(id, { photo: { uri: result.uri, mime: result.mime, ...(result.edited ? {} : { width: was.width, height: was.height }) } });
      return;
    }
    sendToInbox(id, {
      text: result.caption,
      photo: { uri: result.uri, mime: result.mime, ...(result.edited ? {} : { width: was.width, height: was.height }) },
    });
  };

  const jump = (messageId: string) => {
    const at = bubbles.length - 1 - bubbles.findIndex((m) => m.id === messageId);
    if (at < 0 || at >= bubbles.length) return;
    list.current?.scrollToIndex({ index: at, viewPosition: 0.5, animated: true });
    setFlash(null);
    setTimeout(() => setFlash(messageId), 260);
  };

  const answer = (messageId: string) => {
    setReplyTo(messageId);
    field.current?.focus();
  };

  // Stable, so a bubble is only drawn again when something on it changes.
  const onReact = useStableCallback((messageId: string, emoji: string) => void react(messageId, emoji));
  const onReply = useStableCallback((msg: ThreadMessage) => answer(msg.id));
  const onOpenMenu = useStableCallback((target: MenuTarget) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setMenu(target);
  });
  const onOpenMedia = useStableCallback(openMedia);
  const onRetry = useStableCallback((messageId: string) => retryInInbox(id, messageId));
  const onLink = useStableCallback((url: string) => void openInApp(url));
  const onQuote = useStableCallback(jump);
  const onCard = useStableCallback((m: InboxMessageDTO) => (m.url ? void openElsewhere(m.url) : openThere()));

  const partsOf = useCallback(
    (msg: ThreadMessage) => {
      const m = byId.get(msg.id);
      const kind = m ? cardOf(m) : null;
      return m && kind ? { card: <Attached kind={kind} mine={m.mine} app={appName} onPress={() => onCard(m)} /> } : undefined;
    },
    [byId, appName, onCard],
  );

  const answers = w.open && can.quote;
  const draw = useCallback(
    (msg: ThreadMessage) => {
      const m = byId.get(msg.id);
      return (
        <ThreadBubble
          msg={msg}
          parts={partsOf(msg)}
          reactions={m ? reactionPills(m) : undefined}
          onReact={onReact}
          onReply={m && answers ? onReply : undefined}
          onOpenMenu={onOpenMenu}
          onOpenMedia={onOpenMedia}
          onRetry={onRetry}
          onLinkPress={onLink}
          onQuotePress={onQuote}
          flash={flash === msg.id}
        />
      );
    },
    [byId, partsOf, answers, flash, onReact, onReply, onOpenMenu, onOpenMedia, onRetry, onLink, onQuote],
  );

  const held = menu ? byId.get(menu.msg.id) : undefined;
  const items: MenuItem[] = menu
    ? [
        { show: !!held && answers, label: t('chat.reply'), icon: 'arrow-undo-outline', onPress: () => answer(menu.msg.id), after: true },
        {
          show: !!menu.msg.text.trim(),
          label: t('chat.copy'),
          icon: 'copy-outline',
          onPress: () => {
            void Clipboard.setStringAsync(menu.msg.text);
          },
        },
        { show: menu.msg.status === 'failed', label: t('chat.retry_send'), icon: 'refresh-outline', onPress: () => retryInInbox(id, menu.msg.id) },
        { show: !!held && !!page?.open, label: t('inbox.open_there', { name: appName }), icon: 'open-outline', onPress: openThere },
        {
          show: menu.msg.status === 'failed',
          label: t('chat.delete'),
          icon: 'trash-outline',
          onPress: () => dropFromInbox(id, [menu.msg.id]),
          destructive: true,
        },
      ]
    : [];

  const answered = replyTo ? byId.get(replyTo) : undefined;
  const tone = w.open && !w.soon ? colors.textSecondary : colors.danger;

  return (
    <>
      <ThreadView
        listRef={list}
        messages={bubbles}
        draw={draw}
        onEndReached={() => void loadOlder()}
        onScrollToIndexFailed={(info) => {
          list.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: true });
          setTimeout(() => list.current?.scrollToIndex({ index: info.index, viewPosition: 0.5, animated: true }), 250);
        }}
        header={
          <ThreadHeader
            avatar={thread ? <InboxPerson id={thread.id} name={name} app={app} size={40} /> : null}
            name={name}
            badge={thread?.muted ? <Ionicons name="volume-mute" size={14} color={colors.textMuted} /> : null}
            status={
              thread ? (
                <>
                  <Text style={[threadStyles.peerStatus, { color: colors.textSecondary }]} numberOfLines={1}>
                    {appName}
                  </Text>
                  <Ionicons name={w.open ? 'time-outline' : 'lock-closed-outline'} size={12} color={tone} />
                  <Text style={[threadStyles.peerStatus, styles.shrink, { color: tone }]} numberOfLines={1}>
                    {w.open ? t('inbox.window_short', { left: w.left }) : t('inbox.closed_short')}
                  </Text>
                </>
              ) : null
            }
            onPeer={thread ? () => setManaging(true) : undefined}
            peerLabel={thread ? t('inbox.manage', { name }) : undefined}
          >
            {thread ? <HeaderAction icon="ellipsis-vertical" label={t('inbox.manage', { name })} onPress={() => setManaging(true)} /> : null}
          </ThreadHeader>
        }
        first={
          page ? (
            <View style={threadStyles.threadHeader}>
              <View style={[threadStyles.e2eNotice, { backgroundColor: chat.systemBg || colors.surface }]}>
                <Ionicons name="lock-open-outline" size={12} color={chat.systemText || colors.textSecondary} />
                <Text style={[threadStyles.e2eNoticeText, { color: chat.systemText || colors.textSecondary }]}>
                  {t('inbox.notice', { name: appName })}
                </Text>
              </View>
            </View>
          ) : null
        }
        empty={
          page ? null : failed ? (
            <EmptyState
              icon={failed === 'gone' ? 'chatbubbles-outline' : 'cloud-offline-outline'}
              title={t(failed === 'gone' ? 'inbox.gone_title' : 'chats.action_failed_title')}
              description={t(failed === 'gone' ? 'inbox.gone_body' : 'chats.action_failed_body')}
            />
          ) : (
            <ActivityIndicator color={colors.primary} style={styles.loading} />
          )
        }
        bar={
          !page ? null : w.open ? (
            <ThreadComposer
              inputRef={field}
              value={text}
              onChange={setText}
              onSend={send}
              ready={!!text.trim() && !tooLong}
              placeholder={t('inbox.placeholder', { name: appName })}
              onAttach={can.photo ? () => void fromLibrary() : undefined}
              attachLabel={t('chat.attach_gallery')}
              onCamera={can.photo ? () => void fromCamera() : undefined}
              reply={answered ? quoteOfInbox(answered, name) : null}
              replyName={name}
              onDropReply={() => setReplyTo(null)}
              above={
                tooLong || w.soon ? (
                  <View style={[styles.warn, { backgroundColor: chat.systemBg || colors.surface }]}>
                    <Ionicons name={tooLong ? 'alert-circle-outline' : 'time-outline'} size={14} color={colors.danger} />
                    <Text style={[Typography.micro, styles.shrink, { color: colors.danger }]}>
                      {tooLong ? t('inbox.too_long', { name: appName }) : t('inbox.window_left', { left: w.left })}
                    </Text>
                  </View>
                ) : null
              }
            />
          ) : (
            <View style={[styles.closed, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <View style={styles.closedHead}>
                <Ionicons name="lock-closed-outline" size={18} color={colors.textSecondary} />
                <Text style={[Typography.bodyStrong, { color: colors.text }]}>{t('inbox.closed_title')}</Text>
              </View>
              <Text style={[Typography.callout, { color: colors.textSecondary }]}>{t('inbox.closed_body', { name: appName })}</Text>
              <PrimaryButton label={t('inbox.open_there', { name: appName })} variant="secondary" onPress={openThere} />
            </View>
          )
        }
      />

      {menu ? (
        <ThreadMenu
          target={menu}
          parts={partsOf(menu.msg)}
          items={items}
          reactions={held ? reactionPills(held) : undefined}
          onReact={held && can.react && w.open ? (emoji) => void react(menu.msg.id, emoji) : undefined}
          onClose={() => setMenu(null)}
        />
      ) : null}
      {viewer ? (
        <MediaViewer
          items={viewer.items}
          startIndex={viewer.at}
          onClose={() => setViewer(null)}
          onReply={
            answers
              ? (messageId) => {
                  setViewer(null);
                  if (byId.has(messageId)) answer(messageId);
                }
              : undefined
          }
        />
      ) : null}
      {editing ? <MediaEditor asset={editing} mode="send" limits={false} onCancel={() => setEditing(null)} onDone={edited} /> : null}
      <ManageInboxSheet thread={managing && thread ? thread : null} onClose={() => setManaging(false)} onOpenThere={page?.open ? openThere : undefined} />
    </>
  );
}

/** Something that only shows at the app itself: what it is, and the way there. */
function Attached({ kind, mine, app, onPress }: { kind: InboxKind; mine: boolean; app: string; onPress: () => void }) {
  const { colors, chat } = useTheme();
  const ink = bubbleInk(colors, chat, mine);
  const label = kind === 'other' ? t('inbox.kind_other') : inboxKindLabel(kind, mine)?.text;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.card, { backgroundColor: ink.fill }, pressed && styles.pressed]}
      accessibilityRole="link"
      accessibilityLabel={`${label}. ${t('inbox.open_there', { name: app })}`}
    >
      <Ionicons name={ICONS[kind] ?? 'attach-outline'} size={20} color={ink.accent} />
      <View style={styles.shrink}>
        <Text style={[Typography.label, { color: ink.text }]}>{label}</Text>
        <Text style={[Typography.caption, { color: ink.soft }]}>{t('inbox.open_there', { name: app })}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shrink: { flexShrink: 1 },
  loading: { marginTop: Spacing.xxl },
  warn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radii.pill,
    marginHorizontal: Spacing.lg,
  },
  closed: {
    margin: Spacing.md,
    padding: Spacing.lg,
    gap: Spacing.sm,
    borderRadius: Radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  closedHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.md,
    marginBottom: Spacing.xs,
  },
  pressed: { opacity: 0.7 },
});
