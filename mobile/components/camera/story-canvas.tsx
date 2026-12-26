import { Blur, Canvas, Fill, Image as SkiaImage } from '@shopify/react-native-skia';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { LensPhoto } from '@/components/lens/lens-photo';
import { LensStill } from '@/components/lens/lens-still';
import { LensVideo } from '@/components/lens/lens-video';
import type { Wear } from '@/data/lens/look';
import { useWornImage } from '@/hooks/use-worn-image';
import {
  BACKDROP_BLUR,
  BACKDROP_SHADE,
  cellCrop,
  gridCells,
  looseBox,
  looseRadius,
  MAX_CELL_ZOOM,
  maxScale,
  MIN_SPOT_SCALE,
  resolveLayout,
  type CellCrop,
  type LayoutItem,
  type Size,
  type Spot,
  type StoryLayout,
} from '@/data/story-layout';

const SETTLE = { duration: 180 };

/**
 * The photos and videos of a story, each in its place, moved and pinched
 * with the fingers. What it draws is what comes out: the same places go to
 * the photo written on the phone and to the video the server makes.
 */
export function StoryCanvas({
  items,
  layout,
  canvas,
  stage,
  tiny,
  wear,
  onWornOff,
  playing,
  silent,
  editable,
  onSpot,
  onCrop,
  onTouch,
}: {
  items: readonly LayoutItem[];
  layout: StoryLayout;
  /** The story's own shape, as wide as the stage. */
  canvas: Size;
  /** The room on screen, which the canvas covers as the viewer's does. */
  stage: Size;
  /** A tiny still of the first item, for the blurred background. */
  tiny: string | null;
  wear: Wear;
  /** The phone could not go on with the filter. */
  onWornOff: () => void;
  playing: boolean;
  /** A song plays over it: the videos keep quiet. */
  silent: boolean;
  editable: boolean;
  onSpot: (key: string, spot: Spot) => void;
  onCrop: (key: string, crop: CellCrop) => void;
  /** A finger took hold of one: it comes to the front. */
  onTouch: (key: string) => void;
}) {
  const heard = items.find((it) => it.kind === 'video')?.key;
  const loose = layout.template === 'free' || items.length < 2;
  const cells = loose ? [] : gridCells(layout.template, canvas);
  const media = (item: LayoutItem) => (
    <ItemMedia item={item} alone={items.length === 1} wear={wear} onWornOff={onWornOff} playing={playing} muted={silent || item.key !== heard} />
  );
  const ordered = loose ? resolveLayout(layout, items, canvas).map((p) => p.key) : items.map((it) => it.key);

  return (
    <View
      style={{
        position: 'absolute',
        left: (stage.width - canvas.width) / 2,
        top: (stage.height - canvas.height) / 2,
        width: canvas.width,
        height: canvas.height,
        overflow: 'hidden',
      }}
    >
      <Backdrop tiny={tiny} backdrop={layout.backdrop} canvas={canvas} wear={wear} />
      {/* Always in the same order, so bringing one forward never restarts a video. */}
      {items.map((item, i) =>
        loose ? (
          <LooseItem
            key={item.key}
            item={item}
            count={items.length}
            spot={layout.spots[item.key] ?? { x: 0.5, y: 0.5, scale: 1, rotation: 0 }}
            canvas={canvas}
            z={ordered.indexOf(item.key) + 1}
            enabled={editable}
            onSpot={onSpot}
            onTouch={onTouch}
          >
            {media(item)}
          </LooseItem>
        ) : cells[i] ? (
          <CellItem
            key={item.key}
            item={item}
            cell={cells[i]}
            crop={layout.crops[item.key]}
            radius={looseRadius(items.length, 1, 0, canvas)}
            enabled={editable}
            onCrop={onCrop}
          >
            {media(item)}
          </CellItem>
        ) : null,
      )}
    </View>
  );
}

