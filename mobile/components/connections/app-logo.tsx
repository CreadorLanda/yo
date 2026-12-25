import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { APP_LOGOS } from '@/components/connections/app-logos';
import { Radii, Sizes } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** The mark of a connected app, on a tile. One this version does not know gets a plain sign. */
export function AppLogo({ app, size = Sizes.listAvatar }: { app: string; size?: number }) {
  const { colors } = useTheme();
  const logo = Object.hasOwn(APP_LOGOS, app) ? APP_LOGOS[app] : undefined;
  const mark = Math.round(size * 0.5);
  return (
    <View
      style={[styles.tile, { width: size, height: size, backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}
      importantForAccessibility="no"
      accessibilityElementsHidden
    >
      {logo ? (
        <Svg width={mark} height={mark} viewBox="0 0 24 24">
          <Path d={logo.d} fill={logo.color ?? colors.text} />
        </Svg>
      ) : (
        <Ionicons name="apps-outline" size={mark} color={colors.textSecondary} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    borderRadius: Radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
