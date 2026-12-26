import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { useState, type ReactNode } from 'react';
import { Dimensions, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { MenuTarget, ReactionEntry } from '@/components/chat/bubble-row';
import { OneByOne, Unfold, cornerOf, useMenuMotion } from '@/components/chat/menu-motion';
import { EmojiGrid } from '@/components/ui/emoji-grid';
import { Modal, closeKeyboard } from '@/components/ui/keyboard-away';
import { SheetModal } from '@/components/ui/sheet';
import { SheetGlass } from '@/components/ui/sheet-glass';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { MAX_REACTIONS_PER_ITEM } from '@/data/reactions';
import { isLiquidLayout } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const CHAT_REACTIONS = ['❤️', '👍', '😂', '😮', '😢', '🙏'];
const REACTION_BAR_HEIGHT = 56;
const MENU_ITEM_HEIGHT = 48;
const MENU_GAP = 10;

export type MenuItem = {
  label: string;
  /** The mod that adds it. */
  by?: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  /** Absent means yes. */
  show?: boolean;
  /** It opens a window or the keyboard, and neither comes while the menu's own window is up. */
  after?: boolean;
  destructive?: boolean;
};

/**
 * What can be done with a message. The screen blurs, the message stays sharp
 * where it was, the reactions come up over it and the rest under it.
 */
export function FocusMenu({
  rect,
  mine,
  box,
  items,
  reactions = [],
  onReact,
  onClose,
  children,
}: Pick<MenuTarget, 'rect' | 'mine'> & {
  /** How the bubble is drawn, as in the thread. */
  box: ViewStyle;
  items: MenuItem[];
  reactions?: ReactionEntry[];
  /** Without it there is no bar of reactions. */
  onReact?: (emoji: string) => void;
  onClose: () => void;
  /** What is in the bubble. */
  children: ReactNode;
}) {
  const { colors, isDark, layout } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenW, height: screenH } = Dimensions.get('window');

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  // Out of the bubble and back into it.
  const { p, close, closeThen } = useMenuMotion(onClose);

  const shown = items.filter((it) => it.show !== false);
  const menuH = shown.length * MENU_ITEM_HEIGHT;
  const menuW = 230;
  const barH = onReact ? REACTION_BAR_HEIGHT + MENU_GAP : 0;
  const barW = (CHAT_REACTIONS.length + 1) * 46 + 14;

  // Vertical placement — shift the bubble so the bar and menu stay on-screen.
  const topSafe = insets.top + 8;
  const botSafe = screenH - insets.bottom - 8;
  const minTop = topSafe + barH;
  const maxTop = botSafe - menuH - MENU_GAP - rect.height;
  let bubbleTop = rect.y;
  if (bubbleTop < minTop) bubbleTop = minTop;
  if (bubbleTop > maxTop) bubbleTop = Math.max(minTop, maxTop);
  const shift = bubbleTop - rect.y;

  const clampX = (x: number, w: number) => Math.max(8, Math.min(screenW - w - 8, x));
  const barLeft = clampX(mine ? rect.x + rect.width - barW : rect.x, barW);
  const menuLeft = clampX(mine ? rect.x + rect.width - menuW : rect.x, menuW);
  const barTop = bubbleTop - barH;
  // Never past the bottom: what is taller than the screen is covered by it.
  const menuTop = Math.min(bubbleTop + rect.height + MENU_GAP, botSafe - menuH);

  const bubbleStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: shift * p.value }, { scale: 1 + 0.03 * p.value }],
  }));
  const backdropStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, p.value) }));

  const myEmojis = new Set(reactions.filter((r) => r.mine).map((r) => r.emoji));
  /** One more is answered with a dialog. */
  const full = myEmojis.size >= MAX_REACTIONS_PER_ITEM;

  return (
    <Modal transparent statusBarTranslucent animationType="none" visible onRequestClose={close}>
      {/* Frosted backdrop, as on iOS: the conversation behind is clearly
          blurred and only lightly dimmed, and the pressed message stays sharp
          above it. Android needs `dimezisBlurView` to blur at all; without it
          expo-blur draws a flat translucent tint and a heavy black layer on
          top was all that was left of the "blur". */}
      <Animated.View style={[StyleSheet.absoluteFill, backdropStyle]}>
        <BlurView
          intensity={100}
          tint={isDark ? 'dark' : 'light'}
          experimentalBlurMethod="dimezisBlurView"
          blurReductionFactor={2}
          style={StyleSheet.absoluteFill}
        />
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: isDark ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.12)' },
          ]}
        />
      </Animated.View>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} />

      {onReact ? (
        <Unfold
          p={p}
          from={cornerOf({ mine, above: true })}
          style={[
            styles.menuBar,
            { top: barTop, left: barLeft, width: barW },
            isLiquidLayout(layout) && { elevation: 0 },
          ]}
        >
          <SheetGlass color={colors.surface} />
          {CHAT_REACTIONS.map((emoji, i) => {
            const active = myEmojis.has(emoji);
            return (
              <OneByOne key={emoji} at={i}>
                <Pressable
                  onPress={() => {
                    if (full && !active) return closeThen(() => onReact(emoji));
                    onReact(emoji);
                    close();
                  }}
                  style={({ pressed }) => [
                    styles.menuBarBtn,
                    active && { backgroundColor: `${colors.primary}22` },
                    pressed && { transform: [{ scale: 1.22 }] },
                  ]}
                >
                  <Text style={styles.menuBarEmoji}>{emoji}</Text>
                </Pressable>
              </OneByOne>
            );
          })}
          <OneByOne at={CHAT_REACTIONS.length}>
            <Pressable onPress={() => setPickerOpen(true)} style={styles.menuBarBtn} accessibilityLabel="More reactions">
              <Ionicons name="add" size={22} color={colors.text} />
            </Pressable>
          </OneByOne>
        </Unfold>
      ) : null}

      <SheetModal visible={pickerOpen} onRequestClose={() => setPickerOpen(false)}>
        <KeyboardAvoidingView behavior="padding" style={styles.emojiPickerFill}>
          <Pressable style={styles.emojiPickerScrim} onPress={() => setPickerOpen(false)}>
            <Pressable style={styles.emojiPicker} onPress={closeKeyboard}>
              <SheetGlass color={colors.surface} />
              <Text style={[styles.emojiPickerTitle, { color: colors.text }]}>{t('reactions.picker_title')}</Text>
              <TextInput
                value={pickerQuery}
                onChangeText={setPickerQuery}
                placeholder={t('reactions.picker_search')}
                placeholderTextColor={colors.textSecondary}
                style={[styles.emojiPickerSearch, { color: colors.text, borderColor: colors.border }]}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <EmojiGrid query={pickerQuery}>
                {(emoji) => (
                  <Pressable
                    onPress={() => {
                      if (full && !myEmojis.has(emoji)) return closeThen(() => onReact?.(emoji));
                      onReact?.(emoji);
                      if (!myEmojis.has(emoji)) setPickerOpen(false);
                    }}
                    style={[styles.emojiPickerCell, myEmojis.has(emoji) && { backgroundColor: `${colors.primary}22` }]}
                  >
                    <Text style={styles.emojiPickerEmoji}>{emoji}</Text>
                  </Pressable>
                )}
              </EmojiGrid>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </SheetModal>

      {/* The message again, sharp above the blur. */}
      <Animated.View
        pointerEvents="none"
        style={[
          box,
          // As wide as the words make it, as in the thread: held to the width
          // measured there, a rounding was enough to send the time to a line of
          // its own, and the copy stood taller than the bubble.
          { position: 'absolute', left: rect.x, top: rect.y, minWidth: rect.width, maxWidth: rect.width + 1 },
          bubbleStyle,
        ]}
      >
        {children}
      </Animated.View>

      <Unfold
        p={p}
        from={cornerOf({ mine, above: false })}
        style={[
          styles.menuCard,
          { top: menuTop, left: menuLeft, width: menuW },
          isLiquidLayout(layout) && { elevation: 0 },
        ]}
      >
        <SheetGlass color={colors.surface} />
        {shown.map((it, i) => (
          <View key={it.by ? `${it.by} ${it.label}` : it.label}>
            <Pressable
              onPress={() => {
                if (it.after) return closeThen(it.onPress);
                it.onPress();
                close();
              }}
              style={({ pressed }) => [styles.menuItem, pressed && { backgroundColor: colors.surfaceMuted }]}
              accessibilityRole="button"
            >
              <Text style={[styles.menuItemText, { color: it.destructive ? colors.danger : colors.text }]} numberOfLines={1}>
                {it.label}
                {it.by ? <Text style={[styles.menuItemBy, { color: colors.textSecondary }]}>{`  ${it.by}`}</Text> : null}
              </Text>
              <Ionicons name={it.icon} size={18} color={it.destructive ? colors.danger : colors.text} />
            </Pressable>
            {i < shown.length - 1 ? <View style={[styles.menuSep, { backgroundColor: colors.divider }]} /> : null}
          </View>
        ))}
      </Unfold>
    </Modal>
  );
}

