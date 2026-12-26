import { StyleSheet, View } from 'react-native';

import { LensStill } from '@/components/lens/lens-still';
import type { Wear } from '@/data/lens/look';
import { BACKDROP_BLUR, BACKDROP_SHADE, type Size } from '@/data/story-layout';

/** The same as `story-backdrop.tsx`, with the blur of the browser. */
export function StoryBackdrop({ tiny, backdrop, canvas, wear }: { tiny: string | null; backdrop: string; canvas: Size; wear: Wear }) {
  if (backdrop !== 'blur') return <View style={[StyleSheet.absoluteFill, { backgroundColor: backdrop }]} />;
  if (!tiny) return null;
  const blur = BACKDROP_BLUR * canvas.width;
  return (
    <View style={[StyleSheet.absoluteFill, styles.cut]} pointerEvents="none">
      {/* Larger than what is seen of it: a blur lets the edge through. */}
      <View style={[styles.photo, { inset: -2 * blur }, { filter: `blur(${blur}px)` } as object]}>
        <LensStill uri={tiny} wear={wear} style={StyleSheet.absoluteFill} />
      </View>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(0,0,0,${BACKDROP_SHADE})` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  cut: { overflow: 'hidden' },
  photo: { position: 'absolute' },
});
