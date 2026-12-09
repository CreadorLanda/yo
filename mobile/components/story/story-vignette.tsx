import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/**
 * Shade at the top and bottom of a photo story, so the progress bar and the
 * reply row read on any picture. It fades in from clear: solid blocks drew two
 * hard-edged bands across the photo that the composer never showed.
 */
export function StoryVignette() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="vignetteTop" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0B0C10" stopOpacity={0.55} />
            <Stop offset="1" stopColor="#0B0C10" stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id="vignetteBottom" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0B0C10" stopOpacity={0} />
            <Stop offset="1" stopColor="#0B0C10" stopOpacity={0.6} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="22%" fill="url(#vignetteTop)" />
        <Rect x="0" y="70%" width="100%" height="30%" fill="url(#vignetteBottom)" />
      </Svg>
    </View>
  );
}
