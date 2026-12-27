import Ionicons from '@expo/vector-icons/Ionicons';
import { Children, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';

/** Rows of one thing on one plain card, with a hairline between two. */
export function Card({ title, foot, children }: { title?: string; /** Under it, in small letters. */ foot?: string; children: ReactNode }) {
  const c = useTable();
  const rows = Children.toArray(children).filter(isValidElement);
  if (!rows.length) return null;
  return (
    <View style={styles.block}>
      {title ? <Text style={[Typography.label, styles.title, { color: c.soft }]} accessibilityRole="header">{title}</Text> : null}
      <View style={[styles.card, { backgroundColor: c.tile }]}>
        {rows.map((row, i) => (
          <View key={row.key ?? i}>
            {i > 0 ? <View style={[styles.line, { backgroundColor: c.line }]} /> : null}
            {row}
          </View>
        ))}
      </View>
      {foot ? <Text style={[Typography.caption, styles.title, { color: c.soft }]}>{foot}</Text> : null}
    </View>
  );
}

/** One row: what stands before it, two lines of words, and what is at its end. */
export function ListRow({ lead, icon, title, line, value, tone, strong, onPress, children }: {
  lead?: ReactNode;
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  line?: string;
  value?: string;
  tone?: 'danger';
  /** The second line matters now. */
  strong?: boolean;
  onPress?: () => void;
  /** In the place of the arrow. */
  children?: ReactNode;
}) {
  const c = useTable();
  const ink = tone === 'danger' ? c.error : c.text;
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.quiet }]} accessibilityRole={onPress ? 'button' : undefined}>
      {lead ?? (icon ? <Ionicons name={icon} size={21} color={tone === 'danger' ? c.error : c.soft} /> : null)}
      <View style={styles.words}>
        <Text style={[Typography.body, { color: ink }]} numberOfLines={2}>{title}</Text>
        {line ? <Text style={[Typography.caption, { color: strong ? c.text : c.soft }, strong && styles.strong]} numberOfLines={3}>{line}</Text> : null}
      </View>
      {value ? <Text style={[Typography.callout, styles.value, { color: c.soft }]} numberOfLines={1}>{value}</Text> : null}
      {children ?? (onPress && !tone ? <Ionicons name="chevron-forward" size={18} color={c.soft} /> : null)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  block: { gap: Spacing.sm },
  title: { marginHorizontal: Spacing.lg },
  card: { borderRadius: Radii.xl, overflow: 'hidden' },
  line: { height: StyleSheet.hairlineWidth, marginLeft: Spacing.lg },
  row: { minHeight: Sizes.control, flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm + 2 },
  words: { flex: 1, gap: 1 },
  strong: { fontWeight: '600' },
  value: { maxWidth: '46%' },
});
