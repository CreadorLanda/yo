import type { ComponentType } from 'react';
import type { WebPlay } from '@/data/web-games/model';
import type { Phone, Set, Start } from '../phones/phone.ts';
import type { Seat } from '../phones/table.ts';
import type { Look } from '../phones/themes.ts';
import { store, type Store } from '../store.ts';
import type { OnlySome } from '../actions.ts';
import type { Tab } from '../ui.ts';
import type { IconName } from '../drawn.ts';
import type { Words } from '../words/index.ts';

/** What lies between the phones, for the thread that is drawn from one to the next. */
export type Ties = {
  readonly now: Store<{ seated: ReadonlyMap<number, Seat>; decides: ReadonlySet<number>; turn: number }>;
  /** How long a word takes from one to the other, in ms. */
  delay(a: number, b: number): number;
  /** Called with the phone that said something. */
  hearWords(ear: (from: number) => void): () => void;
};

/** Where nothing goes from one phone to another. */
export const noTies: Ties = {
  now: store<ReturnType<Ties['now']['get']>>({ seated: new Map(), decides: new Set(), turn: 0 }),
  delay: () => 0,
  hearWords: () => () => {},
};

/**
 * One kind of thing that is made here. Everything around it is the same for all
 * of them: phones, themes, networks, the console, the check, sending. What is not
 * the same is in here, and a new kind is one more file beside this one.
 */
export type Stage = {
  /** The phone of somebody who has it. `start`: what it is opened with. */
  phone(id: number, set: Set, box: Record<string, unknown> | undefined, start: Start | null): Phone;
  /** What is on the screen of that phone. */
  Inside: ComponentType<{ phone: Phone; look: Look; onSent: (from: Phone, play: WebPlay) => void }>;
  /** What is said under it, beside the name of whose it is, when nothing more important is. */
  Says?: ComponentType<{ phone: Phone }>;
  ties: Ties;
  /** Of the panel, from the left. */
  tabs: readonly { id: Tab; name: (w: Words) => string; icon: IconName; Inside: ComponentType }[];
  /** How many phones there are the first time. */
  first(): number;
  /** Which actions mean something here, of those that not every kind has (actions.ts, `ONLY_SOME`). */
  can: readonly OnlySome[];
};
