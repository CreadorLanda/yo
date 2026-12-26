import { Blur, Canvas, Fill, Image as SkiaImage } from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';

import type { Wear } from '@/data/lens/look';
import { BACKDROP_BLUR, BACKDROP_SHADE, type Size } from '@/data/story-layout';
import { useWornImage } from '@/hooks/use-worn-image';

/** What is behind the photos of a story: a colour, or the first of them, blurred, with the filter that they wear. */
export function StoryBackdrop({ tiny, backdrop, canvas, wear }: { tiny: string | null; backdrop: string; canvas: Size; wear: Wear }) {
  const image = useWornImage(backdrop === 'blur' ? tiny : null, wear, 256);
  if (backdrop !== 'blur') return <View style={[StyleSheet.absoluteFill, { backgroundColor: backdrop }]} />;
  if (!image) return null;
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <SkiaImage image={image} x={0} y={0} width={canvas.width} height={canvas.height} fit="cover">
        <Blur blur={BACKDROP_BLUR * canvas.width} mode="clamp" />
      </SkiaImage>
      <Fill color={`rgba(0,0,0,${BACKDROP_SHADE})`} />
    </Canvas>
  );
}
