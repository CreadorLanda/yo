import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { InboxPerson } from '@/components/inbox/person';
import { EmptyState } from '@/components/ui/empty-state';
import { DRAG_AWAY, KEEP_KEYBOARD } from '@/components/ui/keyboard-away';
import { PrimaryButton } from '@/components/ui/primary-button';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { getInboxThread, replyInInbox, type InboxMessageDTO, type InboxPageDTO } from '@/data/api/inbox';
import { openElsewhere } from '@/data/browser';
import { putInboxThread, setInboxOnScreen, useInbox } from '@/data/inbox-store';
import { byteLength, inboxAppName, replyWindow } from '@/data/inbox-window';
import { dayBucket, listTime } from '@/data/time-labels';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

const ATTACHED = {
  photo: 'image-outline',
  video: 'videocam-outline',
  audio: 'mic-outline',
  file: 'document-outline',
  sticker: 'happy-outline',
  other: 'attach-outline',
} as const;

/** How often what is said is asked for while the conversation is on screen. */
const ASK_MS = 30_000;

/**
 * One conversation on Instagram or Facebook (#337). It can be answered for 24
 * hours after the other person last wrote; then it says so, and opens the app.
 */
export default function InboxThreadScreen() {
  const { colors, chat } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { inbox } = useInbox();
  const [page, setPage] = useState<InboxPageDTO | null>(null);
  const [failed, setFailed] = useState<'gone' | 'offline' | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState(Date.now());
  const asking = useRef(false);

  const load = useCallback(async () => {
    if (!id || asking.current) return;
    asking.current = true;
    try {
      const next = await getInboxThread(id);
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

  useFocusEffect(
    useCallback(() => {
      setInboxOnScreen(id ?? null);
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

  const thread = page?.thread ?? row;
  const app = thread?.app ?? '';
  const appName = inboxAppName(app);
  const name = thread?.name || t('inbox.someone');
  const w = replyWindow(thread ?? {}, now);
  const tooLong = !!page && byteLength(text.trim()) > page.max_bytes;

  const send = async () => {
    const body = text.trim();
    if (!body || sending || tooLong || !id) return;
    setSending(true);
    try {
      const { message, thread: after } = await replyInInbox(id, body);
      setText('');
      setPage((cur) => cur && { ...cur, thread: after, messages: [...cur.messages.filter((m) => m.id !== message.id), message] });
      putInboxThread(after);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : '';
      if (code === 'window_closed') {
        // What takes the place of the field says it.
        setPage((cur) => cur && { ...cur, thread: { ...cur.thread, reply_until: undefined } });
      } else if (code === 'reply_unknown') {
        // Sent twice is worse than not sent.
        showToast(t('inbox.reply_unknown', { name: appName }), 'error', 5200);
        void load();
      } else {
        showToast(t(code === 'try_later' ? 'inbox.try_later' : 'inbox.reply_failed', { name: appName }), 'error', 4200);
      }
    } finally {
      setSending(false);
    }
  };

  const openThere = () => {
    if (page?.open) void openElsewhere(page.open);
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        {thread ? <InboxPerson id={thread.id} name={name} app={app} size={36} /> : null}
        <View style={styles.grow}>
          <Text style={[Typography.bodyStrong, { color: colors.text }]} numberOfLines={1} accessibilityRole="header">
            {name}
          </Text>
          {thread ? (
            <Text style={[Typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>
              {t('inbox.on', { name: appName })}
            </Text>
          ) : null}
        </View>
        {page?.open ? (
          <Pressable
            onPress={openThere}
            hitSlop={10}
            accessibilityRole="link"
            accessibilityLabel={t('inbox.open_there', { name: appName })}
          >
            <Ionicons name="open-outline" size={22} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {!page ? (
        failed ? (
          <EmptyState
            icon={failed === 'gone' ? 'chatbubbles-outline' : 'cloud-offline-outline'}
            title={t(failed === 'gone' ? 'inbox.gone_title' : 'chats.action_failed_title')}
            description={t(failed === 'gone' ? 'inbox.gone_body' : 'chats.action_failed_body')}
          />
        ) : (
          <ActivityIndicator color={colors.primary} style={styles.loading} />
        )
      ) : (
        <KeyboardAvoidingView style={styles.grow} behavior="padding">
          {w.open ? (
            <View style={[styles.left, { backgroundColor: colors.surfaceMuted }]} accessibilityLiveRegion="polite">
              <Ionicons name="time-outline" size={16} color={w.soon ? colors.danger : colors.textSecondary} />
              <Text style={[Typography.caption, { color: w.soon ? colors.danger : colors.textSecondary }]}>
                {t('inbox.window_left', { left: w.left })}
              </Text>
            </View>
          ) : null}

          <FlatList
            inverted
            data={[...page.messages].reverse()}
            keyExtractor={(m) => m.id}
            keyboardDismissMode={DRAG_AWAY}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <Bubble message={item} app={appName} theirs={chat.bubbleTheirs || colors.surface} now={now} />
            )}
          />

          {w.open ? (
            <View style={[styles.composer, { borderTopColor: colors.border, backgroundColor: colors.background }]} {...KEEP_KEYBOARD}>
              <View style={styles.grow}>
                <TextInput
                  value={text}
                  onChangeText={setText}
                  placeholder={t('inbox.placeholder', { name: appName })}
                  placeholderTextColor={colors.textMuted}
                  multiline
                  style={[styles.input, { backgroundColor: colors.surfaceMuted, color: colors.text }]}
                />
                {tooLong ? (
                  <Text style={[Typography.micro, styles.long, { color: colors.danger }]}>{t('inbox.too_long', { name: appName })}</Text>
                ) : null}
              </View>
              <Pressable
                onPress={() => void send()}
                disabled={!text.trim() || sending || tooLong}
                style={[styles.send, { backgroundColor: text.trim() && !tooLong ? colors.primary : colors.surfaceMuted }]}
                accessibilityRole="button"
                accessibilityLabel={t('common.send')}
                accessibilityState={{ disabled: !text.trim() || sending || tooLong, busy: sending }}
              >
                {sending ? (
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                ) : (
                  <Ionicons name="send" size={18} color={text.trim() && !tooLong ? colors.onPrimary : colors.textMuted} />
                )}
              </Pressable>
            </View>
          ) : (
            <View style={[styles.closed, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
              <View style={styles.closedHead}>
                <Ionicons name="lock-closed-outline" size={18} color={colors.textSecondary} />
                <Text style={[Typography.bodyStrong, { color: colors.text }]}>{t('inbox.closed_title')}</Text>
              </View>
              <Text style={[Typography.callout, { color: colors.textSecondary }]}>{t('inbox.closed_body', { name: appName })}</Text>
              <PrimaryButton label={t('inbox.open_there', { name: appName })} variant="secondary" onPress={openThere} />
            </View>
          )}
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

function Bubble({ message, app, theirs, now }: { message: InboxMessageDTO; app: string; theirs: string; now: number }) {
  const { colors } = useTheme();
  const ink = message.mine ? colors.onPrimary : colors.text;
  const kind = message.attachment as keyof typeof ATTACHED | undefined;
  const at = new Date(message.at);
  const hour = at.toLocaleTimeString(getLocale(), { hour: '2-digit', minute: '2-digit' });
  const day = dayBucket(message.at, new Date(now)) === 'today' ? '' : `${listTime(message.at, new Date(now), getLocale(), t('chat.yesterday'))}, `;
  return (
    <View
      style={[
        styles.bubble,
        message.mine ? styles.mine : styles.their,
        { backgroundColor: message.mine ? colors.primary : theirs, borderColor: colors.border },
      ]}
    >
      {kind ? (
        <View style={styles.attached}>
          <Ionicons name={ATTACHED[kind] ?? ATTACHED.other} size={18} color={ink} />
          <Text style={[Typography.callout, { color: ink }]}>
            {t(`inbox.attached_${Object.hasOwn(ATTACHED, kind) ? kind : 'other'}`, { name: app })}
          </Text>
        </View>
      ) : null}
      {message.text ? <Text style={[Typography.body, { color: ink }]}>{message.text}</Text> : null}
      {!kind && !message.text ? (
        <Text style={[Typography.callout, { color: ink }]}>{t('inbox.attached_other', { name: app })}</Text>
      ) : null}
      <Text style={[Typography.micro, styles.time, { color: ink }]}>{`${day}${hour}`}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  grow: { flex: 1 },
  loading: { marginTop: Spacing.xxl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  list: { padding: Spacing.lg, gap: Spacing.sm },
  bubble: {
    maxWidth: '82%',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    gap: Spacing.xxs,
  },
  mine: { alignSelf: 'flex-end' },
  their: { alignSelf: 'flex-start' },
  attached: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  time: { alignSelf: 'flex-end', opacity: 0.75 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: { ...Typography.body, maxHeight: 120, borderRadius: Radii.xl, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  long: { paddingHorizontal: Spacing.md, paddingTop: Spacing.xxs },
  send: {
    width: Sizes.hitTarget,
    height: Sizes.hitTarget,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closed: { padding: Spacing.lg, gap: Spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  closedHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
