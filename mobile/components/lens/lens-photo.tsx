import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { LensStill } from '@/components/lens/lens-still';
import { useEngine } from '@/data/lens/engine';
import { BARE, isBare, type Wear } from '@/data/lens/look';
import { useLens } from '@/hooks/use-lens';
import type { Engine } from '@/modules/zwo-lens';

type Props = {
  uri: string;
  wear: Wear;
  /** The phone could not go on with it. What it says to the person was said already. */
  turnedOff: (said: string) => void;
  /** As it was, for as long as somebody holds it to compare. */
  bare?: boolean;
  /** Nothing of it cut, instead of all of the room covered. */
  whole?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * A photo with its filter, as it will be written, and as fast as a finger moves a
 * slider. There is a card's worth of work behind each of these: for the one that
 * is being looked at. The others are `LensStill`.
 */
export function LensPhoto(props: Props) {
  const { uri, wear, bare, whole, style } = props;
  const engine = useEngine();
  if (typeof engine === 'object') return <Drawn engine={engine} {...props} />;
  return <LensStill uri={uri} wear={bare ? BARE : wear} whole={whole} style={style} />;
}

function Drawn({ engine, uri, wear, turnedOff, bare = false, whole = false, style }: Props & { engine: Engine }) {
  const lens = useLens(engine, wear, turnedOff);
  const [failed, setFailed] = useState<string | null>(null);
  if (lens && lens.bare !== bare) lens.bare = bare;
  if (failed === uri) return <LensStill uri={uri} wear={bare ? BARE : wear} whole={whole} style={style} />;
  return (
    <View style={style}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit={whole ? 'contain' : 'cover'} />
      {lens && !isBare(wear) ? <engine.View lens={lens.key} photo={uri} whole={whole} style={StyleSheet.absoluteFill} onFailed={() => setFailed(uri)} /> : null}
    </View>
  );
}
