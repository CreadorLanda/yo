import { playMove, type PlayMove } from '@/data/api/play';
import { isNetworkError } from '@/data/connection';

/** Short at first: most of what a network loses is one request, not the whole connection. */
const AGAIN_MS: readonly number[] = [250, 700, 1500, 3000];

/** A phone that changes network can leave a request without an answer for ever, and Android sets no limit of its own. */
const ANSWER_MS = 6000;

const last = new Map<string, Promise<unknown>>();

/** Sent once, and given up on when nothing comes back. */
async function once(table: string, move: PlayMove, patience: number): Promise<void> {
  const stop = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const silence = new Promise<never>((_, no) => {
    timer = setTimeout(() => {
      no(new Error('timed out'));
      stop.abort();
    }, patience);
  });
  try {
    await Promise.race([playMove(table, move, stop.signal), silence]);
  } finally {
    clearTimeout(timer);
  }
}

async function insist(table: string, move: PlayMove, waits: readonly number[], patience: number): Promise<void> {
  for (let i = 0; ; i += 1) {
    try {
      return await once(table, move, patience);
    } catch (e) {
      // Stamped with its turn, the server knows it for the same one if it had arrived after all.
      if (!('ply' in move) || !isNetworkError(e) || i >= waits.length) throw e;
      await new Promise((r) => setTimeout(r, waits[i]));
    }
  }
}

/**
 * Sends a move, after the ones already on their way to that table: two requests
 * can overtake each other, and saying it before the card is down is no move.
 */
export function sendMove(table: string, move: PlayMove, waits = AGAIN_MS, patience = ANSWER_MS): Promise<void> {
  const before = last.get(table);
  const go = before ? before.then(() => insist(table, move, waits, patience)) : insist(table, move, waits, patience);
  const settled = go.catch(() => {});
  last.set(table, settled);
  void settled.then(() => {
    if (last.get(table) === settled) last.delete(table);
  });
  return go;
}
