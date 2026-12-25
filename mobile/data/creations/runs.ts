import { sendRun, type RunReport } from '@/data/api/testing';
import { stackOf } from '@/data/creations/console';
import { installed } from '@/data/creations/installed';
import { phoneParts } from '@/data/this-phone';
import type { Probe } from '@/data/web-games/probe';

/**
 * How a version under test ran on this phone, told to whoever made it: how long
 * it was open, how many pictures it drew and what broke. Whoever tests something
 * said yes to that before (docs/tech/creators.md, section 4.7), and it is told
 * for nothing else.
 */
const ERRORS_MOST = 20;
const TEXT_MOST = 1000;
const STACK_MOST = 4000;

export type Run = { hear: (m: Probe) => void; end: () => void };

/** What is told of a run. Pure. */
export function runReport({ build, opened, ms, fps, errors }: { build: string; opened: number; ms: number; fps: readonly number[]; errors: ReadonlyMap<string, RunReport['errors'][number]> }, device: RunReport['device']): RunReport {
  // The first second is the page being put together.
  const steady = fps.slice(1);
  return {
    build,
    device,
    opened,
    seconds: Math.round(ms / 1000),
    ...(steady.length ? { fps: Math.round((steady.reduce((n, f) => n + f, 0) / steady.length) * 10) / 10 } : {}),
    errors: [...errors.values()],
  };
}

/** Somebody opened it. Null for anything that is not under test. */
export function beginRun(id: string): Run | null {
  const it = installed(id);
  if (it?.channel !== 'beta') return null;
  const { build } = it;
  const at = Date.now();
  const fps: number[] = [];
  const errors = new Map<string, RunReport['errors'][number]>();
  let over = false;
  return {
    hear: (m) => {
      if (m.type === 'frames') {
        fps.push(m.fps);
        return;
      }
      if (m.level !== 'error') return;
      const [message, stack] = [m.text.slice(0, TEXT_MOST), stackOf(m.stack ?? '').slice(0, STACK_MOST)];
      const key = `${message}\n${stack}`;
      const had = errors.get(key);
      if (had) had.count++;
      else if (errors.size < ERRORS_MOST) errors.set(key, { message, stack, count: 1 });
    },
    end: () => {
      if (over) return;
      over = true;
      void sendRun(id, runReport({ build, opened: 1, ms: Date.now() - at, fps, errors }, phoneParts())).catch(() => {});
    },
  };
}
