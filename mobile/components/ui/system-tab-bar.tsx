import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import type { ComponentProps } from 'react';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { appleGlass } from '@/components/ui/apple-glass';
import { Sizes, Spacing } from '@/constants/theme';
import { resolveIcon, type IconSlot } from '@/data/theme-icons';
import { useTheme } from '@/hooks/use-theme';
import { ZwoTabBar, type TabItem } from '@/modules/zwo-tab-bar';

/** Whether the bar can be the system's own: an iPhone with the glass of iOS 26, and a build that has it. */
export const systemTabBar = appleGlass && ZwoTabBar !== null;

type Drawn = { icon: string; full: string };

/** One icon as a picture of its shape. Null when it is an image that somebody chose: the system would paint it over. */
async function pictureOf(resolved: ReturnType<typeof resolveIcon>, size: number): Promise<string | null> {
  if (resolved.kind === 'image') return null;
  const { family, name } = resolved.glyph;
  const drawn =
    family === 'material'
      ? await MaterialIcons.getImageSource(name as ComponentProps<typeof MaterialIcons>['name'], size, 'black')
      : await Ionicons.getImageSource(name as ComponentProps<typeof Ionicons>['name'], size, 'black');
  return drawn?.uri ?? null;
}

/** The icons of the bar as pictures. Null until all of them are there, or when one cannot be. */
export function useTabPictures(slots: readonly IconSlot[]): Drawn[] | null {
  const { layout, icons } = useTheme();
  const [drawn, setDrawn] = useState<Drawn[] | null>(null);
  const { iconSet, iconScale } = layout;
  const which = slots.join();
  useEffect(() => {
    if (!systemTabBar) return;
    let here = true;
    const size = Math.round(24 * iconScale);
    const all = (which.split(',') as IconSlot[]).map(async (slot) => {
      const icon = await pictureOf(resolveIcon(slot, iconSet, icons), size);
      const full = await pictureOf(resolveIcon(slot, iconSet === 'outline' ? 'filled' : iconSet, icons), size);
      return icon && full ? { icon, full } : null;
    });
    Promise.all(all).then(
      (it) => here && setDrawn(it.every((one) => one !== null) ? it : null),
      () => here && setDrawn(null),
    );
    return () => {
      here = false;
    };
  }, [which, iconSet, iconScale, icons]);
  return drawn;
}

/** The bar of iOS 26 itself, over the pages. `onPick` says whether it was followed. */
export function SystemTabBar({ items, selected, onPick }: { items: TabItem[]; selected: number; onPick: (index: number) => boolean }) {
  const { colors, isDark } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const [turn, setTurn] = useState(0);
  if (!ZwoTabBar) return null;
  return (
    <ZwoTabBar
      style={[styles.bar, { height: Sizes.tabBar + Math.max(bottom, Spacing.md) }]}
      items={items}
      selected={selected}
      turn={turn}
      tint={colors.primary}
      badgeTint={colors.danger}
      dark={isDark}
      onPick={({ nativeEvent }) => {
        if (!onPick(nativeEvent.index)) setTurn((n) => n + 1);
      }}
    />
  );
}

const styles = StyleSheet.create({ bar: { position: 'absolute', left: 0, right: 0, bottom: 0 } });
