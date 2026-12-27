import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { useEdge } from '@/components/gallery/edge';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { withAlpha } from '@/data/theme-model';

export type ChipOption = { id: string; label: string; icon?: keyof typeof Ionicons.glyphMap; onPress?: () => void };

export function Chip({ label, on, icon, onPress, radio = true }: { label: string; on: boolean; icon?: keyof typeof Ionicons.glyphMap; onPress: () => void; /** One of several, of which one is chosen. */ radio?: boolean }) {
  const c = useTable();
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      style={({ pressed }) => [styles.chip, { backgroundColor: on ? withAlpha(c.band, 0.16) : c.quiet }, pressed && styles.pressed]}
      accessibilityRole={radio ? 'radio' : 'button'}
      {...(radio ? { 'aria-checked': on } : {})}
      accessibilityLabel={label}
      hitSlop={6}
    >
      {icon ? <Ionicons name={icon} size={15} color={on ? c.text : c.soft} /> : null}
      <Text style={[Typography.label, { color: on ? c.text : c.soft }]}>{label}</Text>
    </Pressable>
  );
}

/** A row of them that goes off the edge, under the finger. */
export function ChipRow({ options, value, onChange, children }: { options: readonly ChipOption[]; value: string; onChange: (id: string) => void; children?: React.ReactNode }) {
  const edge = useEdge();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingHorizontal: edge }]} accessibilityRole="radiogroup">
      {children}
      {options.map((o) => (
        <Chip key={o.id} label={o.label} icon={o.icon} on={o.id === value} onPress={() => onChange(o.id)} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: Spacing.sm, alignItems: 'center' },
  chip: { minHeight: 34, borderRadius: Radii.pill, paddingHorizontal: Spacing.md + 2, flexDirection: 'row', alignItems: 'center', gap: 6 },
  pressed: { opacity: 0.7 },
});