function Backdrop({ tiny, backdrop, canvas, wear }: { tiny: string | null; backdrop: string; canvas: Size; wear: Wear }) {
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

/** `alone`: the one there is, which has the card to itself. Of several photos each is drawn when something changes. */
function ItemMedia({ item, alone, wear, onWornOff, playing, muted }: { item: LayoutItem; alone: boolean; wear: Wear; onWornOff: () => void; playing: boolean; muted: boolean }) {
  if (item.kind === 'video') {
    return (
      <LensVideo uri={item.uri} wear={wear} turnedOff={onWornOff} playing={playing} muted={muted} style={StyleSheet.absoluteFill}>
        <LoopingVideo uri={item.uri} playing={playing} muted={muted} />
      </LensVideo>
    );
  }
  return alone ? <LensPhoto uri={item.uri} wear={wear} turnedOff={onWornOff} style={StyleSheet.absoluteFill} /> : <LensStill uri={item.uri} wear={wear} style={StyleSheet.absoluteFill} />;
}

/** Moved, pinched and turned freely. Alone on the story, the whole screen takes the fingers. */
function LooseItem({
  item,
  count,
  spot,
  canvas,
  z,
  enabled,
  onSpot,
  onTouch,
  children,
}: {
  item: LayoutItem;
  count: number;
  spot: Spot;
  canvas: Size;
  z: number;
  enabled: boolean;
  onSpot: (key: string, spot: Spot) => void;
  onTouch: (key: string) => void;
  children: ReactNode;
}) {
  const box = looseBox(item, canvas, count);
  const largest = maxScale(item, canvas, count);
  const x = useSharedValue(spot.x);
  const y = useSharedValue(spot.y);
  const scale = useSharedValue(spot.scale);
  const rotation = useSharedValue(spot.rotation);
  const from = useSharedValue({ x: 0, y: 0, scale: 1, rotation: 0 });

  // To where the gesture settled, or to where a layout put it.
  useEffect(() => {
    x.value = withTiming(spot.x, SETTLE);
    y.value = withTiming(spot.y, SETTLE);
    scale.value = withTiming(spot.scale, SETTLE);
    rotation.value = withTiming(spot.rotation, SETTLE);
  }, [spot.x, spot.y, spot.scale, spot.rotation, x, y, scale, rotation]);

  const { width: cw, height: ch } = canvas;
  const key = item.key;
  const done = () => {
    'worklet';
    runOnJS(onSpot)(key, { x: x.value, y: y.value, scale: scale.value, rotation: rotation.value });
  };
  const pan = Gesture.Pan()
    .enabled(enabled)
    .minDistance(6)
    .onStart(() => {
      from.value = { ...from.value, x: x.value, y: y.value };
      runOnJS(onTouch)(key);
    })
    .onUpdate((e) => {
      x.value = from.value.x + e.translationX / cw;
      y.value = from.value.y + e.translationY / ch;
    })
    .onEnd(done);
  const pinch = Gesture.Pinch()
    .enabled(enabled)
    .onStart(() => {
      from.value = { ...from.value, scale: scale.value };
      runOnJS(onTouch)(key);
    })
    .onUpdate((e) => {
      scale.value = Math.min(largest, Math.max(MIN_SPOT_SCALE, from.value.scale * e.scale));
    })
    .onEnd(done);
  const turn = Gesture.Rotation()
    .enabled(enabled)
    .onStart(() => {
      from.value = { ...from.value, rotation: rotation.value };
    })
    .onUpdate((e) => {
      rotation.value = from.value.rotation + (e.rotation * 180) / Math.PI;
    })
    .onEnd(done);
  const gesture = Gesture.Simultaneous(pan, pinch, turn);

  const placed = useAnimatedStyle(() => ({
    // The scale enlarges the corners too, so they are drawn that much smaller.
    borderRadius:
      (looseRadius(count, scale.value, rotation.value, canvas) * Math.min(1, scale.value)) / Math.max(0.01, scale.value),
    transform: [
      { translateX: x.value * cw - box.width / 2 },
      { translateY: y.value * ch - box.height / 2 },
      { rotate: `${rotation.value}deg` },
      { scale: scale.value },
    ],
  }));
  const picture = (
    <Animated.View style={[styles.loose, { width: box.width, height: box.height }, placed]}>{children}</Animated.View>
  );

  if (count === 1) {
    return (
      <GestureDetector gesture={gesture}>
        <View style={StyleSheet.absoluteFill} collapsable={false}>
          {picture}
        </View>
      </GestureDetector>
    );
  }
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.loose, { width: box.width, height: box.height, zIndex: z }, placed]}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}

