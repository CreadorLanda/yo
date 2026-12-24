import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';

import { DRAG_AWAY, Modal } from '@/components/ui/keyboard-away';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { isLiquidLayout } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';
import { searchEmojiCatalogue } from '@/data/reactions';

const DEFAULT_EMOJIS = ['❤️', '😂', '😮', '😢', '😡', '👍', '🔥', '👏'] as const;

type Props = {
  visible: boolean;
  activeEmoji?: string | null;
  emojis?: readonly string[];
  onSelect: (emoji: string) => void;
  onComment?: () => void;
  /** Absent when the item cannot be forwarded. */
  onForward?: () => void;
  onClose: () => void;
  /** Absolute position (optional). When omitted, centers on screen. */
  anchor?: { left: number; top: number; width: number } | null;
  commentLabel?: string;
  forwardLabel?: string;
};

/**
 * Glass reaction tray — Instagram/Telegram style floating emoji picker.
 */
export function ReactionTray({
  visible,
  activeEmoji,
  emojis = DEFAULT_EMOJIS,
  onSelect,
  onComment,
  onForward,
  onClose,
  anchor,
  commentLabel = 'Comment',
  forwardLabel = 'Forward',
}: Props) {
  const { colors, layout } = useTheme();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const found = useMemo(() => searchEmojiCatalogue(query), [query]);

  // A tray opened again starts on the quick row, not on last time's search.
  useEffect(() => {
    if (!visible) {
      setPickerOpen(false);
      setQuery('');
    }
  }, [visible]);

  const pick = (emoji: string) => {
    setPickerOpen(false);
    setQuery('');
    onSelect(emoji);
  };

  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <View style={StyleSheet.absoluteFill}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <Animated.View
          entering={FadeInDown.springify().damping(16)}
          style={[
            styles.tray,
            {
              borderColor: colors.border,
              shadowColor: '#0B1020',
            },
            // Android draws elevation through glass as a dark band.
            isLiquidLayout(layout) && { elevation: 0 },
            anchor
              ? { left: anchor.left, top: anchor.top, width: anchor.width }
              : styles.trayCentered,
          ]}
        >
          <SheetGlass color={colors.surfaceElevated} />
          <View style={styles.emojiRow}>
            {emojis.map((emoji, i) => (
              <EmojiBtn
                key={emoji}
                emoji={emoji}
                index={i}
                active={activeEmoji === emoji}
                activeColor={colors.primary}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  onSelect(emoji);
                }}
              />
            ))}
            <EmojiBtn
              emoji="＋"
              index={emojis.length}
              active={false}
              activeColor={colors.primary}
              onPress={() => setPickerOpen(true)}
            />
          </View>

          {onComment ? (
            <>
              <View
                style={[
                  styles.sep,
                  { backgroundColor: colors.surfaceMuted },
                ]}
              />
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync();
                  onComment();
                }}
                style={({ pressed }) => [
                  styles.commentBtn,
                  {
                    backgroundColor: colors.surfaceMuted,
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Ionicons name="chatbubble-ellipses" size={16} color={colors.primary} />
                <Text style={[styles.commentText, { color: colors.text }]}>{commentLabel}</Text>
                <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
              </Pressable>
            </>
          ) : null}

          {/* Forward sits beside comment rather than in a second menu: a
              long press is already the "do something with this" gesture, and
              splitting its results across two layers means learning both. */}
          {onForward ? (
            <Pressable
              onPress={() => {
                Haptics.selectionAsync();
                onForward();
              }}
              style={({ pressed }) => [
                styles.commentBtn,
                { backgroundColor: colors.surfaceMuted },
                pressed && { opacity: 0.8 },
              ]}
            >
              <Ionicons name="arrow-redo" size={16} color={colors.primary} />
              <Text style={[styles.commentText, { color: colors.text }]}>{forwardLabel}</Text>
              <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </Animated.View>
        {/* Inside the tray's own modal: a second Modal stacked on top of
            it does not show on Android and can take the app down on iOS. The
            catalogue has thousands of emoji, so the grid is virtualised. */}
        {pickerOpen ? (
          <Animated.View entering={FadeIn.duration(160)} style={StyleSheet.absoluteFill}>
            <Pressable style={styles.pickerScrim} onPress={() => setPickerOpen(false)} />
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              style={styles.pickerWrap}
              pointerEvents="box-none"
            >
              <View style={styles.picker}>
                <SheetGlass color={colors.surfaceElevated} />
                <Text style={[styles.pickerTitle, { color: colors.text }]}>{t('reactions.picker_title')}</Text>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('reactions.picker_search')}
                  placeholderTextColor={colors.textMuted}
                  style={[styles.pickerSearch, { color: colors.text, borderColor: colors.border }]}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <FlatList
                  keyboardDismissMode={DRAG_AWAY}
                  data={found}
                  keyExtractor={(item) => item.emoji}
                  numColumns={7}
                  initialNumToRender={56}
                  maxToRenderPerBatch={56}
                  windowSize={5}
                  removeClippedSubviews
                  keyboardShouldPersistTaps="handled"
                  columnWrapperStyle={styles.pickerRow}
                  contentContainerStyle={styles.pickerGrid}
                  renderItem={({ item }) => (
                    <Pressable onPress={() => pick(item.emoji)} style={styles.pickerCell}>
                      <Text style={styles.pickerEmoji}>{item.emoji}</Text>
                    </Pressable>
                  )}
                />
              </View>
            </KeyboardAvoidingView>
          </Animated.View>
        ) : null}
      </View>
    </Modal>
  );
}

