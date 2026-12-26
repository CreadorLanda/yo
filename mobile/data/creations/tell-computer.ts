import { ApiError } from '@/data/api/client';
import { sendLog } from '@/data/api/creators';
import { handful, type LogLine } from '@/data/creations/log-line';
import type { Probe } from '@/data/web-games/probe';

/**
 * What something under test says on the phone, sent to the computer it is made
 * on, where whoever makes it is looking. It goes in handfuls, and what the
 * network does not take in time is let go of: a console is not worth a queue.
 */
const EVERY_MS = 700;
const WAIT_MOST = 400;
const LONG = 4096;

export type ToComputer = { tell: (said: Probe) => void; stop: () => void };

export function tellComputer(session: string): ToComputer {
  let lines: readonly LogLine[] = [];
  let busy = false;
  let over = false;

  const send = async () => {
    if (busy || over || !lines.length) return;
    busy = true;
    const now = handful(lines);
    try {
      await sendLog(session, now);
      const gone = new Set(now);
      lines = lines.filter((l) => !gone.has(l));
    } catch (e) {
      // It was closed on the computer. Nobody is listening any more.
      if (e instanceof ApiError && (e.status === 404 || e.status === 410)) over = true;
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(() => void send(), EVERY_MS);
  return {
    tell: (said) => {
      if (over) return;
      const at = Date.now();
      // Of how it runs only the last second counts, if the ones before could not be sent.
      const others = said.type === 'frames' ? lines.filter((l) => l.type !== 'frames') : lines;
      const line: LogLine = said.type === 'frames' ? { ...said, at } : { ...said, at, text: said.text.slice(0, LONG), ...(said.stack ? { stack: said.stack.slice(0, LONG) } : {}) };
      lines = [...others.slice(1 - WAIT_MOST), line];
    },
    stop: () => {
      clearInterval(timer);
      void send().finally(() => {
        over = true;
      });
    },
  };
}
