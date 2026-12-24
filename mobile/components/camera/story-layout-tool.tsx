import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ChoiceRow, ColorDot, ToolPanel } from '@/components/camera/story-dock';
import type { useStoryLayout } from '@/components/camera/use-story-layout';
import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import {
  BACKDROP_COLORS,
  gridCells,
  isPlain,
  MAX_LAYOUT_ITEMS,
  resolveLayout,
  scatter,
  templatesFor,
  type StoryLayout,
} from '@/data/story-layout';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * How the photos and videos sit on the story: which ones there are, the
 * layout, and what is behind them. Moving and pinching happens on the story
 * itself.
 */
export function StoryLayoutTool({ story, onDone }: { story: ReturnType<typeof useStoryLayout>; onDone: () => void }) {
  const { colors } = useTheme();
  const { items, layout, only } = story;
  const whole = !!only && !isPlain(layout, items, story.canvas);
  const full = items.length >= MAX_LAYOUT_ITEMS;

  return (
    <ToolPanel title={t('stories.layout')} onDone={onDone}>
      <ChoiceRow>
        {items.map((it) => (
          <View key={it.key}>
            <Image source={{ uri: it.tiny ?? undefined }} style={styles.thumb} contentFit="cover" />
            {it.kind === 'video' ? (
              <View style={styles.video}>
                <Ionicons name="videocam" size={11} color={CameraColors.onStage} />
              </View>
            ) : null}
            {items.length > 1 ? (
              <Pressable
                onPress={() => story.remove(it.key)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('stories.layout_remove')}
                style={styles.remove}
              >
                <Ionicons name="close" size={13} color={CameraColors.onStage} />
              </Pressable>
            ) : null}
          </View>
        ))}
        <Pressable
          onPress={() => void story.add()}
          disabled={story.adding || full}
          accessibilityRole="button"
          accessibilityLabel={t('stories.layout_add')}
          style={({ pressed }) => [styles.thumb, styles.add, full && { opacity: 0.4 }, pressed && { opacity: 0.7 }]}
        >
          {story.adding ? (
            <ActivityIndicator color={CameraColors.onStage} />
          ) : (
            <Ionicons name="add" size={24} color={CameraColors.onStage} />
          )}
        </Pressable>
        {items.length === 1 ? <Text style={styles.hint}>{t('stories.layout_add_hint')}</Text> : null}
      </ChoiceRow>

      <ChoiceRow>
        {only ? (
          <>
            <Glyph label={t('stories.layout_fit')} on={whole} onPress={() => story.showWhole(true)} boxes={[[0, 0.3, 1, 0.4, 0]]} />
            <Glyph label={t('stories.layout_fill')} on={!whole} onPress={() => story.showWhole(false)} boxes={[[0, 0, 1, 1, 0]]} />
          </>
        ) : (
          templatesFor(items.length).map((id) => (
            <Glyph
              key={id}
              label={id === 'free' ? t('stories.layout_free') : t('stories.layout_grid')}
              on={layout.template === id}
              onPress={() => story.setTemplate(id)}
              boxes={glyphBoxes(id, items)}
            />
          ))
        )}
      </ChoiceRow>

      <ChoiceRow>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync();
            story.setBackdrop('blur');
          }}
          accessibilityRole="radio"
          accessibilityState={{ selected: layout.backdrop === 'blur' }}
          style={[styles.blurRing, layout.backdrop === 'blur' && { borderColor: colors.primary }]}
        >
          <Image source={{ uri: story.tiny ?? undefined }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={6} />
          <Text style={styles.blurLabel}>{t('stories.layout_blur')}</Text>
        </Pressable>
        {BACKDROP_COLORS.map((c) => (
          <ColorDot
            key={c}
            color={c}
            on={layout.backdrop === c}
            label={t('stories.layout_background')}
            onPress={() => story.setBackdrop(c)}
          />
        ))}
      </ChoiceRow>
    </ToolPanel>
  );
}

const G = { width: 30, height: 52 };

/** A template drawn small: left, top, width and height as fractions, and the turn. */
function glyphBoxes(id: string, items: Parameters<typeof scatter>[0]): number[][] {
  if (id === 'free') {
    const plain = items.map((it) => ({ ...it, width: 3, height: 4 }));
    const loose: StoryLayout = { template: 'free', backdrop: 'blur', spots: scatter(plain), crops: {}, order: plain.map((i) => i.key) };
    return resolveLayout(loose, plain, G).map((p) => [
      (p.cx - p.w / 2) / G.width,
      (p.cy - p.h / 2) / G.height,
      p.w / G.width,
      p.h / G.height,
      p.rotation,
    ]);
  }
  return gridCells(id, G).map((c) => [c.x / G.width, c.y / G.height, c.w / G.width, c.h / G.height, 0]);
}

function Glyph({ boxes, label, on, onPress }: { boxes: number[][]; label: string; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      style={[styles.glyph, on && { borderColor: colors.primary }]}
    >
      {boxes.map(([x, y, w, h, turn], i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: 3 + x * G.width,
            top: 3 + y * G.height,
            width: w * G.width,
            height: h * G.height,
            borderRadius: 2,
            borderWidth: 0.5,
            borderColor: CameraColors.stage,
            backgroundColor: on ? colors.primary : CameraColors.onStageMuted,
            transform: [{ rotate: `${turn}deg` }],
          }}
        />
      ))}
    </Pressable>
  );
}

const THUMB = 52;
const styles = StyleSheet.create({
  thumb: { width: THUMB, height: THUMB, borderRadius: Radii.md, backgroundColor: CameraColors.surface },
  add: { alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderStyle: 'dashed', borderColor: CameraColors.onStageFaint },
  hint: { ...Typography.caption, color: CameraColors.onStageMuted, flexShrink: 1 },
  video: {
    position: 'absolute',
    left: 4,
    bottom: 4,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    backgroundColor: CameraColors.scrim,
  },
  remove: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: CameraColors.surface,
    borderWidth: 1,
    borderColor: CameraColors.onStageFaint,
  },
  glyph: {
    width: G.width + 10,
    height: G.height + 10,
    borderRadius: Radii.sm,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: CameraColors.control,
    overflow: 'hidden',
  },
  blurRing: {
    height: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    borderWidth: 2,
    borderColor: CameraColors.onStageFaint,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  blurLabel: { ...Typography.callout, color: CameraColors.onStage, fontWeight: '600' },
});