function EmojiBtn({
  emoji,
  index,
  active,
  activeColor,
  onPress,
}: {
  emoji: string;
  index: number;
  active: boolean;
  activeColor: string;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      onPress={() => {
        scale.value = withSequence(
          withSpring(1.35, { damping: 8, stiffness: 320 }),
          withSpring(1, { damping: 12, stiffness: 220 }),
        );
        onPress();
      }}
      hitSlop={4}
    >
      <Animated.View
        entering={ZoomIn.delay(30 + index * 28).springify()}
        style={[
          styles.emojiBtn,
          active && { backgroundColor: `${activeColor}22`, borderColor: activeColor },
          style,
        ]}
      >
        <Text style={styles.emoji}>{emoji}</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  tray: {
    position: 'absolute',
    borderRadius: 28,
    borderWidth: 1,
    padding: 10,
    gap: 8,
    shadowOpacity: 0.22,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 12 },
    elevation: 16,
    overflow: 'hidden',
  },
  trayCentered: {
    left: Spacing.xl,
    right: Spacing.xl,
    top: '38%',
  },
  emojiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 2,
  },
  emojiBtn: {
    width: 42,
    height: 42,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  emoji: { fontSize: 24 },
  sep: { height: StyleSheet.hairlineWidth, marginHorizontal: 4 },
  commentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radii.pill,
  },
  commentText: { ...Typography.caption, fontWeight: '700', flex: 1 },
  pickerScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)' },
  pickerWrap: { flex: 1, justifyContent: 'flex-end' },
  picker: { height: '62%', borderTopLeftRadius: Radii.xl, borderTopRightRadius: Radii.xl, padding: Spacing.lg, overflow: 'hidden' },
  pickerTitle: { ...Typography.h3, marginBottom: Spacing.sm },
  pickerSearch: { height: 42, borderWidth: 1, borderRadius: Radii.md, paddingHorizontal: Spacing.md, marginBottom: Spacing.md },
  pickerGrid: { paddingBottom: Spacing.xl },
  pickerRow: { justifyContent: 'space-between', marginBottom: Spacing.xs },
  pickerCell: { width: 44, height: 44, borderRadius: Radii.sm, alignItems: 'center', justifyContent: 'center' },
  pickerEmoji: { fontSize: 25 },
});
