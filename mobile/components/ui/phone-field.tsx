import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { CountrySheet } from '@/components/ui/country-sheet';
import { closeKeyboard } from '@/components/ui/keyboard-away';
import { openKeyboard } from '@/components/ui/open-keyboard';
import { Text, type TextInputHandle } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { countryName, countryOf, flagOf } from '@/data/countries';
import { readPhone, type PhoneEntry } from '@/data/phone-number';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

/**
 * Where a phone number is written, in every place that asks for one. The
 * country is chosen from a list, never typed, and the example in the field is
 * a number of that country. One pasted with its code chooses its own country.
 */
export function PhoneField({
  label,
  value,
  onChange,
}: {
  label?: string;
  value: PhoneEntry;
  onChange: (value: PhoneEntry) => void;
}) {
  const { colors, card } = useTheme();
  const [choosing, setChoosing] = useState(false);
  const input = useRef<TextInputHandle>(null);
  /** A country was chosen: what is missing is the number. */
  const chose = useRef(false);
  const country = countryOf(value.country);

  return (
    <View style={styles.wrap}>
      {label ? <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text> : null}
      <View style={styles.row}>
        <Pressable
          onPress={() => {
            closeKeyboard();
            setChoosing(true);
          }}
          style={({ pressed }) => [
            styles.country,
            { backgroundColor: card, borderColor: colors.border },
            pressed && { backgroundColor: colors.surfaceMuted },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t('countries.button', { country: countryName(country, getLocale()), code: country.dial })}
          accessibilityHint={t('countries.title')}
        >
          <Text style={styles.flag}>{flagOf(country.iso)}</Text>
          <Text style={[styles.code, { color: colors.text }]}>+{country.dial}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
        </Pressable>
        <View style={styles.number}>
          <TextField
            inputRef={input}
            value={value.number}
            onChangeText={(text) => onChange(readPhone(text, value.country))}
            placeholder={country.example}
            keyboardType="phone-pad"
            accessibilityLabel={label ?? t('settings.phone')}
            maxLength={28}
          />
        </View>
      </View>
      <CountrySheet
        visible={choosing}
        chosen={country.iso}
        onChoose={(iso) => {
          chose.current = true;
          onChange({ ...value, country: iso });
          setChoosing(false);
        }}
        onClose={() => setChoosing(false)}
        onGone={() => {
          if (chose.current) openKeyboard(() => input.current);
          chose.current = false;
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.sm },
  label: { ...Typography.label },
  row: { flexDirection: 'row', gap: Spacing.md },
  country: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: Sizes.control,
    paddingHorizontal: Spacing.md,
    borderWidth: 1,
    borderRadius: Radii.md,
  },
  flag: { fontSize: 20, lineHeight: 26 },
  code: { ...Typography.body },
  number: { flex: 1 },
});
