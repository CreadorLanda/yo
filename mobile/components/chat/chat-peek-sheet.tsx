import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PreviewLine } from '@/components/chat/preview-line';
import { SheetModal } from '@/components/ui/sheet';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { listMessages } from '@/data/api/messages';
import { getCurrentUser } from '@/data/auth-store';
import { type PeekContent, peekContent, selectPeek } from '@/data/chat-peek';
import { textOfBody } from '@/data/link-preview';
import { decryptMessageContent } from '@/data/message-map';
import { countParts, type PersonCounts } from '@/data/person-counts';
import { useLast } from '@/hooks/use-last';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

export type PeekTarget = {
  id: string;
  name: string;
  peerUserId?: string;
  isGroup: boolean;
  counts?: PersonCounts;
};

type Line = { id: number; mine: boolean; sender: string; at: string; content: PeekContent };

/**
 * The last three messages of a chat, from the list, without opening it (#500).
 *
 * It only reads: no read marker, no receipt, no disappearing timer start. The
 * list only offers it for a chat it would show, so a locked chat has none.
 */
export function ChatPeekSheet({
  target: asked,
  onClose,
  onOpen,
}: {
  target: PeekTarget | null;
  onClose: () => void;
  onOpen: (chatId: string) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [lines, setLines] = useState<Line[]>([]);

  const target = useLast(asked);
  const chatId = asked?.id;
  const peerUserId = asked?.peerUserId;
  useEffect(() => {
    if (!chatId) return;
    let cancelled = false;
    setState('loading');
    setLines([]);
    (async () => {
      try {
        const me = getCurrentUser()?.id ?? null;
        // A few more than three, so deleted ones do not leave it short.
        const page = await listMessages(chatId, 8);
        const picked = selectPeek(page ?? []);
        const out: Line[] = await Promise.all(
          picked.map(async (m) => {
            const isSealedKind = ['text', 'reply', 'image', 'video'].includes(m.message_type);
            const plain = isSealedKind
              ? await decryptMessageContent(m, me, peerUserId ?? null, { history: true }).catch(() => null)
              : null;
            return {
              id: m.id,
              mine: !!me && m.sender_id === me,
              sender: m.sender_name ?? '',
              at: new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              content: peekContent(m, plain, textOfBody),
            };
          }),
        );
        if (!cancelled) {
          setLines(out);
          setState('ready');
        }
      } catch {
        if (!cancelled) setState('failed');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [chatId, peerUserId]);

  if (!target) return null;
  const waiting = target.counts ? countParts(target.counts) : [];

  return (
    <SheetModal visible={asked != null} onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.md }]}
          onPress={(e) => e.stopPropagation()}
        >
          <SheetGlass color={colors.surface} />
          <View style={styles.handle}>
            <View style={[styles.handleBar, { backgroundColor: colors.border }]} />
          </View>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {target.name}
          </Text>
          {waiting.length > 0 ? (
            <Text style={[styles.waiting, { color: colors.textSecondary }]} numberOfLines={2}>
              {waiting.map((p) => t(p.key, { n: p.n })).join(' · ')}
            </Text>
          ) : null}

          <View style={styles.body}>
            {state === 'loading' ? (
              <ActivityIndicator color={colors.primary} />
            ) : state === 'failed' ? (
              <Text style={[styles.note, { color: colors.textSecondary }]}>{t('chats.peek_failed')}</Text>
            ) : lines.length === 0 ? (
              <Text style={[styles.note, { color: colors.textSecondary }]}>{t('chats.peek_empty')}</Text>
            ) : (
              lines.map((l) => (
                <View key={l.id} style={[styles.row, l.mine && styles.rowMine]}>
                  <View
                    style={[
                      styles.bubble,
                      { backgroundColor: l.mine ? colors.primary : colors.surfaceMuted },
                    ]}
                  >
                    {target.isGroup && !l.mine && l.sender ? (
                      <Text style={[styles.sender, { color: colors.textSecondary }]} numberOfLines={1}>
                        {l.sender}
                      </Text>
                    ) : null}
                    <PreviewLine
                      icon={l.content.kind === 'label' ? l.content.icon : undefined}
                      text={lineText(l.content)}
                      style={[styles.text, { color: l.mine ? colors.onPrimary : colors.text }]}
                      numberOfLines={4}
                    />
                    <Text style={[styles.time, { color: l.mine ? colors.onPrimary : colors.textSecondary }]}>
                      {l.at}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          <Text style={[styles.note, { color: colors.textSecondary }]}>{t('chats.peek_note')}</Text>
          <Pressable
            onPress={() => onOpen(target.id)}
            style={({ pressed }) => [styles.open, { backgroundColor: colors.primary }, pressed && { opacity: 0.85 }]}
            accessibilityRole="button"
            accessibilityLabel={t('chats.peek_open')}
          >
            <Ionicons name="chatbubble-outline" size={18} color={colors.onPrimary} />
            <Text style={[styles.openLabel, { color: colors.onPrimary }]}>{t('chats.peek_open')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </SheetModal>
  );
}

function lineText(c: PeekContent): string {
  switch (c.kind) {
    case 'text':
      return c.text;
    case 'label':
      return c.caption || t(c.key);
    default:
      return t('chat.message');
  }
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: Radii.xxl,
    borderTopRightRadius: Radii.xxl,
    paddingTop: Spacing.lg,
    overflow: 'hidden',
  },
  handle: { alignItems: 'center', paddingBottom: Spacing.sm },
  handleBar: { width: 36, height: 4, borderRadius: 2 },
  title: { ...Typography.h3, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.xs },
  waiting: { ...Typography.caption, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.sm },
  body: { paddingHorizontal: Spacing.xl, paddingVertical: Spacing.md, gap: Spacing.sm, minHeight: 96, justifyContent: 'center' },
  row: { flexDirection: 'row', justifyContent: 'flex-start' },
  rowMine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '85%', borderRadius: Radii.lg, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm },
  sender: { ...Typography.micro, marginBottom: 2 },
  text: { ...Typography.body },
  time: { ...Typography.micro, alignSelf: 'flex-end', marginTop: 2, opacity: 0.7 },
  note: { ...Typography.caption, textAlign: 'center', paddingHorizontal: Spacing.xl, paddingBottom: Spacing.sm },
  open: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radii.lg,
  },
  openLabel: { ...Typography.callout, fontWeight: '600' },
});
