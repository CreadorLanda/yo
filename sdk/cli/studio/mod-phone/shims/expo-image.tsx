import { StyleSheet, type StyleProp, type ImageStyle } from 'react-native';

/** What the app draws pictures with, as a browser does it. */
export function Image({ source, contentFit = 'cover', style, accessibilityLabel }: { source: { uri: string } | null; contentFit?: 'cover' | 'contain' | 'fill'; style?: StyleProp<ImageStyle>; accessibilityLabel?: string }) {
  const s = StyleSheet.flatten(style) as React.CSSProperties;
  if (!source) return <div style={s} />;
  return <img src={source.uri} alt={accessibilityLabel ?? ''} draggable={false} style={{ ...s, objectFit: contentFit, display: 'block' }} />;
}
