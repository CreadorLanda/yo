import { createContext, useContext } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

/** What a sheet hears from the things on it (see `SheetModal`). */
export type Inside = {
  /** The sheet says how tall it is. */
  lay: (height: number) => void;
  /** How far down the list on it has been scrolled. */
  scrolled: SharedValue<number>;
};
export const InsideSheet = createContext<Inside | null>(null);

/** For the view that covers a whole sheet: says how tall it is. */
export function useSheetEdge() {
  const lay = useContext(InsideSheet)?.lay;
  return lay ? (e: LayoutChangeEvent) => lay(e.nativeEvent.layout.height) : undefined;
}

/** Goes inside a sheet that has no `SheetGlass`. */
export function SheetEdge() {
  return <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={useSheetEdge()} />;
}
