import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ForwardPicker } from '@/components/chat/forward-picker';
import { DraftLinkPreview } from '@/components/chat/link-preview-card';
import { SharedPreview } from '@/components/share/shared-preview';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { ChatDTO } from '@/data/api/messages';
import { displayChatName } from '@/data/chat-identity';
import { getCachedChat, refreshChats } from '@/data/chat-store';
import { appAlert } from '@/data/dialog-store';
import { importWaits } from '@/data/incoming-imports';
import { finishShare, useIncomingShare, type IncomingShare } from '@/data/incoming-share';
import { addIncomingStickerFile, isStickerFileUrl } from '@/data/incoming-sticker-files';
import { firstLink, type LinkPreview } from '@/data/link-preview';
import { fetchLinkPreview } from '@/data/link-preview-fetch';
import { chatRefuses, kindOf, SHARE_MAX_FILES, storyFiles, storyOffer, wireTypes } from '@/data/share-in';
import { prepareForStory } from '@/data/share-prepare';
import { prepareShared, queueShared } from '@/data/share-send';
import { showToast } from '@/data/toast-store';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * Where something shared from another app goes: conversations, the story, or
 * both. The same list as forwarding, with what is being sent above it. It is a
 * screen and not a sheet, so that the app lock and a call stay on top of it.
 */
