import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';

/** The icon of a creation, or its first letter while there is none. The corners are the app's: whatever is drawn in it is cut to them. */
export function CreationIcon({ uri, name, size, ring }: { uri?: string; name: string; size: number; /** Around it, where it lies on a picture. */ ring?: string }) {
  const c = useTable();
  const edge = ring ? Math.max(2, size * 0.05) : 0;
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={[styles.icon, { width: size + edge * 2, height: size + edge * 2, borderRadius: size * 0.24 + edge, padding: edge, backgroundColor: ring ?? c.quiet }]}>
      <View style={[styles.icon, { width: size, height: size, borderRadius: size * 0.24, backgroundColor: c.quiet }]}>
        <Text style={{ fontSize: size * 0.42, lineHeight: size * 0.52, fontWeight: '700', color: c.soft }} allowFontScaling={false}>{[...name][0]?.toUpperCase()}</Text>
        {uri ? <Image source={uri} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={140} accessible={false} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ icon: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' } });
