import { memo, useId } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { parse, SvgAst } from 'react-native-svg';

import { Fonts } from '@/constants/theme';
import { useGameFont } from '@/data/play-font';
import { GAME_FONT } from '@/data/play-font-name';

/**
 * An id for a drawing's own parts. In a browser the whole page shares them, so
 * each drawing has its own; `useId` alone has characters that `url(#…)` cannot
 * hold. On a phone each drawing keeps its ids to itself, and with one for all,
 * eight pawns are one drawing, read once.
 */
export const useDrawingId = Platform.OS === 'web' ? () => `z${useId().replace(/\W/g, '')}_` : () => 'z';

const KEPT = 160;
const kept = new Map<string, ReturnType<typeof parse>>();
/** Reading a drawing takes longer than laying it out: each is read once, and the last ones are kept. */
function read(svg: string) {
  let ast = kept.get(svg);
  if (ast === undefined) {
    ast = parse(svg);
    if (kept.size >= KEPT) kept.delete(kept.keys().next().value!);
    kept.set(svg, ast);
  }
  return ast;
}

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
        <SvgAst ast={read(lettered && font === 'missing' ? svg.replaceAll(`font-family="${GAME_FONT}"`, PLAIN) : svg)} override={{ width: w, height: h }} />
      )}
    </View>
  );
});
