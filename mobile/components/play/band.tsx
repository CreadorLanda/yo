import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Drawing } from '@/components/play/drawing';
import { BAND, band } from '@/components/play/drawings/band';
import { useSize } from '@/hooks/use-size';

/** The line of diamonds, as wide as what holds it. */
export function Band({ color, style }: { color: string; style?: StyleProp<ViewStyle> }) {
  const { size, ref, onLayout } = useSize();
  const w = Math.round(size.w);
  return (
    <View pointerEvents="none" aria-hidden style={[{ height: BAND, alignSelf: 'stretch' }, style]} ref={ref} onLayout={onLayout}>
      {w > 0 ? <Drawing svg={band(w, color)} w={w} h={BAND} /> : null}
    </View>
  );
}
