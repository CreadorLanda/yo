import { roomOf } from './room';
import type { Zwo } from './types';
import { createZwo } from './zwo';

/**
 * Zwo, as a game sees it: who plays, the look they chose, rooms with friends, boards, and a little space of its own.
 *
 * @example
 * await zwo.ready();
 * document.body.style.background = zwo.theme.ground;
 */
export const zwo: Zwo = createZwo(() => import('./alone.js'), roomOf);

export type {
  Can,
  Card,
  EndReason,
  Get,
  Insets,
  Me,
  Myself,
  Player,
  Room,
  RoomEvents,
  Score,
  Smooth,
  Start,
  Stop,
  Theme,
  Turns,
  Zwo,
} from './types';
