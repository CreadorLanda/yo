import { Image } from 'expo-image';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { EffectColors } from '@/constants/theme';
import type { EffectTake } from '@/data/effect-decks';
import { EFFECT_TALL, effectFrom, planEffect, shownAt, trackAt, type EffectPlan } from '@/data/effect-motion';
import { effectSheets, type EffectSheets } from '@/data/effect-sheets';

type Size = { width: number; height: number };

/**
 * What an effect does to a video while it plays, or to what the lens sees
 * while it records. The finished video is made by the server from the same
 * pictures and the same numbers, so this is what will be in it.
 *
 * Without an effect it is only the picture, in the same place of the tree: the
 * lens is not opened again when one is chosen.
 */
export function EffectStage({
  take,
  clock,
  fromMs = 0,
  end = 1,
  onFail,
  children,
}: {
  take: EffectTake | null;
  /** Milliseconds since the start of the clip. */
  clock: SharedValue<number>;
  /** How much of the start of the effect was cut. */
  fromMs?: number;
  /** How far down it is drawn, as a share of the frame: buttons may be below. */
  end?: number;
  /** Its pictures could not be drawn. */
  onFail?: () => void;
  children: ReactNode;
}) {
  const [box, setBox] = useState<Size | null>(null);
  const [drawn, setDrawn] = useState<{ take: EffectTake; sheets: EffectSheets } | null>(null);
  const plan = useMemo(() => (take ? effectFrom(planEffect(take.rows.length), fromMs) : null), [take, fromMs]);

  useEffect(() => {
    if (!take) return;
    let alive = true;
    effectSheets(take).then(
      (sheets) => alive && setDrawn({ take, sheets }),
      () => alive && onFail?.(),
    );
    return () => {
      alive = false;
    };
    // `onFail` is told once for each effect, whichever it is by then.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [take]);

  // The video covers the room it is in, so its frame may be larger than it.
  const frame = box && take ? coverFrame(box) : null;
  const camera = useAnimatedStyle(() => {
    if (!plan || !frame) return { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
    const zoom = trackAt(plan.zoom, clock.value);
    return {
      // Around the point it looks at, which stays where it is.
      transform: [
        { translateX: (plan.focus.x - 0.5) * frame.width * (1 - zoom) },
        { translateY: (plan.focus.y - 0.5) * frame.height * (1 - zoom) },
        { scale: zoom },
      ],
    };
  });

  return (
    <View
      style={styles.room}
      onLayout={(e) => setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      <Animated.View
        style={[
          frame && box
            ? { position: 'absolute', left: (box.width - frame.width) / 2, top: (box.height - frame.height) / 2, ...frame }
            : StyleSheet.absoluteFill,
          camera,
        ]}
      >
        {children}
        {plan && frame ? <Shade plan={plan} clock={clock} /> : null}
        {plan && frame && drawn && drawn.take === take ? (
          <View pointerEvents="none" style={[styles.layers, { height: frame.height * end }]}>
            {plan.layers.map((layer, i) => (
              <Layer key={i} layer={layer} uri={drawn.sheets[layer.sheet]} frame={frame} clock={clock} />
            ))}
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

function coverFrame(box: Size): Size {
  const width = Math.max(box.width, box.height / EFFECT_TALL);
  return { width, height: width * EFFECT_TALL };
}

function Shade({ plan, clock }: { plan: EffectPlan; clock: SharedValue<number> }) {
  const dim = useAnimatedStyle(() => ({ opacity: trackAt(plan.dim, clock.value) }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.shade, dim]} />;
}

function Layer({ layer, uri, frame, clock }: { layer: EffectPlan['layers'][number]; uri: string; frame: Size; clock: SharedValue<number> }) {
  const width = layer.w * frame.width;
  const height = layer.h * frame.height;
  const { crop } = layer;
  const moves = useAnimatedStyle(() => {
    const y = trackAt(layer.y, clock.value) * frame.height;
    const away = y > frame.height || y + height < 0;
    return { opacity: away ? 0 : shownAt(layer, clock.value), transform: [{ translateY: y }] };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.layer, { left: layer.x * frame.width, width, height }, moves]}>
      <Image
        source={uri}
        style={{
          position: 'absolute',
          left: (-crop.x / crop.w) * width,
          top: (-crop.y / crop.h) * height,
          width: width / crop.w,
          height: height / crop.h,
        }}
        contentFit="fill"
        cachePolicy="memory"
        accessible={false}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  room: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  shade: { backgroundColor: EffectColors.shade },
  layers: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  layer: { position: 'absolute', top: 0, overflow: 'hidden' },
});
