import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Thread } from '@/components/web-games/thread';
import type { Line } from '@/data/web-games/model';

/** From corner to corner, with a loop in the middle: what a code ties together. */
const TIES: Line = [[190, 700], [300, 760], [430, 660], [470, 480], [560, 360], [660, 430], [610, 560], [500, 520], [520, 380], [660, 270], [810, 300]];

/** The four corners that a code is held between. */
export function Corners({ size, color, thick = 3, round = 0.16 }: { size: number; color: string; thick?: number; round?: number }) {
  const [a, r, l] = [thick / 2, size * round, size * 0.24];
  const b = size - a;
  const d = `M${a} ${l} V${r} Q${a} ${a} ${r} ${a} H${l} M${size - l} ${a} H${size - r} Q${b} ${a} ${b} ${r} V${l} M${b} ${size - l} V${size - r} Q${b} ${b} ${size - r} ${b} H${size - l} M${l} ${b} H${r} Q${a} ${b} ${a} ${size - r} V${size - l}`;
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <Path d={d} stroke={color} strokeWidth={thick} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}

/** What stands for opening something from a computer. */
export function ScanFrame({ size, color }: { size: number; color: string }) {
  return (
    <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Corners size={size} color={color} />
      <Thread line={TIES} w={size} h={size} />
    </View>
  );
}
