import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { KeyboardAvoidingView as ScreenKeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { DRAG_AWAY, Modal } from '@/components/ui/keyboard-away';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { ChatDTO } from '@/data/api/messages';
import { displayChatName } from '@/data/chat-identity';
import { useChats } from '@/data/chat-store';
import { FORWARD_MAX_TARGETS, toggleForwardTarget } from '@/data/forward-targets';
import { Avatar } from '@/components/ui/avatar';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';

/**
 * Pick where to forward something.
 *
 * Lifted out of the chat screen so channels can use it too. It knows nothing
 * about what is being forwarded — only how many items there are, so it can
 * say so — which is what lets a chat message and a channel post share it
 * without either one growing a special case in here.
 */
export function ForwardPicker({
  count,
  note,
  excludeChatId,
  only,
  onClose,
  onPick,
  onPickMany,
  onPickStory,
  title,
  screen,
  top,
  story,
  extra,
  refuses,
  words,
  busy,
  disabled,
  empty,
}: {
  /** How many items are being forwarded. Zero keeps the sheet closed. */
  count: number;
  /** Said beside how many there are, when not all of what was chosen goes. */
  note?: string;
  /** Hidden from the list — forwarding into the chat you are already in. */
  excludeChatId?: string;
  /** Just the groups, or just the chats with one person. */
  only?: 'direct' | 'group';
  onClose: () => void;
  onPick: (chatId: string) => void;
  /**
   * When given, the list selects up to five conversations and sends once,
   * instead of sending to the first one tapped (#602).
   */
  onPickMany?: (chatIds: string[]) => void;
  /** Absent when the content cannot become a story. */
  onPickStory?: () => void;
  /** Heading; "Forward" when absent. */
  title?: string;
  /** It is a screen already, not a sheet over one: something shared from another app. */
  screen?: boolean;
  /** Under the heading: what is being sent. */
  top?: ReactNode;
  /** The story as one more place to tick, with the conversations, in place of `onPickStory`. */
  story?: {
    picked: boolean;
    onToggle: () => void;
    name: string;
    hint: string;
    /** The send button's words when it is the only place ticked. */
    only: string;
  };
  /** One more row under the story. */
  extra?: ReactNode;
  /** Why a conversation cannot take this, or null when it can. */
  refuses?: (chat: ChatDTO) => string | null;
  /** Above the send button: a field for words of one's own. */
  words?: ReactNode;
  /** Being made ready: nothing can be changed or sent twice. */
  busy?: string;
  /** There is nothing to send yet. */
  disabled?: boolean;
  /** Said where the conversations would be, for someone who has none yet. */
  empty?: string;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const { chats } = useChats();
  const [picked, setPicked] = useState<string[]>([]);
  const [full, setFull] = useState(false);

  useEffect(() => {
    if (count === 0) {
      setQuery('');
      setPicked([]);
      setFull(false);
    }
  }, [count]);

  // Real chats from the store — forwarding to a fixture went nowhere.
  // Groups are included: they are chats with type 'group'.
  const list = chats
    .filter((c) => c.id !== excludeChatId && (!only || (c.type === 'group') === (only === 'group')))
    .map((c) => ({
      id: c.id,
      name: displayChatName(c, t('chats.saved_messages'), 'Chat'),
      username: c.peer_username ? `@${c.peer_username.replace(/^@/, '')}` : '',
      avatarUri: c.avatar_url ?? '',
      isGroup: c.type === 'group',
      refused: refuses?.(c) ?? null,
    }))
    .filter((c) => c.name.toLowerCase().includes(query.trim().toLowerCase()));

  const places = picked.length + (story?.picked ? 1 : 0);
  const off = places === 0 || !!busy || !!disabled;
  const storyRow = story ? story.onToggle : onPickStory;
  // Android makes room for the keyboard in a sheet's window, but not in a screen.
  const Lift = screen ? ScreenKeyboardAvoidingView : KeyboardAvoidingView;

  return (
    <Frame screen={screen} visible={count > 0} onClose={onClose}>
      {/* Full screen rather than a short sheet.
          A destination list is something people scan and search, so it wants
          the whole screen — a sheet pinned to the bottom third showed four
          rows and put the search field under the thumb rest. */}
      <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top']}>
        <ScreenBackdrop />
        <Lift
          behavior={screen || Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={screen ? Math.min(0, Spacing.md - insets.bottom) : 0}
          style={styles.flex}
        >
          <View style={styles.sheet}>

            <View style={[styles.header, { borderBottomColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.text }]}>
                  {title ?? t('chat.forward_title')}
                </Text>
                {count > 1 || note ? (
                  <Text style={[styles.hint, { color: colors.textSecondary, marginTop: 2 }]}>
                    {[count > 1 ? t('chat.selected_count', { count }) : '', note].filter(Boolean).join(' · ')}
                  </Text>
                ) : null}
              </View>
              <Pressable
                onPress={onClose}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
              >
                <Ionicons name="close" size={22} color={colors.textSecondary} />
              </Pressable>
            </View>

            {top}

            <View style={[styles.search, { backgroundColor: colors.surfaceMuted }]}>
              <Ionicons name="search" size={16} color={colors.textMuted} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('chat.forward_search')}
                placeholderTextColor={colors.textMuted}
                style={[styles.searchInput, { color: colors.text }]}
              />
            </View>

            <ScrollView
              keyboardDismissMode={DRAG_AWAY}
              style={styles.list}
              contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, Spacing.md) }}
              keyboardShouldPersistTaps="handled"
            >
              {/* Your story, above the conversations. It is a different kind
                  of destination — one that everyone you allow can see — so it
                  is separated rather than sitting among individual people,
                  where a mistap costs a lot more. Hidden while searching,
                  since it is not a search result. */}
              {storyRow && !query.trim() ? (
                <Pressable
                  onPress={storyRow}
                  disabled={!!busy}
                  accessibilityRole={story ? 'checkbox' : 'button'}
                  accessibilityState={story ? { checked: story.picked } : undefined}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && { backgroundColor: colors.surfaceMuted },
                  ]}
                >
                  <View
                    style={[styles.avatar, styles.storyIcon, { backgroundColor: colors.primary }]}
                  >
                    <Ionicons name="add-circle-outline" size={22} color={colors.onPrimary} />
                  </View>
                  <View style={styles.text}>
                    <Text style={[styles.name, { color: colors.text }]}>
                      {story?.name ?? t('chat.forward_to_story')}
                    </Text>
                    <Text style={[styles.hint, { color: colors.textSecondary }]}>
                      {story?.hint ?? t('chat.forward_to_story_hint')}
                    </Text>
                  </View>
                  {story ? <Tick on={story.picked} /> : null}
                </Pressable>
              ) : null}
              {query.trim() ? null : extra}

              {list.map((c) => (
                <Pressable
                  key={c.id}
                  disabled={!!busy || !!c.refused}
                  onPress={() => {
                    if (!onPickMany) {
                      onPick(c.id);
                      return;
                    }
                    const next = toggleForwardTarget(picked, c.id);
                    setPicked(next.selected);
                    setFull(next.full);
                  }}
                  accessibilityRole={onPickMany ? 'checkbox' : 'button'}
                  accessibilityState={onPickMany ? { checked: picked.includes(c.id) } : undefined}
                  style={({ pressed }) => [
                    styles.row,
                    pressed && { backgroundColor: colors.surfaceMuted },
                    !!c.refused && { opacity: 0.5 },
                  ]}
                >
                  <Avatar uri={c.avatarUri} id={c.id} username={c.name} size={44} />
                  <View style={styles.text}>
                    <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                      {c.name}
                    </Text>
                    <Text style={[styles.hint, { color: colors.textSecondary }]} numberOfLines={1}>
                      {c.refused ?? (c.isGroup ? t('chats.group') : c.username)}
                    </Text>
                  </View>
                  {onPickMany && !c.refused ? <Tick on={picked.includes(c.id)} /> : null}
                </Pressable>
              ))}
              {empty && chats.length === 0 ? (
                <Text style={[styles.empty, { color: colors.textSecondary }]}>{empty}</Text>
              ) : null}
            </ScrollView>

            {onPickMany ? (
              <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, Spacing.md) }]}>
                {full ? (
                  <Text style={[styles.hint, { color: colors.warning }]}>
                    {t('chat.forward_limit', { count: FORWARD_MAX_TARGETS })}
                  </Text>
                ) : null}
                {words}
                <Pressable
                  disabled={off}
                  onPress={() => onPickMany(picked)}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: off, busy: !!busy }}
                  style={[
                    styles.sendBtn,
                    { backgroundColor: colors.primary },
                    off && !busy && { opacity: 0.4 },
                  ]}
                >
                  {busy ? (
                    <ActivityIndicator color={colors.onPrimary} />
                  ) : (
                    <Ionicons name="arrow-redo" size={18} color={colors.onPrimary} />
                  )}
                  <Text style={[styles.sendText, { color: colors.onPrimary }]}>
                    {busy ||
                      (story?.picked && picked.length === 0
                        ? story.only
                        : places > 0
                          ? t('chat.forward_send_count', { count: places })
                          : t('chat.forward_send'))}
                  </Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        </Lift>
      </SafeAreaView>
    </Frame>
  );
}

