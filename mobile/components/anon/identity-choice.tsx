import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ANON_TTL_OPTIONS, ttlLabel } from '@/data/anon-model';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Name or Anónimo, with what each one means said next to it. */
export function IdentityChoice({
  anonymous,
  onChange,
}: {
  anonymous: boolean;
  onChange: (anonymous: boolean) => void;
}) {
  const { colors } = useTheme();
  const option = (value: boolean, icon: keyof typeof Ionicons.glyphMap, label: string, hint: string) => {
    const on = anonymous === value;
    return (
      <Pressable
        onPress={() => onChange(value)}
        style={[
          styles.option,
          { borderColor: on ? colors.primary : colors.border, backgroundColor: colors.surface },
        ]}
        accessibilityRole="radio"
        accessibilityState={{ checked: on }}
        accessibilityLabel={label}
      >
        <Ionicons name={icon} size={22} color={on ? colors.primary : colors.textSecondary} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>{hint}</Text>
        </View>
        <Ionicons
          name={on ? 'radio-button-on' : 'radio-button-off'}
          size={20}
          color={on ? colors.primary : colors.textMuted}
        />
      </Pressable>
    );
  };
  return (
    <View style={styles.group} accessibilityRole="radiogroup">
      {option(true, 'eye-off-outline', t('anon_conv.appear_anon'), t('anon_conv.appear_anon_hint'))}
      {option(false, 'person-outline', t('anon_conv.appear_name'), t('anon_conv.appear_name_hint'))}
    </View>
  );
}

/** The expiry chips: 1h, 6h, 12h, 24h. */
export function TTLChoice({ value, onChange }: { value: number; onChange: (seconds: number) => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.chips} accessibilityRole="radiogroup">
      {ANON_TTL_OPTIONS.map((s) => {
        const on = s === value;
        return (
          <Pressable
            key={s}
            onPress={() => onChange(s)}
            style={[
              styles.chip,
              { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surface },
            ]}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
          >
            <Text style={[styles.chipText, { color: on ? colors.onPrimary : colors.text }]}>{ttlLabel(s)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: Spacing.sm },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: 1.5,
  },
  label: { ...Typography.bodyStrong },
  hint: { ...Typography.caption },
  chips: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap' },
  chip: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  chipText: { ...Typography.label },
});