/** Held in its cell: the fingers choose which part of it shows. */
function CellItem({
  item,
  cell,
  crop,
  radius,
  enabled,
  onCrop,
  children,
}: {
  item: LayoutItem;
  cell: { x: number; y: number; w: number; h: number };
  crop?: CellCrop;
  radius: number;
  enabled: boolean;
  onCrop: (key: string, crop: CellCrop) => void;
  children: ReactNode;
}) {
  const at = crop ?? { zoom: 1, x: 0.5, y: 0.5 };
  const base = cellCrop(item, cell);
  // The whole item at the size that just covers the cell; zoom enlarges it from here.
  const w = cell.w / base.w;
  const h = cell.h / base.h;
  const zoom = useSharedValue(at.zoom);
  const x = useSharedValue(at.x);
  const y = useSharedValue(at.y);
  const from = useSharedValue({ zoom: 1, x: 0.5, y: 0.5 });
  useEffect(() => {
    zoom.value = withTiming(at.zoom, SETTLE);
    x.value = withTiming(at.x, SETTLE);
    y.value = withTiming(at.y, SETTLE);
  }, [at.zoom, at.x, at.y, zoom, x, y]);

  const size = { width: item.width, height: item.height };
  const key = item.key;
  const done = () => {
    'worklet';
    // Kept as the middle of what is really shown, not of where the finger went.
    const c = cellCrop(size, cell, { zoom: zoom.value, x: x.value, y: y.value });
    runOnJS(onCrop)(key, { zoom: zoom.value, x: c.x + c.w / 2, y: c.y + c.h / 2 });
  };
  const pan = Gesture.Pan()
    .enabled(enabled)
    .minDistance(6)
    .onStart(() => {
      from.value = { ...from.value, x: x.value, y: y.value };
    })
    .onUpdate((e) => {
      x.value = from.value.x - e.translationX / (w * zoom.value);
      y.value = from.value.y - e.translationY / (h * zoom.value);
    })
    .onEnd(done);
  const pinch = Gesture.Pinch()
    .enabled(enabled)
    .onStart(() => {
      from.value = { ...from.value, zoom: zoom.value };
    })
    .onUpdate((e) => {
      zoom.value = Math.min(MAX_CELL_ZOOM, Math.max(1, from.value.zoom * e.scale));
    })
    .onEnd(done);

  const inside = useAnimatedStyle(() => {
    const c = cellCrop(size, cell, { zoom: zoom.value, x: x.value, y: y.value });
    const z = zoom.value;
    return {
      transform: [
        { translateX: -c.x * w * z + (w * (z - 1)) / 2 },
        { translateY: -c.y * h * z + (h * (z - 1)) / 2 },
        { scale: z },
      ],
    };
  });

  return (
    <GestureDetector gesture={Gesture.Simultaneous(pan, pinch)}>
      <View
        collapsable={false}
        style={{ position: 'absolute', left: cell.x, top: cell.y, width: cell.w, height: cell.h, borderRadius: radius, overflow: 'hidden' }}
      >
        <Animated.View style={[{ width: w, height: h }, inside]}>{children}</Animated.View>
      </View>
    </GestureDetector>
  );
}

/**
 * A clip of the story, looping behind the tools so the person sees what they
 * picked. It has its own sound unless a song was put on it: then the song is
 * what the story sounds like, as in the viewer. Quiet on the share step and
 * while the app is behind something else.
 */
function LoopingVideo({ uri, playing, muted }: { uri: string; playing: boolean; muted: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = muted;
  });
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  useEffect(() => {
    if (playing && foreground) player.play();
    else player.pause();
  }, [playing, foreground, player]);

  return (
    <VideoView
      player={player}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
      nativeControls={false}
      allowsFullscreen={false}
      allowsPictureInPicture={false}
      // A surface of its own cannot be turned or rounded on Android.
      surfaceType="textureView"
      pointerEvents="none"
    />
  );
}

const styles = StyleSheet.create({
  loose: { position: 'absolute', left: 0, top: 0, overflow: 'hidden' },
});
