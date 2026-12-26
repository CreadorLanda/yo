import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { Sizes, Spacing, Typography } from '@/constants/theme';
import { isLiquidLayout } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';

/** The name of a tab, large, at the top of what is in it. It goes up with the list. */
export function TabTitle({ title, inset = Spacing.lg, children }: { title: string; /** The margin that the list does not give already. */ inset?: number; children?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { paddingHorizontal: inset }]}>
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
        {title}
      </Text>
      {children}
    </View>
  );
}

/** What the bar covers at the foot of a tab, where it floats over the list. */
export function useTabRoom(): number {
  const { layout } = useTheme();
  const { bottom } = useSafeAreaInsets();
  return isLiquidLayout(layout) && layout.tabBarPosition === 'bottom' ? Sizes.tabBar + Math.max(bottom, Spacing.md) : 0;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingTop: Spacing.xs, paddingBottom: Spacing.sm },
  title: { ...Typography.title, flex: 1 },
});
