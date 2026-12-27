import { useId } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** Eased at both ends: a straight one is seen where it begins. */
const STEPS = [[0, 0], [0.18, 0.05], [0.38, 0.24], [0.6, 0.6], [0.8, 0.88], [1, 1]] as const;

/** From nothing at the top to a colour at the bottom, or the other way round. It does not depend on its size, so it can be stretched. */
export function Fade({ color, up = false, most = 1, style }: { color: string; up?: boolean; most?: number; style?: StyleProp<ViewStyle> }) {
  const id = useId().replace(/:/g, '');
  return (
    <View pointerEvents="none" aria-hidden style={style}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={id} x1="0" y1={up ? '1' : '0'} x2="0" y2={up ? '0' : '1'}>
            {STEPS.map(([at, a]) => <Stop key={at} offset={at} stopColor={color} stopOpacity={a * most} />)}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
