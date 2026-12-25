import { memo, useId } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { parse, SvgAst } from 'react-native-svg';

import { Painted } from '@/components/ui/painted';
import { nameOf } from '@/data/painted';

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

const shapes = (svg: string, w: number, h: number) => <SvgAst ast={read(svg)} override={{ width: w, height: h }} />;
/** Larger than this, a board, it takes longer to paint and keep than to draw. */
const LARGE = 240 * 240;

/**
 * One of the drawings in `drawings/`. Whatever it means is said by what holds
 * it, so screen readers pass over it.
 */
export const Drawing = memo(function Drawing({ svg, w, h, style }: { svg: string; w: number; h: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants" style={[{ width: w, height: h }, style]}>
      {w * h > LARGE ? shapes(svg, w, h) : <Painted name={nameOf(svg)} make={() => svg} w={w} h={h} otherwise={() => shapes(svg, w, h)} />}
    </View>
  );
});
