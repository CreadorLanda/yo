import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { Slider } from '@/components/ui/slider';
import { Text } from '@/components/ui/text';
import { Times } from '@/constants/motion';
import { CameraColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { said } from '@/data/creations/model';
import { placed, type Wear } from '@/data/lens/look';
import type { Made } from '@/data/lens/wardrobe';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/**
 * What can be changed of the filter that is on, in the place of the row it was
 * chosen from: the picture above it is what the eye is on, and nothing covers it.
 */
export function LensSliders({ made, wear, onChange, onClose, ground = 'stage', doors = true }: { made: Made; wear: Wear; onChange: (wear: Wear) => void; onClose: () => void; ground?: 'stage' | 'page'; /** Whether one that was made here can be changed from here. */ doors?: boolean }) {
  const { colors } = useTheme();
  const { height } = useWindowDimensions();
  const lang = getLocale();
  const at = placed(made.controls, wear.controls);
  const stage = ground === 'stage';
  const [ink, soft] = stage ? [CameraColors.onStage, CameraColors.onStageMuted] : [colors.text, colors.textSecondary];
  const moved = made.controls.some((c, i) => at[i] !== c.start);
  return (
    <Animated.View entering={FadeIn.duration(Times.leave)} exiting={FadeOut.duration(Times.fade)} style={[styles.panel, { backgroundColor: stage ? CameraColors.scrim : colors.surfaceMuted }]}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: ink }]} numberOfLines={1}>
          {said(made.look.name, lang)}
        </Text>
        <Pressable
          onPress={() => onChange({ ...wear, controls: [] })}
          disabled={!moved}
          hitSlop={8}
          style={({ pressed }) => [styles.reset, (pressed || !moved) && { opacity: moved ? 0.6 : 0 }]}
          accessibilityRole="button"
          accessibilityElementsHidden={!moved}
        >
          <Text style={[Typography.label, { color: soft }]}>{t('lens.reset')}</Text>
        </Pressable>
        {doors && made.look.mine ? (
          <Pressable onPress={() => router.push(`/filter/${made.look.id}` as Href)} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel={t('lens.edit')}>
            <Ionicons name="create-outline" size={21} color={ink} />
          </Pressable>
        ) : null}
        <Pressable onPress={onClose} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel={t('common.done')}>
          <Ionicons name="checkmark" size={22} color={ink} />
        </Pressable>
      </View>
      <ScrollView style={{ maxHeight: height * 0.3 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="always">
        {made.controls.map((c, i) => {
          const name = said(c.name, lang);
          const much = `${Math.round(((at[i] - c.min) / (c.max - c.min)) * 100)}`;
          return (
            <View key={c.id} style={styles.control}>
              <View style={styles.words}>
                <Text style={[Typography.label, { color: ink }]} numberOfLines={1}>
                  {name}
                </Text>
                <Text style={[Typography.label, styles.much, { color: soft }]}>{much}</Text>
              </View>
              <Slider
                value={at[i]}
                min={c.min}
                max={c.max}
                home={c.start}
                label={name}
                said={much}
                tint={stage ? CameraColors.onStage : colors.primary}
                track={stage ? CameraColors.controlActive : colors.border}
                onChange={(v) => onChange({ ...wear, controls: at.map((was, k) => (k === i ? v : was)) })}
              />
            </View>
          );
        })}
        {made.controls.length ? null : <Text style={[Typography.caption, styles.none, { color: soft }]}>{t('lens.no_controls')}</Text>}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: { marginHorizontal: Spacing.md, borderRadius: Radii.xl, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', minHeight: Sizes.hitTarget, gap: Spacing.md },
  title: { ...Typography.bodyStrong, flex: 1 },
  reset: { minHeight: Sizes.hitTarget, justifyContent: 'center' },
  close: { width: Sizes.hitTarget, height: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center', marginRight: -Spacing.md },
  control: { paddingTop: Spacing.xs },
  words: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  much: { fontVariant: ['tabular-nums'] },
  none: { paddingVertical: Spacing.md },
});
