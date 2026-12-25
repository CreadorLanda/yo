import { ApiError } from '@/data/api/client';
import { sendLog, type LogBody } from '@/data/api/creators';
import type { Level, Probe } from '@/data/web-games/probe';

/**
 * What something under test says on the phone, sent to the computer it is made
 * on, where whoever makes it is looking. It goes in handfuls, and what the
 * network does not take in time is let go of: a console is not worth a queue.
 */
const EVERY_MS = 700;
const LINES_MOST = 200;
/** Well under the 64 KB that the server takes, since letters with accents weigh more. */
const LETTERS_MOST = 30_000;
const WAIT_MOST = 400;

export type ToComputer = {
  line: (said: { level: Level; text: string; stack?: string }) => void;
  frames: (f: Extract<Probe, { type: 'frames' }>) => void;
  stop: () => void;
};

export function tellComputer(session: string, device: string): ToComputer {
  let lines: LogBody['lines'] = [];
  let frames: LogBody['frames'];
  let busy = false;
  let over = false;

  const send = async () => {
    if (busy || over || (!lines.length && !frames)) return;
    busy = true;
    let letters = 0;
    let n = 0;
    while (n < lines.length && n < LINES_MOST && (letters += lines[n].text.length + (lines[n].stack?.length ?? 0)) < LETTERS_MOST) n++;
    // One that is too long by itself still goes, cut.
    const now = lines.slice(0, Math.max(1, n)).map((l) => ({ ...l, text: l.text.slice(0, 4096), ...(l.stack ? { stack: l.stack.slice(0, 4096) } : {}) }));
    const pictures = frames;
    try {
      await sendLog(session, { lines: now, ...(pictures ? { frames: pictures } : {}), device });
      lines = lines.slice(now.length);
      if (frames === pictures) frames = undefined;
    } catch (e) {
      // It was closed on the computer. Nobody is listening any more.
      if (e instanceof ApiError && (e.status === 404 || e.status === 410)) over = true;
    } finally {
      busy = false;
    }
  };
  const timer = setInterval(() => void send(), EVERY_MS);
  return {
    line: ({ level, text, stack }) => {
      if (over) return;
      lines = [...lines.slice(1 - WAIT_MOST), { at: Date.now(), level, text, ...(stack ? { stack } : {}) }];
    },
    frames: ({ fps, worst, long, memory }) => {
      frames = { fps, worst, long, ...(memory ? { memory } : {}) };
    },
    stop: () => {
      clearInterval(timer);
      void send().finally(() => {
        over = true;
      });
    },
  };
}
