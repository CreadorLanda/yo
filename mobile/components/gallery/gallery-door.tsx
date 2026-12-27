import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { GalleryDoorScene } from '@/components/gallery/door-scene';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useGalleryDoor } from '@/data/creations/gallery';
import type { Kind } from '@/data/creations/model';

const SCENE = { w: 172, h: 124 };

/** The way into the gallery from another part of the app, open at one kind of thing or at all of them. Nothing where there is no gallery to go to. */
export function GalleryDoor({ kind, title, body, style }: { kind?: Kind; title: string; body: string; style?: StyleProp<ViewStyle> }) {
  const c = useTable();
  if (!useGalleryDoor()) return null;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/gallery', params: kind ? { kind } : {} } as Href)}
      style={({ pressed }) => [styles.door, { backgroundColor: c.tile }, style, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
    >
      <View style={styles.words}>
        <Text style={[Typography.h2, { color: c.text }]}>{title}</Text>
        <Text style={[Typography.callout, { color: c.soft }]}>{body}</Text>
      </View>
      <GalleryDoorScene bare kind={kind} {...SCENE} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  door: { borderRadius: Radii.xxl, flexDirection: 'row', flexWrap: 'wrap-reverse', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 148, padding: Spacing.lg, gap: 4 },
  pressed: { opacity: 0.8 },
});
