import * as Font from 'expo-font';
import { useEffect, useSyncExternalStore } from 'react';

import { Ojuju_800ExtraBold } from '@expo-google-fonts/ojuju/800ExtraBold';

import { GAME_FONT } from './play-font-name';

/**
 * Loaded the first time a game is about to be drawn, not with the app: most
 * openings of the app never show one.
 */
export type GameFont = 'coming' | 'ready' | 'missing';

let state: GameFont = 'coming';
let asked = false;
const listeners = new Set<() => void>();

function load() {
  if (asked) return;
  asked = true;
  const settle = (next: GameFont) => {
    state = next;
    listeners.forEach((tell) => tell());
  };
  Font.loadAsync({ [GAME_FONT]: Ojuju_800ExtraBold }).then(
    () => settle('ready'),
    (error) => {
      console.warn('[play] game font not loaded', error);
      settle('missing');
    },
  );
}

const subscribe = (tell: () => void) => {
  listeners.add(tell);
  return () => void listeners.delete(tell);
};

/**
 * Whether the games' face can be named in a style. Until it is `ready` names
 * are in the theme's bold; if it is `missing` they stay so.
 */
export function useGameFont(): GameFont {
  useEffect(load, []);
  return useSyncExternalStore(subscribe, () => state, () => 'coming');
}