export default function ShareScreen() {
  const share = useIncomingShare();
  const left = useRef(false);

  const leave = useCallback((to?: string) => {
    if (left.current) return;
    left.current = true;
    if (to) router.replace(to as never);
    else if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);

  // Nothing came after all, the session it was for is gone, or it was a
  // conversation to import.
  useEffect(() => {
    if (!share) leave(importWaits() ? '/whatsapp-import' : undefined);
  }, [share, leave]);

  return share ? <ShareTo key={share.id} share={share} leave={leave} /> : null;
}

const nameOf = (chatId: string) => {
  const chat = getCachedChat(chatId);
  return chat ? displayChatName(chat, t('chats.saved_messages'), t('chats.unknown')) : t('chats.unknown');
};

function ShareTo({ share, leave }: { share: IncomingShare; leave: (to?: string) => void }) {
  const { colors } = useTheme();
  const files = share.files.slice(0, SHARE_MAX_FILES);
  const [words, setWords] = useState<string | null>(null);
  const text = words ?? share.text ?? '';
  const [toStory, setToStory] = useState(false);
  const [busy, setBusy] = useState('');
  const working = useRef(false);

  const hasMedia = files.some((f) => kindOf(f) !== 'document');
  const link = useLinkCard(hasMedia ? null : firstLink(text));
  const offer = storyOffer(files, text);
  const types = wireTypes(files, text);
  const nothing = !share.receiving && files.length === 0 && !text.trim();
  const stickers = files.length > 0 && files.every((f) => isStickerFileUrl(f.uri));

  const refuses = (chat: ChatDTO) => {
    if (chat.status === 'pending') return t('share_in.pending');
    return chatRefuses(chat.privacy, types) ? t('share_in.refused') : null;
  };

  const close = () => {
    finishShare();
    leave();
  };

  const makeStickers = () => {
    for (const file of files) addIncomingStickerFile(file.uri);
    finishShare(true);
    leave('/stickers');
  };

  /** The story editor's address, with everything it opens with. Null when nothing could be read. */
  const storyRoute = async (): Promise<string | null> => {
    const params = new URLSearchParams();
    const [first, ...more] = (await Promise.all(storyFiles(files).map(prepareForStory))).flatMap((item) => item ?? []);
    if (!first && files.length > 0) return null;
    if (first) {
      params.set('forwardMedia', first.uri);
      params.set('forwardKind', first.kind);
      if (first.durationMs) params.set('forwardMs', String(first.durationMs));
      if (more.length > 0) params.set('forwardMore', JSON.stringify(more));
    }
    if (text.trim()) params.set('forwardText', text.trim());
    return `/camera?${params.toString()}`;
  };

  const send = async (chatIds: string[]) => {
    if (working.current || nothing || share.receiving) return;
    working.current = true;
    setBusy(t('share_in.preparing'));
    try {
      let behind: string[] = [];
      if (chatIds.length > 0) {
        const { jobs, notSent } = await prepareShared(files, (count) => {
          if (files.length > 1) setBusy(t('share_in.preparing_count', { count, total: files.length }));
        });
        behind = notSent.map(({ file, why }) => t(`share_in.behind_${why}`, { name: file.name }));
        // Words alone, without the file they were written for, say something else.
        if (files.length > 0 && jobs.length === 0) {
          appAlert(t('share_in.nothing_title'), behind.slice(0, 5).join('\n'));
          setBusy('');
          return;
        }
        await queueShared(chatIds, jobs, text, link.preview, (chatId) =>
          showToast(t('share_in.failed', { name: nameOf(chatId) }), 'error', 5000),
        );
        void refreshChats().catch(() => {});
      }

      const story = toStory && offer !== 'none' ? await storyRoute() : null;
      if (behind.length > 0) appAlert(t('share_in.behind_title'), behind.slice(0, 5).join('\n'));
      else if (toStory && !story) appAlert(t('share_in.nothing_title'), t('share_in.story_unreadable'));
      if (chatIds.length > 1 || (story && chatIds.length > 0)) {
        showToast(
          chatIds.length > 1
            ? t('share_in.sending', { count: chatIds.length })
            : t('share_in.sending_one', { name: nameOf(chatIds[0]) }),
        );
      }
      if (story) {
        finishShare(true);
        leave(story);
      } else if (chatIds.length === 1) {
        finishShare();
        leave(`/chat/${chatIds[0]}`);
      } else if (chatIds.length > 1) {
        finishShare();
        leave();
      } else setBusy('');
    } catch {
      setBusy('');
      appAlert(t('chats.action_failed_title'), t('chats.action_failed_body'));
    } finally {
      working.current = false;
    }
  };

  const note = [
    files.length > 1 ? t('share_in.files', { count: files.length }) : '',
    share.files.length > files.length ? t('share_in.first_files', { count: SHARE_MAX_FILES }) : '',
  ].filter(Boolean).join(' · ');

  return (
    <ForwardPicker
      screen
      count={1}
      title={t('share_in.title')}
      note={note || undefined}
      top={<SharedPreview files={files} receiving={share.receiving} />}
      onClose={close}
      onPick={() => {}}
      onPickMany={(ids) => void send(ids)}
      story={
        offer === 'none'
          ? undefined
          : {
              picked: toStory,
              onToggle: () => setToStory((on) => !on),
              name: t('share_in.story'),
              hint: t(offer === 'some' ? 'share_in.story_some' : 'share_in.story_hint'),
              only: t('share_in.story_only'),
            }
      }
      extra={
        stickers ? (
          <Pressable
            onPress={makeStickers}
            disabled={!!busy}
            accessibilityRole="button"
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}
          >
            <View style={[styles.icon, { backgroundColor: colors.surfaceMuted }]}>
              <Ionicons name="happy-outline" size={22} color={colors.primary} />
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.name, { color: colors.text }]}>{t('share_in.to_stickers')}</Text>
              <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('share_in.to_stickers_hint')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ) : null
      }
      refuses={refuses}
      disabled={nothing || share.receiving}
      busy={busy || undefined}
      empty={t('share_in.no_chats')}
      words={
        share.receiving ? null : (
          <View style={styles.words}>
            {link.url ? <DraftLinkPreview preview={link.preview} loading={link.loading} onDismiss={link.dismiss} /> : null}
            <TextInput
              value={text}
              onChangeText={setWords}
              editable={!busy}
              multiline
              placeholder={t(hasMedia ? 'share_in.caption' : 'share_in.message')}
              accessibilityLabel={t(hasMedia ? 'share_in.caption' : 'share_in.message')}
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceMuted }]}
            />
          </View>
        )
      }
    />
  );
}

/** The card of the first link in the words, as the chat makes it while writing. */
function useLinkCard(url: string | null) {
  const [found, setFound] = useState<{ url: string; preview: LinkPreview | null } | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const wanted = url && url !== dismissed ? url : null;
  useEffect(() => {
    if (!wanted) return;
    let alive = true;
    // Not for each letter of an address being written.
    const timer = setTimeout(() => {
      void fetchLinkPreview(wanted).then((preview) => alive && setFound({ url: wanted, preview }));
    }, 400);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [wanted]);
  const here = wanted && found?.url === wanted ? found : null;
  return {
    url: wanted,
    preview: here?.preview ?? null,
    loading: !!wanted && !here,
    dismiss: () => setDismissed(url),
  };
}

const styles = StyleSheet.create({
  words: { gap: Spacing.sm },
  input: {
    ...Typography.body,
    fontSize: 15,
    minHeight: 42,
    maxHeight: 110,
    borderRadius: Radii.xl,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm + 2,
    paddingBottom: Spacing.sm + 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radii.md,
  },
  icon: { width: 44, height: 44, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  rowText: { flex: 1, gap: 2 },
  name: { ...Typography.body, fontSize: 15, fontWeight: '600' },
  hint: { ...Typography.caption },
});
