import { useSyncExternalStore } from 'react';

import { countOf, withLine, withTurn, type Line } from '@/data/creations/console';
import { runsHow, withSecond, type Health, type Second } from '@/data/creations/frames';
import { tellComputer, type ToComputer } from '@/data/creations/tell-computer';
import type { OpenWork } from '@/data/creations/work';
import type { Creation } from '@/data/creations/model';
import type { Finding } from '@/data/creations/studio-model';
import type { Probe } from '@/data/web-games/probe';

/**
 * The tools of whoever makes something: what it says, how it runs and what went
 * wrong, for as long as it is open from the computer. They are over the whole
 * app and not on one page, since a mod is tried in a chat and a game can be
 * opened from one.
 */
export type Tools = {
  session: string;
  open: OpenWork;
  creation: Creation;
  /** What the checks said of this save. */
  findings: readonly Finding[];
  lines: readonly Line[];
  errors: number;
  /** The last minute, for a game. */
  seconds: readonly Second[];
  /** How long its first picture took, in ms. */
  opened: number | null;
  health: Health;
  /** Another number each time it is to be opened anew. */
  fresh: number;
};

/** How often what was heard is put on the glass: a console drawn at each line is slower than what it is about. */
const DRAWN_MS = 120;

let now: Tools | null = null;
let lines: readonly Line[] = [];
let computer: ToComputer | null = null;
let drawing: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(change: Partial<Tools>): void {
  if (!now) return;
  const next = { ...now, ...change };
  now = { ...next, errors: change.lines ? countOf(change.lines, 'error') : next.errors, health: runsHow(next.seconds, next.opened) };
  listeners.forEach((l) => l());
}
function draw(): void {
  drawing ??= setTimeout(() => {
    drawing = undefined;
    set({ lines });
  }, DRAWN_MS);
}

/** Opened, or saved again on the computer. `tells`: there is a computer that wants to hear what is said. */
export function putTools(session: string, open: OpenWork, creation: Creation, findings: readonly Finding[], { tells = true } = {}): void {
  if (now?.session !== session) {
    computer?.stop();
    computer = tells ? tellComputer(session) : null;
    lines = [];
    now = { session, open, creation, findings, lines, errors: 0, seconds: [], opened: null, health: 'fine', fresh: 0 };
    listeners.forEach((l) => l());
    return;
  }
  if (now.open.turn === open.turn) return;
  lines = withTurn(lines, open.turn, Date.now());
  set({ open, creation, findings, lines, seconds: [], opened: null });
}

export function endTools(session: string): void {
  if (now?.session !== session) return;
  computer?.stop();
  computer = null;
  clearTimeout(drawing);
  drawing = undefined;
  lines = [];
  now = null;
  listeners.forEach((l) => l());
}

/** What something says of itself. Whatever is not what is open from a computer is let through in silence. */
export function hearProbe(id: string, m: Probe): void {
  if (now?.open.it.id !== id) return;
  computer?.tell(m);
  if (m.type === 'frames') {
    set({ seconds: withSecond(now.seconds, m, Date.now()) });
    return;
  }
  lines = withLine(lines, m, Date.now());
  draw();
}

export function tellPainted(id: string, ms: number): void {
  if (now?.open.it.id === id) set({ opened: ms });
}

export function clearLines(): void {
  lines = [];
  set({ lines });
}

/** As if for the first time: after what it kept was emptied, or because somebody wants to see it begin. */
export function openAnew(): void {
  if (now) set({ fresh: now.fresh + 1, seconds: [], opened: null });
}

const read = () => now;
export const useOpenTools = (): Tools | null =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  }, read, read);
