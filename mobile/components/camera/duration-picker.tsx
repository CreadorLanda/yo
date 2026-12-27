import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { ShareSection } from '@/components/camera/audience-picker';
import { usePanelStyles, type PanelColors } from '@/components/story/story-panel';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { t } from '@/i18n';

/** Must stay inside the server's 1..72 bound (StoryTTLMinHours..Max, and StoriesMinHours..Max for a post). */
const TTL_CHOICES = [1, 3, 6, 12, 24, 36, 48, 72] as const;

export function ttlLabel(h: number): string {
  if (h === 1) return t('stories.duration_1h');
  if (h === 72) return t('stories.duration_max');
  return t('stories.duration_hours', { count: h });
}

/** How long something is among the stories: a story, or a post, which stays on the profile after. */
export function DurationPicker({ title, hours, onChange }: { title: string; hours: number; onChange: (hours: number) => void }) {
  const styles = usePanelStyles(make);
  return (
    <ShareSection title={title}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {TTL_CHOICES.map((h) => {
          const active = hours === h;
          return (
            <Pressable
              key={h}
              onPress={() => onChange(h)}
              style={[styles.chip, active && styles.chosen]}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.text, active && styles.chosenText]}>{ttlLabel(h)}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </ShareSection>
  );
}

const make = (c: PanelColors) => StyleSheet.create({
  row: { gap: Spacing.sm, padding: Spacing.md },
  chip: {
    minHeight: Sizes.iconButton,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.md,
    backgroundColor: c.quiet,
  },
  text: { ...Typography.label, color: c.text },
  chosen: { backgroundColor: c.on },
  chosenText: { color: c.onInk },
});
