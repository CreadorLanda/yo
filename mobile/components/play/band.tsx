import { useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Drawing } from '@/components/play/drawing';
import { BAND, band } from '@/components/play/drawings/band';

/** The line of diamonds, as wide as what holds it. */
export function Band({ color, style }: { color: string; style?: StyleProp<ViewStyle> }) {
  const [w, setW] = useState(0);
  return (
    <View pointerEvents="none" aria-hidden style={[{ height: BAND, alignSelf: 'stretch' }, style]} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}>
      {w > 0 ? <Drawing svg={band(w, color)} w={w} h={BAND} /> : null}
    </View>
  );
}
