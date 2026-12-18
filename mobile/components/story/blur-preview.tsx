import {
  Blur,
  Canvas,
  ColorMatrix,
  Group,
  Image as SkiaImage,
  useImage,
} from '@shopify/react-native-skia';
import { useMemo } from 'react';
import { Dimensions } from 'react-native';

import { blurClipPath } from '@/data/bake-blur';
import { blurSigma, type Size } from '@/data/blur-geometry';
import type { StoryStroke } from '@/data/story-drawing';

const window = Dimensions.get('window');
/** The frame strokes are measured against: the window, from its top. */
const frame = { width: window.width, height: window.height };

/**
 * The photo blurred where the blur brush went, drawn over the photo while
 * composing (#559). The same clip and the same fit as the bake, so what is
 * hidden on screen is what is hidden in the file.
 */
export function BlurPreview({
  uri,
  strokes,
  stage,
  matrix,
}: {
  uri: string;
  strokes: readonly StoryStroke[];
  /** The box the photo is shown `cover` in. */
  stage: Size;
  /** The picked filter's colour matrix, so the blurred part matches the rest. */
  matrix?: number[] | null;
}) {
  const image = useImage(uri);
  const clip = useMemo(() => blurClipPath(strokes, frame), [strokes]);
  if (!image || !clip || stage.width === 0) return null;
  return (
    <Canvas
      style={{ position: 'absolute', top: 0, left: 0, width: frame.width, height: frame.height }}
      pointerEvents="none"
    >
      <Group clip={clip}>
        <SkiaImage image={image} x={0} y={0} width={stage.width} height={stage.height} fit="cover">
          {matrix ? <ColorMatrix matrix={matrix} /> : null}
          <Blur blur={blurSigma(stage.width)} mode="clamp" />
        </SkiaImage>
      </Group>
    </Canvas>
  );
}