const styles = StyleSheet.create({
  menuBar: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    height: REACTION_BAR_HEIGHT,
    borderRadius: Radii.pill,
    paddingHorizontal: 6,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  menuBarBtn: {
    width: 44,
    height: 44,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBarEmoji: { fontSize: 27 },
  emojiPickerFill: { flex: 1 },
  emojiPickerScrim: { flex: 1, justifyContent: 'flex-end' },
  emojiPicker: { height: '70%', borderTopLeftRadius: Radii.xl, borderTopRightRadius: Radii.xl, padding: Spacing.lg, overflow: 'hidden' },
  emojiPickerTitle: { ...Typography.h3, marginBottom: Spacing.sm },
  emojiPickerSearch: { height: 42, borderWidth: 1, borderRadius: Radii.md, paddingHorizontal: Spacing.md, marginBottom: Spacing.md },
  emojiPickerCell: { width: 44, height: 44, borderRadius: Radii.sm, alignItems: 'center', justifyContent: 'center' },
  emojiPickerEmoji: { fontSize: 25 },
  menuCard: {
    position: 'absolute',
    borderRadius: Radii.lg,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 10,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    height: MENU_ITEM_HEIGHT,
  },
  menuItemText: { ...Typography.body, flexShrink: 1 },
  menuItemBy: { ...Typography.caption },
  menuSep: { height: StyleSheet.hairlineWidth },
});
