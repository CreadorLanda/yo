import type { Hem } from '@/data/cloth-shape';

/**
 * The way into the games from a conversation: a corner of cloth in groups, an
 * icon in the header one to one. The corner lies over the thread, so it gives
 * way: it shrinks, or goes up behind the header, rather than cover something
 * that can be tapped.
 */
export type Door = 'corner' | 'icon' | null;

type Conversation = { group: boolean; channel: boolean; self: boolean; bot: boolean; canCall: boolean; gameAllowed: boolean };

/** Whoever may not call here may not open a table either: the server asks the same. */
export function gamesDoor({ group, channel, self, bot, canCall, gameAllowed }: Conversation): Door {
  if (channel || self || bot || !canCall || !gameAllowed) return null;
  return group ? 'corner' : 'icon';
}

/** In points, with `y` counting from the bottom of the header. */
export type Rect = { x: number; y: number; w: number; h: number };
export type CornerForm = 'full' | 'small' | 'tucked' | 'gone';

/** What the finger gets, against the top right corner. */
export const CORNER_SIZE = { full: { w: 126, h: 70 }, small: { w: 76, h: 44 } } as const;
/** What a thread leaves empty above its first message, so that it can be read clear of the corner. */
export const roomAbove = (door: Door) => (door === 'corner' ? CORNER_SIZE.full.h + 8 : 0);
/** How far back in the thread the corner is still whole. */
const READING_BACK = 48;
/** The smallest that is comfortable to tap. */
const TARGET = 44;

/** Whether enough of a target is left beside the corner, or below it, to be tapped. */
function leaves(corner: { w: number; h: number }, w: number, target: Rect): boolean {
  const x = w - corner.w;
  if (target.x + target.w <= x || target.y >= corner.h || target.y + target.h <= 0) return true;
  const needW = Math.min(TARGET, target.w);
  const needH = Math.min(TARGET, target.h);
  const beside = x - target.x >= needW && target.h >= needH;
  const below = target.y + target.h - corner.h >= needH && target.w >= needW;
  return beside || below;
}

type Around = {
  /** The width of the thread. */
  w: number;
  searching: boolean;
  selecting: boolean;
  scrolled: number;
  keyboard: boolean;
  /** The sealed messages notice is out, on the same line. */
  pill: boolean;
  /** A screen reader is on, or the keyboard is on the corner: there it is not in the way, and must not leave. */
  assisted: boolean;
  targets: readonly Rect[];
};

export function cornerForm({ w, searching, selecting, scrolled, keyboard, pill, assisted, targets }: Around): CornerForm {
  if (searching || selecting) return 'gone';
  const shy = scrolled > READING_BACK || keyboard || pill;
  if (!shy && targets.every((target) => leaves(CORNER_SIZE.full, w, target))) return 'full';
  if (assisted || targets.every((target) => leaves(CORNER_SIZE.small, w, target))) return 'small';
  return 'tucked';
}

/** Where the cloth hangs in each form. Out of sight, `ax` is where it will come down from. */
export function cornerRest(form: CornerForm, w: number, ax: number = w - 38): Hem {
  if (form === 'full') return { ax: w - 63, ay: 66, m: 1.1 };
  if (form === 'small') return { ax: w - 38, ay: 36, m: 1.15 };
  return { ax, ay: -46, m: 1.1 };
}

/** Only whoever opened the table tells the chat, and only where they may write. */
export function sendsCard({ opened, canWrite, gameAllowed }: { opened?: boolean; canWrite: boolean; gameAllowed: boolean }): boolean {
  return opened === true && canWrite && gameAllowed;
}

/** While one runs, further calls do nothing. */
export function oneAtATime<A extends unknown[]>(run: (...args: A) => Promise<void>): (...args: A) => Promise<void> {
  let running = false;
  return async (...args) => {
    if (running) return;
    running = true;
    try {
      await run(...args);
    } finally {
      running = false;
    }
  };
}
