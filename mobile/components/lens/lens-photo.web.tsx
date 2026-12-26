import { Image } from 'expo-image';
import { createElement, useEffect, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { LensStill } from '@/components/lens/lens-still';
import { BARE, isBare, type Wear } from '@/data/lens/look';
import { useMade } from '@/hooks/use-lens';
import { useWebLens } from '@/hooks/use-web-lens';

type Props = { uri: string; wear: Wear; turnedOff: (said: string) => void; bare?: boolean; whole?: boolean; style?: StyleProp<ViewStyle> };

/** The same as `lens-photo.tsx`, on the card of a computer. */
export function LensPhoto({ uri, wear, turnedOff, bare = false, whole = false, style }: Props) {
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const made = useMade(wear);
  const { lens, turn } = useWebLens(canvas, wear, made, turnedOff);
  const [shown, setShown] = useState<string | null>(null);

  useEffect(() => {
    if (!lens || lens === 'none' || !room.width) return;
    const dense = Math.min(2, window.devicePixelRatio || 1);
    lens.resize({ width: room.width * dense, height: room.height * dense });
  }, [lens, room]);

  const wide = Math.ceil(room.width * 2);
  useEffect(() => {
    if (!lens || lens === 'none' || !wide) return;
    let on = true;
    let seen: ImageBitmap | null = null;
    void (async () => {
      const blob = await (await fetch(uri)).blob();
      const all = await createImageBitmap(blob, { imageOrientation: 'from-image' });
      // The browser makes it smaller better than a card does, which would skip points.
      const by = Math.min(1, wide / all.width);
      seen = by < 1 ? await createImageBitmap(all, { resizeWidth: Math.round(all.width * by), resizeHeight: Math.round(all.height * by), resizeQuality: 'high' }) : all;
      if (seen !== all) all.close();
      if (!on) return seen.close();
      lens.look(seen, { whole });
      setShown(uri);
    })().catch(() => {});
    return () => {
      on = false;
      lens.look(null);
      seen?.close();
      setShown(null);
    };
  }, [lens, uri, wide, whole]);

  useEffect(() => {
    if (lens && lens !== 'none') lens.bare(bare);
  }, [lens, bare]);

  if (lens === 'none') return <LensStill uri={uri} wear={bare ? BARE : wear} whole={whole} style={style} />;
  return (
    <View style={style} onLayout={(e) => setRoom({ width: Math.round(e.nativeEvent.layout.width), height: Math.round(e.nativeEvent.layout.height) })}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit={whole ? 'contain' : 'cover'} />
      {createElement('canvas', { key: turn, ref: setCanvas, 'aria-hidden': true, style: { position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: shown === uri && !isBare(wear) ? 1 : 0 } })}
    </View>
  );
}
