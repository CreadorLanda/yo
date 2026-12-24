import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, View } from 'react-native';

import { ChoiceRow, ColorDot } from '@/components/camera/story-dock';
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

/** Which set of choices is open under the words, if any. */
export type StoryTextPanel = 'font' | 'color' | null;

/**
 * The text tools (#523): typeface, colour and what sits behind the words, one
 * button each, beside the panel's title. A button opens its choices as a
 * strip under it (see StoryTextChoices), one at a time, and all of it rides
 * above the keyboard, so the words keep the middle.
 */
export function StoryTextToolbar({
  font,
  color,
  bg,
  panel,
  onPanel,
  onBg,
}: {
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
    <View style={styles.toolbar}>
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
    </View>
  );
}

/** The open choices, as one scrolling strip. */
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
    <ChoiceRow>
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
        : STORY_TEXT_COLORS.map((c) => (
            <ColorDot key={c} color={c} on={c === color} label={t('stories.text_color')} onPress={() => onColor(c)} />
          ))}
    </ChoiceRow>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  tool: {
    minWidth: 36,
    height: 36,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolOn: { backgroundColor: CameraColors.controlActive },
  fontTool: { flexDirection: 'row', gap: Spacing.xs, paddingHorizontal: Spacing.md, maxWidth: 150 },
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
});
