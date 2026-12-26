import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/text';
import { CameraColors, Radii, Spacing, Typography } from '@/constants/theme';
import { EFFECT_DECKS, effectTitle, type EffectId } from '@/data/effect-decks';
import { t } from '@/i18n';

/** The effects to film with, along the bottom of the camera. The first is none. */
export function EffectChips({ value, onChange }: { value: EffectId | null; onChange: (id: EffectId | null) => void }) {
  const chips = [
    { id: null, icon: 'ban' as const, name: t('effects.none') },
    ...EFFECT_DECKS.map((deck) => ({ id: deck.id, icon: deck.icon, name: effectTitle(deck.id, t) })),
  ];
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {chips.map((chip) => {
        const on = chip.id === value;
        const ink = on ? CameraColors.stage : CameraColors.onStage;
        return (
          <Pressable
            key={chip.id ?? 'none'}
            onPress={() => {
              Haptics.selectionAsync();
              onChange(chip.id);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            style={[styles.chip, on && styles.chipOn]}
          >
            <Ionicons name={chip.icon} size={16} color={ink} />
            <Text style={[styles.name, { color: ink }]}>{chip.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: Spacing.sm, paddingHorizontal: Spacing.lg },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    borderRadius: Radii.pill,
    // What the lens sees behind it can be anything, white included.
    backgroundColor: CameraColors.scrim,
    borderWidth: 1,
    borderColor: CameraColors.hairline,
    paddingHorizontal: Spacing.md,
  },
  chipOn: { backgroundColor: CameraColors.onStage, borderColor: CameraColors.onStage },
  name: { ...Typography.label },
});
