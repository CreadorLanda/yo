import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Drawing } from '@/components/play/drawing';
import { woven, WOVEN } from '@/components/play/drawings/weave';
import type { Cloth } from '@/data/play-theme';

/** Fills what holds it with a game's cloth, whole, its woven band along the top. */
export function ClothGround({ cloth }: { cloth: Cloth }) {
  const [w, setW] = useState(0);
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: cloth.ground }]}
      onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))}
    >
      {w > 0 ? <Drawing svg={woven(cloth, w)} w={w} h={WOVEN} /> : null}
    </View>
  );
}
