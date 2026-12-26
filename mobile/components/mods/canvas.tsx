import { Canvas, createPicture, Picture, Skia, type SkImage, type SkPicture } from '@shopify/react-native-skia';
import { useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent, type ViewStyle } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

import { useCanvasLoop, useHold, type Finger } from '@/components/mods/canvas-loop';
import { skiaPen } from '@/components/mods/pen';
import { usePlace } from '@/components/mods/place';
import { play } from '@/data/mods/canvas';
import type { Props } from '@/data/mods/nodes';
import { useStableCallback } from '@/hooks/use-stable-callback';

/** The canvas of a mod, drawn with Skia. The script gives numbers, and this is where they become a picture. */
export function ModCanvas({ id, props, style }: { id: number; props: Props; style: ViewStyle }) {
  const { file, word, inChat, hold } = usePlace();
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Nothing is drawn yet, and that is a picture too: the Skia of a phone takes no null.
  const [nothing] = useState(() => createPicture(() => {}, Skia.XYWHRect(0, 0, 1, 1)));
  const picture = useSharedValue<SkPicture>(nothing);
  const images = useRef(new Map<string, SkImage | null>());
  const past = useRef<SkPicture[]>([]);
  /** What was drawn last, to be drawn again when a picture that it wanted is there. */
  const last = useRef<Float32Array | null>(null);
  const held = useHold(hold);

  const image = (name: string): SkImage | null => {
    const got = images.current.get(name);
    if (got !== undefined) return got;
    // It is there from the next picture on.
    images.current.set(name, null);
    const uri = file(name);
    if (uri)
      void Skia.Data.fromURI(uri).then((data) => {
        images.current.set(name, Skia.Image.MakeImageFromEncoded(data));
        if (last.current) show(last.current);
      }, () => {});
    return null;
  };
  const show = useStableCallback((numbers: Float32Array) => {
    last.current = numbers;
    const made = createPicture((canvas) => play(numbers, skiaPen(canvas, image), word), Skia.XYWHRect(0, 0, size.width, size.height));
    picture.value = made;
    // The last ones are kept: the thread that draws may still be at the one before.
    past.current.push(made);
    if (past.current.length > 4) past.current.shift()?.dispose();
  });
  const finger = useCanvasLoop(id, {
    ...size,
    paused: props.paused === true,
    turn: props.turn,
    touched: props.onTouch === true,
    draw: show,
  });
  const each = (kind: Finger['kind']) => (e: GestureResponderEvent) => {
    held(kind, e.nativeEvent.pageX, e.nativeEvent.pageY);
    for (const t of e.nativeEvent.changedTouches) finger({ kind, id: Number(t.identifier), x: t.locationX, y: t.locationY });
  };

  return (
    <View
      style={[styles.canvas, style]}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: Math.round(layout.width), height: Math.round(layout.height) })}
      accessible
      accessibilityRole="image"
      accessibilityLabel={props.label as string | undefined}
      {...(props.onTouch
        ? {
            // A finger on a game is the game's, and the list under it does not take it. In a chat, a finger that goes up or down is of the chat.
            onStartShouldSetResponder: () => true,
            onResponderTerminationRequest: () => !!inChat,
            onResponderTerminate: each('cancel'),
            onTouchStart: each('down'),
            onTouchMove: each('move'),
            onTouchEnd: each('up'),
            onTouchCancel: each('cancel'),
          }
        : null)}
    >
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Picture picture={picture} />
      </Canvas>
    </View>
  );
}

const styles = StyleSheet.create({ canvas: { overflow: 'hidden', minHeight: 40, alignSelf: 'stretch' } });
