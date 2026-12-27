import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { interpolate, scrollTo, useAnimatedReaction, useAnimatedRef, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { useEdge } from '@/components/gallery/edge';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';

/**
 * The parts of the gallery as large words, in the place of a title. The one
 * that is open is in full ink, and it passes from one to the next as the page
 * under the finger does.
 */
export function WordTabs({ words, pos, at, onPick }: {
  words: readonly string[];
  /** Which page is on the glass, in between two while it moves. */
  pos: SharedValue<number>;
  /** The one that is open, for a screen reader. */
  at: number;
  onPick: (i: number) => void;
}) {
  const row = useAnimatedRef<Animated.ScrollView>();
  const edge = useEdge();
  const [places, setPlaces] = useState<number[]>([]);
  const known = places.length === words.length && places.every((x) => x !== undefined);
  // The open word goes to the edge the pictures begin at, along with the page.
  useAnimatedReaction(
    () => pos.value,
    (p) => {
      if (known) scrollTo(row, interpolate(p, places.map((_, i) => i), places, 'clamp') - edge, 0, false);
    },
    [known, places, edge],
  );
  return (
    <View>
      <Animated.ScrollView ref={row} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, { paddingLeft: edge }]} accessibilityRole="tablist" keyboardShouldPersistTaps="handled">
        {words.map((word, i) => (
          <Word
            key={word}
            word={word}
            i={i}
            pos={pos}
            on={i === at}
            onPick={() => onPick(i)}
            onPlace={(x) => setPlaces((was) => (was[i] === x ? was : Object.assign([...was], { [i]: x })))}
          />
        ))}
      </Animated.ScrollView>
    </View>
  );
}

function Word({ word, i, pos, on, onPick, onPlace }: { word: string; i: number; pos: SharedValue<number>; on: boolean; onPick: () => void; onPlace: (x: number) => void }) {
  const c = useTable();
  // The ink lies over the grey word, so that nothing about its width changes on the way.
  const ink = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(pos.value - i)) }));
  return (
    <Pressable onPress={onPick} onLayout={(e) => onPlace(e.nativeEvent.layout.x)} hitSlop={{ top: 6, bottom: 6 }} accessibilityRole="tab" aria-selected={on} accessibilityLabel={word}>
      <Text style={[styles.word, styles.off, { color: c.soft }]} maxFontSizeMultiplier={1.4}>{word}</Text>
      <Animated.View style={[StyleSheet.absoluteFill, ink]} aria-hidden importantForAccessibility="no-hide-descendants">
        <Text style={[styles.word, { color: c.text }]} maxFontSizeMultiplier={1.4}>{word}</Text>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Room at the end for the last word to come to the edge.
  row: { paddingRight: 220, gap: Spacing.lg + 2, paddingVertical: Spacing.xs },
  word: { fontSize: 27, lineHeight: 34, fontWeight: '700', letterSpacing: -0.6 },
  off: { opacity: 0.74 },
});