/** Over the screen it was opened from, or filling the one it is. */
function Frame({
  screen,
  visible,
  onClose,
  children,
}: {
  screen?: boolean;
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  if (screen) return children;
  return (
    <Modal animationType="slide" visible={visible} onRequestClose={onClose} presentationStyle="fullScreen">
      {children}
    </Modal>
  );
}

function Tick({ on }: { on: boolean }) {
  const { colors } = useTheme();
  return (
    <Ionicons
      name={on ? 'checkmark-circle' : 'ellipse-outline'}
      size={24}
      color={on ? colors.primary : colors.textMuted}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  sheet: { flex: 1, paddingHorizontal: Spacing.lg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: Spacing.sm,
  },
  title: { ...Typography.h3 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.md,
    height: 42,
    marginBottom: Spacing.sm,
  },
  searchInput: { flex: 1, ...Typography.body, fontSize: 15, padding: 0 },
  list: { flex: 1, marginTop: Spacing.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.xs,
    borderRadius: Radii.md,
  },
  avatar: { width: 44, height: 44, borderRadius: Radii.pill },
  storyIcon: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  name: { ...Typography.body, fontSize: 15, fontWeight: '600' },
  hint: { ...Typography.caption },
  empty: { ...Typography.body, fontSize: 15, textAlign: 'center', padding: Spacing.xl },
  footer: { gap: Spacing.sm, paddingTop: Spacing.sm },
  sendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    height: 48,
    borderRadius: Radii.pill,
  },
  sendText: { ...Typography.body, fontWeight: '700' },
});
