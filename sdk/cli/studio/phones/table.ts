import type { RoomSeen } from '../../src/play/driver.ts';
import { store } from '../store.ts';
import { Net } from './net.ts';

/** How somebody is at the table: they play, they watch, or the network left them. */
export type Seat = 'sits' | 'watches' | 'fell';

export const table = {
  now: store<{ seated: ReadonlyMap<number, Seat>; decides: number | null; turn: number }>({ seated: new Map(), decides: null, turn: 0 }),
  net: new Net(),
  delay: (a: number, b: number): number => table.net.between(a, b),
  seenBy: (_id: number): RoomSeen | null => null,
  hearWords: (_ear: (from: number) => void): (() => void) => () => {},
};
