import { AppState } from 'react-native';

import { sendRun } from '@/data/api/testing';
import { getCurrentUser } from '@/data/auth-store';
import { isNetworkError } from '@/data/connection';
import { installed } from '@/data/creations/installed';
import { readNote, writeNote } from '@/data/creations/notes';
import { begun, heard, readWaiting, reportOf, together, type Run, type RunReport } from '@/data/creations/run-report';
import { onModLog } from '@/data/mods/watch';
import { holdAccount } from '@/data/creations/sitting';
import { phoneParts } from '@/data/this-phone';
import type { Probe } from '@/data/web-games/probe';

/**
 * Tells whoever made something how its test version ran here. Whoever tests it
 * said yes to that before, and it is told for nothing else: anything that came
 * from the gallery is silent.
 */

/** Openings one after the other go as one. What broke goes at once. */
const SOON_MS = 60_000;

const place = () => `runs:${getCurrentUser()?.id ?? ''}`;
let waiting: Map<string, RunReport> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

const all = () => (waiting ??= readWaiting(readNote(place())));
const keep = () => writeNote(place(), all().size ? Object.fromEntries(all()) : null);

async function send(id: string, report: RunReport): Promise<void> {
  const held = holdAccount();
  try {
    await sendRun(id, report);
  } catch (e) {
    // It waits for a network. Any other answer would be the same the next time, and it is never told as somebody else.
    if (!isNetworkError(e) || held.aborted) return;
    const newer = all().get(id);
    all().set(id, (newer && together(report, newer)) ?? newer ?? report);
  }
}

/** Sends what is waiting. */
export async function sendRuns(): Promise<void> {
  clearTimeout(timer);
  timer = undefined;
  const mine = [...all()];
  if (!mine.length) return;
  all().clear();
  const held = holdAccount();
  await Promise.all(mine.map(([id, report]) => send(id, report)));
  if (!held.aborted) keep();
}

function add(id: string, report: RunReport): void {
  const was = all().get(id);
  const one = was ? together(was, report) : report;
  // The one before it was of another version, and goes by itself.
  const held = holdAccount();
  if (was && !one) void send(id, was).then(() => void (held.aborted || keep()));
  all().set(id, one ?? report);
  keep();
  if (report.errors.length) void sendRuns();
  else timer ??= setTimeout(() => void sendRuns(), SOON_MS);
}

/** Whoever leaves a test is not told on any more. */
export function dropRuns(id: string): void {
  if (all().delete(id)) keep();
}

export type Watched = { hear: (m: Probe) => void; end: () => void };

/** Somebody opened it. Null for anything that is not under test. */
export function beginRun(id: string): Watched | null {
  const it = installed(id);
  // Whoever looks at it for the team is no tester.
  if (it?.channel !== 'beta' || it.over) return null;
  let run: Run | null = begun(it.build, Date.now());
  const held = holdAccount();
  return {
    hear: (m) => {
      if (run) run = heard(run, m);
    },
    end: () => {
      const done = run;
      run = null;
      // Taken away in the meantime, it is nobody's business any more.
      if (done && !held.aborted && installed(id)?.channel === 'beta') add(id, reportOf(done, Date.now(), phoneParts()));
    },
  };
}

/** A mod has no page to open: it is awake while there is something for it to do, and each time is one opening. */
const awake = new Map<string, Watched>();
export function modWoke(id: string): void {
  modRests(id);
  const run = beginRun(id);
  if (run) awake.set(id, run);
}
export function modRests(id: string): void {
  awake.get(id)?.end();
  awake.delete(id);
}

/** For as long as somebody is signed in: what waited goes, and nothing waits while the app is away. */
export function watchRuns(): () => void {
  waiting = null;
  void sendRuns();
  const off = onModLog((id, { level, text }) => awake.get(id)?.hear({ type: 'log', level, text }));
  const sub = AppState.addEventListener('change', (state) => {
    if (state !== 'inactive') void sendRuns();
  });
  return () => {
    off();
    sub.remove();
    clearTimeout(timer);
    timer = undefined;
    awake.clear();
    waiting = null;
  };
}
