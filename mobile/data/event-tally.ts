/**
 * Who is going to each group event (#336), as this phone knows it.
 *
 * What the server counted and what the person has just answered are kept
 * apart: an answer given without a network shows at once and is counted in,
 * and numbers that arrive in the meantime do not undo it. Sending it is
 * data/event-rsvp.ts.
 */
import { useSyncExternalStore } from 'react';

export type EventAnswer = 'going' | 'maybe' | 'no';
export type EventCounts = Record<EventAnswer, number>;
/** `''` is no answer. */
export type EventTally = { counts: EventCounts; mine: EventAnswer | '' };
/** From the server; `mine` is absent when it only says the numbers moved. */
export type EventTallyDTO = { counts: EventCounts; mine?: EventAnswer | '' };

type Entry = { server: EventTally; pending?: EventAnswer | ''; view: EventTally };

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
let onChange: ((id: string) => void) | null = null;

/** The numbers with an answer still on its way counted in. */
export function withAnswer(server: EventTally, pending: EventAnswer | '' | undefined): EventTally {
  if (pending === undefined || pending === server.mine) return server;
  const counts = { ...server.counts };
  if (server.mine) counts[server.mine] = Math.max(0, counts[server.mine] - 1);
  if (pending) counts[pending] += 1;
  return { counts, mine: pending };
}

function put(id: string, server: EventTally, pending: EventAnswer | '' | undefined) {
  entries.set(id, { server, pending, view: withAnswer(server, pending) });
  listeners.forEach((l) => l());
  onChange?.(id);
}

const count = (n: unknown) => (typeof n === 'number' && n > 0 ? Math.floor(n) : 0);

export function noteTally(messageId: string | number, dto: EventTallyDTO): void {
  const id = String(messageId);
  const known = entries.get(id);
  const server: EventTally = {
    counts: { going: count(dto.counts?.going), maybe: count(dto.counts?.maybe), no: count(dto.counts?.no) },
    mine: dto.mine ?? known?.server.mine ?? '',
  };
  put(id, server, known?.pending);
}

/** `undefined` when nothing is waiting any more. Does nothing for an event not known. */
export function setPendingAnswer(messageId: string, answer: EventAnswer | '' | undefined): void {
  const known = entries.get(messageId);
  if (known) put(messageId, known.server, answer);
}

export const pendingAnswer = (messageId: string) => entries.get(messageId)?.pending;
export const tallyOf = (messageId: string) => entries.get(messageId);

/** Called with each event whose numbers moved, to keep them on disk. */
export function onTallyChange(fn: ((id: string) => void) | null): void {
  onChange = fn;
}

export function resetTallies(): void {
  entries.clear();
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Undefined for an event that cannot be answered: a copy, or from an old version. */
export function useEventTally(messageId: string | undefined): EventTally | undefined {
  const read = () => (messageId ? entries.get(messageId)?.view : undefined);
  return useSyncExternalStore(subscribe, read, read);
}
