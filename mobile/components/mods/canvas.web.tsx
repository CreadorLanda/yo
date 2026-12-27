import { useRef, useState } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { useCanvasLoop, useHold, type Finger } from '@/components/mods/canvas-loop';
import { pagePen } from '@/components/mods/pen.web';
import { usePlace } from '@/components/mods/place';
import { play } from '@/data/mods/canvas';
import type { Props } from '@/data/mods/nodes';
import { resolveFontFace } from '@/data/theme-fonts';
import { useThemeFontFamily } from '@/data/theme-store';
import { useStableCallback } from '@/hooks/use-stable-callback';

/** The canvas of a mod, drawn with the one of the page. */
export function ModCanvas({ id, props, style }: { id: number; props: Props; style: ViewStyle }) {
  const { file, word, inChat, hold } = usePlace();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const canvas = useRef<HTMLCanvasElement>(null);
  const images = useRef(new Map<string, HTMLImageElement>());
  const down = useRef(new Set<number>());
  const family = useThemeFontFamily();
  /** What was drawn last, to be drawn again when a picture that it wanted is there. */
  const last = useRef<Float32Array | null>(null);
  const held = useHold(hold);

  const image = (name: string): HTMLImageElement | null => {
    let it = images.current.get(name);
    if (!it) {
      it = new Image();
      const uri = file(name);
      it.onload = () => last.current && show(last.current);
      if (uri) it.src = uri;
      images.current.set(name, it);
    }
    return it.complete && it.naturalWidth ? it : null;
  };
  const show = useStableCallback((numbers: Float32Array) => {
    last.current = numbers;
    const it = canvas.current;
    const c = it?.getContext('2d');
    if (!it || !c) return;
    const by = Math.min(3, window.devicePixelRatio || 1);
    if (it.width !== Math.round(size.width * by) || it.height !== Math.round(size.height * by)) {
      it.width = Math.round(size.width * by);
      it.height = Math.round(size.height * by);
    }
    c.reset();
    c.scale(by, by);
    play(numbers, pagePen(c, (weight) => resolveFontFace(family, weight), image), word);
  });
  const finger = useCanvasLoop(id, {
    ...size,
    paused: props.paused === true,
    turn: props.turn,
    touched: props.onTouch === true,
    draw: show,
  });
  const tell = (kind: Finger['kind']) => (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (kind === 'down') {
      e.currentTarget.setPointerCapture(e.pointerId);
      down.current.add(e.pointerId);
    } else if (!down.current.has(e.pointerId)) return;
    else if (kind !== 'move') down.current.delete(e.pointerId);
    held(kind, e.clientX, e.clientY);
    const box = e.currentTarget.getBoundingClientRect();
    // What is around it may be shown smaller than it is.
    const by = size.width / (box.width || 1);
    finger({ kind, id: e.pointerId, x: (e.clientX - box.left) * by, y: (e.clientY - box.top) * by });
  };

  return (
    <View
      style={[styles.canvas, style]}
      onLayout={({ nativeEvent: { layout } }) => setSize({ width: Math.round(layout.width), height: Math.round(layout.height) })}
      accessibilityRole="image"
      accessibilityLabel={props.label as string | undefined}
    >
      <canvas
        ref={canvas}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', touchAction: !props.onTouch ? 'auto' : inChat ? 'pan-y' : 'none' }}
        onPointerDown={tell('down')}
        onPointerMove={tell('move')}
        onPointerUp={tell('up')}
        onPointerCancel={tell('cancel')}
      />
    </View>
  );
}

const styles = StyleSheet.create({ canvas: { overflow: 'hidden', minHeight: 40, alignSelf: 'stretch' } });
