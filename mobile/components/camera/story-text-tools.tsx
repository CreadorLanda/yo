import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Pressable, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, withSpring, withTiming } from 'react-native-reanimated';

import {
  STORY_TEXT_BGS,
  STORY_TEXT_COLORS,
  storyTextFace,
  storyTextInk,
  type StoryTextBg,
} from '@/components/story/story-text';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { STORY_TEXT_FONTS, type StoryTextFont } from '@/data/story-text-font';
import { t } from '@/i18n';

/**
 * The styler grows out of the Aa button beside it and folds back into it:
 * scaled from its right edge, the side the button is on, and slid in from it.
 */
const SPRING = { damping: 18, stiffness: 240, mass: 0.7 };
function stylerIn() {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateX: 56 }, { scale: 0.2 }] },
    animations: {
      opacity: withTiming(1, { duration: 140 }),
      transform: [{ translateX: withSpring(0, SPRING) }, { scale: withSpring(1, SPRING) }],
    },
  };
}
function stylerOut() {
  'worklet';
  return {
    initialValues: { opacity: 1, transform: [{ translateX: 0 }, { scale: 1 }] },
    animations: {
      opacity: withTiming(0, { duration: 160 }),
      transform: [{ translateX: withTiming(56, { duration: 180 }) }, { scale: withTiming(0.2, { duration: 180 }) }],
    },
  };
}

/** Which set of choices is open under the words, if any. */
export type StoryTextPanel = 'font' | 'color' | null;

/**
 * The text tools at the top of a text story (#523): typeface, colour and what
 * sits behind the words, one button each.
 *
 * The choices used to be two rows always open over the words, which the words
 * then ran into. Now a button opens its choices as a strip that rides above
 * the keyboard (see StoryTextChoices), and only one is open at a time.
 */
export function StoryTextToolbar({
  font,
  color,
  bg,
  panel,
  onPanel,
  onBg,
  style,
}: {
  style?: StyleProp<ViewStyle>;
  font: StoryTextFont;
  color: string;
  bg: StoryTextBg | undefined;
  panel: StoryTextPanel;
  onPanel: (next: StoryTextPanel) => void;
  onBg: (next: StoryTextBg | undefined) => void;
}) {
  const toggle = (which: Exclude<StoryTextPanel, null>) => {
    Haptics.selectionAsync();
    onPanel(panel === which ? null : which);
  };
  const nextBg = () => {
    Haptics.selectionAsync();
    onBg(STORY_TEXT_BGS[(STORY_TEXT_BGS.indexOf(bg) + 1) % STORY_TEXT_BGS.length]);
  };

  return (
    <Animated.View entering={stylerIn} exiting={stylerOut} style={[styles.toolbar, style]}>
      <Pressable
        onPress={() => toggle('font')}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityState={{ expanded: panel === 'font' }}
        accessibilityLabel={t('stories.text_font')}
        style={[styles.tool, styles.fontTool, panel === 'font' && styles.toolOn]}
      >
        <Text style={[styles.fontToolLabel, storyTextFace(font)]} numberOfLines={1}>
          {t(`stories.font_${font}`)}
        </Text>
        <Ionicons name={panel === 'font' ? 'chevron-up' : 'chevron-down'} size={14} color={CameraColors.onStage} />
      </Pressable>

      <Pressable
        onPress={() => toggle('color')}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityState={{ expanded: panel === 'color' }}
        accessibilityLabel={t('stories.text_color')}
        style={[styles.tool, panel === 'color' && styles.toolOn]}
      >
        <View style={[styles.swatch, { backgroundColor: color }]} />
      </Pressable>

      <Pressable
        onPress={nextBg}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t('stories.text_background')}
        style={[styles.tool, bg && styles.toolOn]}
      >
        <View
          style={[
            styles.bgGlyph,
            bg === 'solid' && { backgroundColor: color, borderColor: color },
            bg === 'soft' && styles.bgGlyphSoft,
          ]}
        >
          <Text style={[styles.bgGlyphLabel, bg === 'solid' && { color: storyTextInk(color, 'solid') }]}>A</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/**
 * The open choices, as one scrolling strip. Lives in the bar that rides on
 * the keyboard, so it is never under it, and the words keep the middle.
 */
export function StoryTextChoices({
  panel,
  font,
  color,
  onFont,
  onColor,
}: {
  panel: StoryTextPanel;
  font: StoryTextFont;
  color: string;
  onFont: (font: StoryTextFont) => void;
  onColor: (color: string) => void;
}) {
  if (!panel) return null;
  return (
    <Animated.View entering={FadeInDown.duration(180)} style={styles.strip}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        contentContainerStyle={styles.stripContent}
      >
        {panel === 'font'
          ? STORY_TEXT_FONTS.map((f) => {
              const on = f === font;
              return (
                <Pressable
                  key={f}
                  onPress={() => {
                    Haptics.selectionAsync();
                    onFont(f);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t(`stories.font_${f}`)}
                  style={[styles.fontChip, on && styles.fontChipOn]}
                >
                  <Text style={[styles.fontChipLabel, storyTextFace(f), on && styles.fontChipLabelOn]}>
                    {t(`stories.font_${f}`)}
                  </Text>
                </Pressable>
              );
            })
          : STORY_TEXT_COLORS.map((c) => {
              const on = c === color;
              return (
                <Pressable
                  key={c}
                  onPress={() => {
                    Haptics.selectionAsync();
                    onColor(c);
                  }}
                  hitSlop={4}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t('stories.text_color')}
                  style={[styles.dot, { backgroundColor: c }, on && styles.dotOn]}
                />
              );
            })}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.xs,
    transformOrigin: 'right center',
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.control,
  },
  tool: {
    minWidth: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolOn: { backgroundColor: CameraColors.controlActive },
  fontTool: { flexDirection: 'row', gap: Spacing.xs, paddingHorizontal: Spacing.md, maxWidth: 170 },
  fontToolLabel: { ...Typography.bodyStrong, color: CameraColors.onStage },
  swatch: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: CameraColors.onStage },
  bgGlyph: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: CameraColors.onStage,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bgGlyphSoft: { backgroundColor: CameraColors.scrim },
  bgGlyphLabel: { color: CameraColors.onStage, fontSize: 13, fontWeight: '800' },
  strip: { paddingTop: Spacing.sm, backgroundColor: 'rgba(0,0,0,0.42)' },
  stripContent: { alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.xs },
  fontChip: {
    height: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: CameraColors.onStageFaint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontChipOn: { backgroundColor: CameraColors.onStage, borderColor: CameraColors.onStage },
  fontChipLabel: { color: CameraColors.onStage, fontSize: 16 },
  fontChipLabelOn: { color: CameraColors.stage },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: CameraColors.onStageMuted },
  dotOn: { borderColor: CameraColors.onStage, borderWidth: 3, transform: [{ scale: 1.15 }] },
});
