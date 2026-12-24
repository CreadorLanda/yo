import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PanelGlass, usePanel, usePanelStyles, type PanelColors } from '@/components/story/story-panel';
import { DRAG_AWAY, Modal, closeKeyboard } from '@/components/ui/keyboard-away';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import {
  countOf,
  reactionBarEmojis,
  type StoryReactionCount,
} from '@/data/story-reactions';
import { searchEmojiCatalogue } from '@/data/reactions';
import { t } from '@/i18n';

/**
 * The reaction bar under a story.
 *
 * Several emoji at once, so a chip is a toggle rather than a send button:
 * tapping 🔥 then ❤️ leaves both, and tapping 🔥 again takes it back. The
 * count beside each one is everybody's; the ring around it means you are in
 * that number.
 *
 * The bar is dark, since it sits on somebody's photo. The full set opens in a
 * sheet of its own, which follows the theme.
 */
export function ReactionBar({
  counts,
  mine,
  onToggle,
  onSheetOpenChange,
}: {
  counts: readonly StoryReactionCount[];
  mine: readonly string[];
  onToggle: (emoji: string) => void;
  /** The story pauses while the full set is open. */
  onSheetOpenChange?: (open: boolean) => void;
}) {
  const c = usePanel();
  const panel = usePanelStyles(makePanel);
  const insets = useSafeAreaInsets();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState('');

  const openSheet = (open: boolean) => {
    setSheetOpen(open);
    onSheetOpenChange?.(open);
  };

  return (
    <View style={styles.bar}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroller}
        contentContainerStyle={styles.chipRow}
      >
        {reactionBarEmojis(counts, mine).map((emoji) => (
          <ReactionChip
            key={emoji}
            emoji={emoji}
            count={countOf(counts, emoji)}
            picked={mine.includes(emoji)}
            onPress={() => onToggle(emoji)}
          />
        ))}
      </ScrollView>

      <Pressable
        onPress={() => {
          Haptics.selectionAsync();
          openSheet(true);
        }}
        style={styles.moreBtn}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t('stories.more_reactions')}
      >
        <Ionicons name="add" size={20} color="#FFF" />
      </Pressable>

      <Modal
        transparent
        visible={sheetOpen}
        animationType="slide"
        onRequestClose={() => openSheet(false)}
      >
        <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        <Pressable style={styles.scrim} onPress={() => openSheet(false)}>
          <Pressable style={[panel.sheet, { paddingBottom: insets.bottom + Spacing.lg }]} onPress={closeKeyboard}>
            <PanelGlass />
            <View style={panel.grabber} />
            <View style={styles.sheetHeader}>
              <Text style={panel.sheetTitle}>{t('stories.reactions')}</Text>
              <Pressable
                onPress={() => openSheet(false)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
              >
                <Ionicons name="close" size={18} color={c.text} />
              </Pressable>
            </View>
            {/* The sheet stays open on a tap: picking three emoji should not
                cost three trips through it. */}
            <Text style={panel.sheetHint}>{t('stories.reactions_hint')}</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t('stories.search_emoji')}
              placeholderTextColor={c.soft}
              style={panel.search}
              autoCorrect={false}
              autoCapitalize="none"
            />
            <ScrollView keyboardDismissMode={DRAG_AWAY} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.grid}>
              {searchEmojiCatalogue(query).map(({ emoji }) => (
                <ReactionChip
                  key={emoji}
                  emoji={emoji}
                  count={countOf(counts, emoji)}
                  picked={mine.includes(emoji)}
                  onPress={() => onToggle(emoji)}
                  panel={panel}
                />
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

function ReactionChip({
  emoji,
  count,
  picked,
  onPress,
  panel,
}: {
  emoji: string;
  count: number;
  picked: boolean;
  onPress: () => void;
  /** In the sheet, where the chip is not on a photo. */
  panel?: ReturnType<typeof makePanel>;
}) {
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Pressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        scale.value = withSequence(
          withSpring(1.28, { damping: 8, stiffness: 320 }),
          withSpring(1, { damping: 12, stiffness: 220 }),
        );
        onPress();
      }}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: picked }}
      accessibilityLabel={count > 0 ? `${emoji} ${count}` : emoji}
    >
      <Animated.View
        style={[
          styles.chip,
          panel?.chip,
          count > 0 && styles.chipWithCount,
          picked && (panel ?? styles).chipPicked,
          style,
        ]}
      >
        <Text style={styles.chipEmoji}>{emoji}</Text>
        {count > 0 ? <Text style={[styles.chipCount, panel?.chipCount]}>{count}</Text> : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  bar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  scroller: { flex: 1 },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: Spacing.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 40,
    height: 40,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  chipWithCount: { paddingHorizontal: 10 },
  chipPicked: {
    backgroundColor: 'rgba(255,255,255,0.24)',
    borderColor: '#FFF',
  },
  chipEmoji: { fontSize: 20 },
  chipCount: { ...Typography.micro, color: '#FFF', fontWeight: '700' },
  moreBtn: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  scrim: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingBottom: Spacing.md,
  },
});

const makePanel = (c: PanelColors) => StyleSheet.create({
  sheet: {
    overflow: 'hidden',
    maxHeight: '62%',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
  },
  grabber: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: Radii.pill,
    backgroundColor: c.line,
    marginBottom: Spacing.md,
  },
  sheetTitle: { ...Typography.h3, color: c.text },
  sheetHint: { ...Typography.caption, color: c.soft, marginTop: Spacing.xs, marginBottom: Spacing.md },
  search: {
    ...Typography.body,
    height: 44,
    flexShrink: 0,
    // On the web a field with no position of its own is drawn under the glass.
    position: 'relative',
    borderRadius: Radii.md,
    backgroundColor: c.quiet,
    color: c.text,
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.md,
  },
  chip: { backgroundColor: c.quiet },
  chipPicked: { backgroundColor: c.quiet, borderColor: c.focus },
  chipCount: { color: c.text },
});
