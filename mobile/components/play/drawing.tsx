import { memo, useId } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { Fonts } from '@/constants/theme';
import { useGameFont } from '@/data/play-font';
import { GAME_FONT } from '@/data/play-font-name';

/** An id for a drawing's own parts: `useId` alone has characters that `url(#…)` cannot hold. */
export const useDrawingId = () => `z${useId().replace(/\W/g, '')}`;

// If the face never arrives its numbers are the system's. A browser would
// otherwise use its serif.
const PLAIN = Platform.OS === 'web' ? `font-family="${Fonts?.sans.replace(/"/g, "'")}" font-weight="800"` : 'font-weight="800"';

/**
 * One of the drawings in `drawings/`. Whatever it means is said by what holds
 * it, so screen readers pass over it. One with a number on it waits for the
 * games' face rather than change under the eye.
 */
export const Drawing = memo(function Drawing({ svg, w, h, style }: { svg: string; w: number; h: number; style?: StyleProp<ViewStyle> }) {
  const font = useGameFont();
  const lettered = svg.includes('font-family');
  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[{ width: w, height: h }, style]}>
      {lettered && font === 'coming' ? null : (
        <SvgXml width={w} height={h} xml={lettered && font === 'missing' ? svg.replaceAll(`font-family="${GAME_FONT}"`, PLAIN) : svg} />
      )}
    </View>
  );
});
