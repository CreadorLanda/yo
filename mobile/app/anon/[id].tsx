import Ionicons from '@expo/vector-icons/Ionicons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioRecorder,
} from 'expo-audio';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnonMedia } from '@/components/anon/anon-media';
import { Avatar } from '@/components/ui/avatar';
import { DRAG_AWAY, KEEP_KEYBOARD, closeKeyboard } from '@/components/ui/keyboard-away';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { FlatList as SheetList, SheetModal } from '@/components/ui/sheet';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import {
  blockAnon,
  getAnon,
  leaveAnon,
  listAnonMessages,
  markAnonRead,
  removeAnonParticipant,
  reportAnon,
  revealAnon,
  rotateAnonInvite,
  sendAnonMessage,
  updateAnon,
  uploadAnonMedia,
  type AnonConversation,
  type AnonMessage,
  type AnonParticipant,
} from '@/data/api/anon';
import { setAppAudioMode } from '@/data/audio-mode';
import { useHoldCapture } from '@/data/capture-hold';
import { keepRealtime } from '@/data/realtime-socket';
import { anonInviteLink } from '@/data/anon-link';
import {
  ANON_TTL_OPTIONS,
  conversationTitle,
  liveMessages,
  mergeMessages,
  participantLabel,
  remainingLabel,
  ttlLabel,
} from '@/data/anon-model';
import { markAnonSeen, purgeAnonFiles, refreshAnon } from '@/data/anon-store';
import { appAlert, appPrompt } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * One anonymous conversation (#514). Everything about who someone is comes
 * from the server's participant view: an alias arrives with no user id, so
 * there is nothing on this screen that could show one.
 */
export default function AnonConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors, chat, isDark } = useTheme();
  const [conv, setConv] = useState<AnonConversation | null>(null);
  const [messages, setMessages] = useState<AnonMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [, setTick] = useState(0);
  const listRef = useRef<FlatList<AnonMessage>>(null);
  const lastId = useRef(0);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  useHoldCapture('microphone', recording);

  const byParticipant = useMemo(() => {
    const m = new Map<string, AnonParticipant>();
    for (const p of conv?.participants ?? []) m.set(p.id, p);
    return m;
  }, [conv]);

  const loadConv = useCallback(async () => {
    if (!id) return;
    try {
      setConv(await getAnon(id));
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) router.back();
    }
  }, [id]);

  const loadMessages = useCallback(async () => {
    if (!id) return;
    try {
      const incoming = await listAnonMessages(id, lastId.current);
      if (incoming.length === 0) return;
      lastId.current = incoming[incoming.length - 1].id;
      setMessages((cur) => mergeMessages(cur, incoming));
    } catch {
      /* realtime or the next focus brings it */
    }
  }, [id]);

  useEffect(() => {
    if (!id) return;
    markAnonSeen(id);
    void loadConv();
    void loadMessages();
  }, [id, loadConv, loadMessages]);

  // Live updates on this conversation only.
  useEffect(() => {
    if (!id) return;
    // Kept alive across drops and the background; a reconnect reloads what
    // may have arrived while it was down (#544).
    return keepRealtime(
      (ev) => {
        if (!ev?.type?.startsWith('anon.') || ev.chat_id !== id) return;
        if (ev.type === 'anon.message') void loadMessages();
        else if (ev.type === 'anon.removed') router.back();
        else void loadConv();
      },
      () => {
        void loadConv();
        void loadMessages();
      },
    );
  }, [id, loadConv, loadMessages]);

  // A message left on screen goes when it expires, and so does its file.
  useEffect(() => {
    const timer = setInterval(() => {
      setMessages((cur) => {
        const alive = liveMessages(cur);
        if (alive.length !== cur.length) purgeAnonFiles(alive, cur);
        return alive.length === cur.length ? cur : alive;
      });
      setTick((n) => n + 1);
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  // Read up to the newest message.
  useEffect(() => {
    const last = messages[messages.length - 1];
    if (id && last) void markAnonRead(id, last.id).catch(() => {});
  }, [id, messages]);

  const sendFailed = (e: unknown) =>
    showToast(
      e instanceof ApiError && e.status === 429 ? t('anon_conv.rate_limited') : t('anon_conv.send_failed'),
      'error',
    );

  const send = async (body: string, mediaId?: string) => {
    if (!id) return;
    setSending(true);
    try {
      const m = await sendAnonMessage(id, body, mediaId);
      lastId.current = Math.max(lastId.current, m.id);
      setMessages((cur) => mergeMessages(cur, [m]));
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    } catch (e) {
      sendFailed(e);
      throw e;
    } finally {
      setSending(false);
    }
  };

  const sendText = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setText('');
    await send(body).catch(() => setText(body));
  };

  const attach = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.85,
      exif: false,
      videoMaxDuration: 120,
    });
    if (res.canceled || !res.assets[0]) return;
    const a = res.assets[0];
    setSending(true);
    try {
      let mediaId: string;
      if (a.type === 'video') {
        mediaId = await uploadAnonMedia({
          uri: a.uri,
          kind: 'video',
          mimeType: a.mimeType ?? 'video/mp4',
          width: a.width,
          height: a.height,
          durationMs: a.duration ?? undefined,
        });
      } else {
        // Re-encoded so the file carries no EXIF: no location, no camera,
        // no date it was taken.
        const rendered = await ImageManipulator.manipulate(a.uri).renderAsync();
        const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
        mediaId = await uploadAnonMedia({
          uri: saved.uri,
          kind: 'image',
          mimeType: 'image/jpeg',
          width: saved.width,
          height: saved.height,
        });
      }
      await send(text.trim(), mediaId);
      setText('');
    } catch (e) {
      sendFailed(e);
    } finally {
      setSending(false);
    }
  };

  const toggleRecord = async () => {
    if (!recording) {
      const perm = await requestRecordingPermissionsAsync().catch(() => null);
      if (!perm?.granted) return;
      await setAppAudioMode({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
      return;
    }
    setRecording(false);
    try {
      await recorder.stop();
      await setAppAudioMode({ allowsRecording: false, playsInSilentMode: true });
      const uri = recorder.uri;
      if (!uri) return;
      setSending(true);
      const mediaId = await uploadAnonMedia({
        uri,
        kind: 'audio',
        mimeType: 'audio/m4a',
        durationMs: Math.round((recorder.currentTime ?? 0) * 1000) || undefined,
      });
      await send('', mediaId);
    } catch (e) {
      sendFailed(e);
    } finally {
      setSending(false);
    }
  };

  // ── actions ────────────────────────────────────────────────────────────

  const reveal = () => {
    if (!id || !conv) return;
    const dm = conv.kind === 'dm';
    appAlert(dm ? t('anon_conv.reveal_dm') : t('anon_conv.reveal'), dm ? t('anon_conv.reveal_dm_confirm') : t('anon_conv.reveal_confirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: dm ? t('anon_conv.reveal_dm') : t('anon_conv.reveal'),
        onPress: () =>
          void revealAnon(id)
            .then(({ chat_id }) => {
              void loadConv();
              if (chat_id) router.replace(`/chat/${chat_id}`);
            })
            .catch(() => {}),
      },
    ]);
  };

  const shareLink = async (c: AnonConversation) => {
    if (!c.invite_token) return;
    await Share.share({ message: anonInviteLink(c.invite_token) }).catch(() => {});
  };

  const newLink = () => {
    if (!id) return;
    void rotateAnonInvite(id)
      .then((c) => {
        setConv(c);
        showToast(t('anon_conv.new_link_done'), 'success');
      })
      .catch(() => {});
  };

  const changeExpiry = () => {
    if (!id) return;
    appAlert(t('anon_conv.change_expiry'), undefined, [
      ...ANON_TTL_OPTIONS.map((s) => ({
        text: ttlLabel(s),
        onPress: () =>
          void updateAnon(id, { ttl_seconds: s })
            .then((c) => {
              setConv(c);
              showToast(t('anon_conv.expiry_changed', { ttl: ttlLabel(s) }), 'success');
            })
            .catch(() => {}),
      })),
      { text: t('common.cancel'), style: 'cancel' as const },
    ]);
  };

  const report = (participantId?: string, messageIds?: number[]) => {
    if (!id) return;
    appPrompt(t('anon_conv.report'), {
      placeholder: t('anon_conv.report_reason'),
      multiline: true,
      submitLabel: t('anon_conv.report'),
      cancelLabel: t('common.cancel'),
      onSubmit: async (reason) => {
        try {
          await reportAnon(id, { reason, participant_id: participantId, message_ids: messageIds });
          showToast(t('anon_conv.report_sent'), 'success');
          return true;
        } catch {
          return false;
        }
      },
    });
  };

  const block = () => {
    if (!id) return;
    appAlert(t('anon_conv.block'), t('anon_conv.block_confirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('anon_conv.block'),
        style: 'destructive',
        onPress: () =>
          void blockAnon(id)
            .then(() => {
              void refreshAnon();
              router.back();
            })
            .catch(() => {}),
      },
    ]);
  };

  const leave = () => {
    if (!id) return;
    appAlert(t('anon_conv.leave'), t('anon_conv.leave_confirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('anon_conv.leave'),
        style: 'destructive',
        onPress: () =>
          void leaveAnon(id)
            .then(() => {
              void refreshAnon();
              router.back();
            })
            .catch(() => {}),
      },
    ]);
  };

  const remove = (p: AnonParticipant, ban: boolean) => {
    if (!id) return;
    appAlert(ban ? t('anon_conv.ban') : t('anon_conv.remove'), t('anon_conv.remove_confirm', { name: participantLabel(p) }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: ban ? t('anon_conv.ban') : t('anon_conv.remove'),
        style: 'destructive',
        onPress: () =>
          void removeAnonParticipant(id, p.id, ban)
            .then(loadConv)
            .catch(() => {}),
      },
    ]);
  };

  const openMenu = () => {
    if (!conv) return;
    const isAdmin = conv.me.role === 'admin';
    const group = conv.kind === 'group';
    const buttons: { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }[] = [];
    if (group) buttons.push({ text: t('anon_conv.members', { count: conv.participants?.length ?? 0 }), onPress: () => setShowMembers(true) });
    if (group && isAdmin && conv.invite_token) {
      buttons.push({ text: t('anon_conv.share_link'), onPress: () => void shareLink(conv) });
      buttons.push({ text: t('anon_conv.new_link'), onPress: newLink });
    }
    if (!group || isAdmin) buttons.push({ text: t('anon_conv.change_expiry'), onPress: changeExpiry });
    if (!conv.me.revealed) buttons.push({ text: group ? t('anon_conv.reveal') : t('anon_conv.reveal_dm'), onPress: reveal });
    buttons.push({ text: t('anon_conv.report'), onPress: () => report() });
    if (!group) buttons.push({ text: t('anon_conv.block'), style: 'destructive', onPress: block });
    buttons.push({ text: t('anon_conv.leave'), style: 'destructive', onPress: leave });
    buttons.push({ text: t('common.cancel'), style: 'cancel' });
    appAlert(conversationTitle(conv), undefined, buttons);
  };

  // ── render ─────────────────────────────────────────────────────────────

  if (!conv) {
    return (
      <SafeAreaView style={[styles.safe, styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  const peerRevealedWaiting = conv.kind === 'dm' && conv.me.revealed && !conv.chat_id;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <ScreenBackdrop />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('common.back')}>
          <Ionicons name="chevron-back" size={26} color={colors.text} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {conversationTitle(conv)}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
            {conv.me.anonymous ? `${t('anon_conv.you')}: ${participantLabel(conv.me)} · ` : ''}
            {ttlLabel(conv.ttl_seconds)}
          </Text>
        </View>
        <Pressable onPress={openMenu} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('common.more')}>
          <Ionicons name="ellipsis-vertical" size={22} color={colors.text} />
        </Pressable>
      </View>

      <View style={[styles.banner, { backgroundColor: colors.surfaceMuted }]}>
        <Ionicons name="lock-open-outline" size={14} color={colors.textSecondary} />
        <Text style={[styles.bannerText, { color: colors.textSecondary }]}>
          {t('anon_conv.not_e2ee')} {t('anon_conv.disappear', { ttl: ttlLabel(conv.ttl_seconds) })}
        </Text>
      </View>
      {conv.chat_id ? (
        <Pressable
          onPress={() => router.replace(`/chat/${conv.chat_id}`)}
          style={[styles.graduate, { backgroundColor: colors.primary }]}
          accessibilityRole="button"
        >
          <Text style={[styles.graduateText, { color: colors.onPrimary }]}>{t('anon_conv.open_chat')}</Text>
        </Pressable>
      ) : peerRevealedWaiting ? (
        <Text style={[styles.waiting, { color: colors.textSecondary }]}>{t('anon_conv.revealed_waiting')}</Text>
      ) : null}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          keyboardDismissMode={DRAG_AWAY}
          keyboardShouldPersistTaps="handled"
          ref={listRef}
          data={liveMessages(messages)}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const from = byParticipant.get(item.participant_id);
            const mine = item.participant_id === conv.me.id;
            const left = remainingLabel(item.expires_at);
            return (
              <Pressable
                onLongPress={mine ? undefined : () => report(item.participant_id, [item.id])}
                style={[styles.msgRow, mine && styles.msgRowMine]}
              >
                {!mine ? (
                  from && !from.anonymous ? (
                    <Avatar uri={from.avatar_uri} id={from.user_id} username={from.username} size={28} />
                  ) : (
                    <View style={[styles.mask, { backgroundColor: colors.surfaceMuted }]}>
                      <Ionicons name="eye-off" size={14} color={colors.textSecondary} />
                    </View>
                  )
                ) : null}
                <View
                  style={[
                    styles.bubble,
                    { backgroundColor: mine ? colors.primary : chat.bubbleTheirs || colors.surface, borderColor: colors.border },
                  ]}
                >
                  {!mine && conv.kind === 'group' ? (
                    <Text style={[styles.sender, { color: colors.primary }]}>{participantLabel(from)}</Text>
                  ) : null}
                  {item.media ? <AnonMedia message={item} /> : null}
                  {item.body ? (
                    <Text style={[styles.body, { color: mine ? colors.onPrimary : colors.text }]}>{item.body}</Text>
                  ) : null}
                  {left ? (
                    <Text style={[styles.expiry, { color: mine ? colors.onPrimary : colors.textMuted }]}>
                      {t('anon_conv.expires_in', { time: left })}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          }}
        />

        <View style={[styles.composer, { borderTopColor: colors.border, backgroundColor: colors.background }]} {...KEEP_KEYBOARD}>
          <Pressable
            onPress={() => void attach()}
            disabled={sending || recording}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t('anon_conv.attach_photo')}
          >
            <Ionicons name="image-outline" size={24} color={colors.textSecondary} />
          </Pressable>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={recording ? t('anon_conv.stop_record') : t('anon_conv.placeholder')}
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={2000}
            editable={!recording}
            style={[styles.input, { backgroundColor: colors.surfaceMuted, color: colors.text }]}
          />
          {text.trim() ? (
            <Pressable
              onPress={() => void sendText()}
              disabled={sending}
              style={[styles.send, { backgroundColor: colors.primary }]}
              accessibilityRole="button"
              accessibilityLabel={t('common.send')}
            >
              <Ionicons name="send" size={18} color={colors.onPrimary} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => void toggleRecord()}
              disabled={sending}
              style={[styles.send, { backgroundColor: recording ? colors.danger : colors.surfaceMuted }]}
              accessibilityRole="button"
              accessibilityLabel={recording ? t('anon_conv.stop_record') : t('anon_conv.record')}
            >
              {sending ? (
                <ActivityIndicator size="small" color={colors.textSecondary} />
              ) : (
                <Ionicons name={recording ? 'stop' : 'mic'} size={18} color={recording ? colors.onPrimary : colors.textSecondary} />
              )}
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>

      <MembersSheet
        visible={showMembers}
        conv={conv}
        onClose={() => setShowMembers(false)}
        onRemove={(p, ban) => {
          setShowMembers(false);
          remove(p, ban);
        }}
        onReport={(p) => {
          setShowMembers(false);
          report(p.id);
        }}
      />
    </SafeAreaView>
  );
}

/** Who is in the group, as aliases or names. Admins can remove an alias without learning who it is. */
function MembersSheet({
  visible,
  conv,
  onClose,
  onRemove,
  onReport,
}: {
  visible: boolean;
  conv: AnonConversation;
  onClose: () => void;
  onRemove: (p: AnonParticipant, ban: boolean) => void;
  onReport: (p: AnonParticipant) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const isAdmin = conv.me.role === 'admin';
  const people = conv.participants ?? [];
  return (
    <SheetModal visible={visible} onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <View style={styles.sheetWrap}>
          <Pressable style={[styles.sheet, { paddingBottom: Spacing.xl + insets.bottom }]} onPress={closeKeyboard}>
            <SheetGlass color={colors.surface} />
            <Text style={[styles.title, { color: colors.text }]}>{t('anon_conv.members', { count: people.length })}</Text>
            <SheetList
              keyboardDismissMode={DRAG_AWAY}
              keyboardShouldPersistTaps="handled"
              data={people}
              keyExtractor={(p) => p.id}
              style={{ flexGrow: 0 }}
              renderItem={({ item: p }) => (
                <View style={styles.memberRow}>
                  {p.anonymous ? (
                    <View style={[styles.mask, { backgroundColor: colors.surfaceMuted }]}>
                      <Ionicons name="eye-off" size={14} color={colors.textSecondary} />
                    </View>
                  ) : (
                    <Avatar uri={p.avatar_uri} id={p.user_id} username={p.username} size={28} />
                  )}
                  <Text style={[styles.memberName, { color: colors.text }]} numberOfLines={1}>
                    {participantLabel(p)}
                    {p.is_me ? ` (${t('anon_conv.you')})` : ''}
                    {p.role === 'admin' ? ` · ${t('anon_conv.admin')}` : ''}
                  </Text>
                  {!p.is_me ? (
                    <Pressable onPress={() => onReport(p)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('anon_conv.report')}>
                      <Ionicons name="flag-outline" size={18} color={colors.textSecondary} />
                    </Pressable>
                  ) : null}
                  {isAdmin && !p.is_me && p.role !== 'admin' ? (
                    <>
                      <Pressable onPress={() => onRemove(p, false)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('anon_conv.remove')}>
                        <Ionicons name="person-remove-outline" size={18} color={colors.danger} />
                      </Pressable>
                      <Pressable onPress={() => onRemove(p, true)} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('anon_conv.ban')}>
                        <Ionicons name="ban-outline" size={18} color={colors.danger} />
                      </Pressable>
                    </>
                  ) : null}
                </View>
              )}
            />
          </Pressable>
        </View>
      </Pressable>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerText: { flex: 1 },
  title: { ...Typography.h3 },
  subtitle: { ...Typography.caption },
  banner: {
    flexDirection: 'row',
    gap: Spacing.xs,
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: Radii.md,
  },
  bannerText: { ...Typography.micro, flex: 1 },
  graduate: { margin: Spacing.lg, marginBottom: 0, minHeight: 44, borderRadius: Radii.lg, alignItems: 'center', justifyContent: 'center' },
  graduateText: { ...Typography.bodyStrong },
  waiting: { ...Typography.caption, textAlign: 'center', marginTop: Spacing.sm },
  list: { padding: Spacing.lg, gap: Spacing.sm },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.xs, maxWidth: '85%' },
  msgRowMine: { alignSelf: 'flex-end' },
  mask: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  bubble: { padding: Spacing.sm, borderRadius: Radii.lg, gap: Spacing.xs, borderWidth: StyleSheet.hairlineWidth },
  sender: { ...Typography.label },
  body: { ...Typography.body },
  expiry: { ...Typography.micro, opacity: 0.8, alignSelf: 'flex-end' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: { ...Typography.body, flex: 1, maxHeight: 120, borderRadius: Radii.xl, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  scrim: { flex: 1, },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xl,
    gap: Spacing.sm,
    maxHeight: '75%',
    overflow: 'hidden',
  },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.sm },
  memberName: { ...Typography.body, flex: 1 },
});
