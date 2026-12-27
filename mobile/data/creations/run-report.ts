import { stackOf } from '@/data/creations/console';
import { isRaw } from '@/data/creations/model';
import type { Probe } from '@/data/web-games/probe';

/**
 * How a version under test ran on this phone, as it is told to whoever made it:
 * how many times it was opened, for how long, how many pictures it drew and what
 * broke (docs/tech/creators.md, section 4.7). Pure.
 */
export type Fault = { message: string; stack: string; count: number };
export type Device = { model: string; os: string; app: string };
export type RunReport = { build: string; device: Device; opened: number; seconds: number; fps?: number; errors: Fault[] };

const FAULTS_MOST = 20;
const TEXT_MOST = 1000;
const STACK_MOST = 4000;
/** One that is left open all night was not used all night. */
const SECONDS_MOST = 6 * 3600;

const same = (a: Fault, b: Fault) => a.message === b.message && a.stack === b.stack;

function withFault(all: readonly Fault[], fault: Fault): Fault[] {
  const at = all.findIndex((f) => same(f, fault));
  if (at >= 0) return all.map((f, i) => (i === at ? { ...f, count: f.count + fault.count } : f));
  return all.length < FAULTS_MOST ? [...all, fault] : [...all];
}

/** One opening of it, as it goes. */
export type Run = { build: string; at: number; fps: number[]; errors: Fault[] };
export const begun = (build: string, at: number): Run => ({ build, at, fps: [], errors: [] });

export function heard(run: Run, m: Probe): Run {
  if (m.type === 'frames') return { ...run, fps: [...run.fps, m.fps] };
  if (m.level !== 'error') return run;
  return { ...run, errors: withFault(run.errors, { message: m.text.slice(0, TEXT_MOST) || '?', stack: stackOf(m.stack ?? '').slice(0, STACK_MOST), count: 1 }) };
}

const round = (n: number) => Math.round(n * 10) / 10;

export function reportOf(run: Run, now: number, device: Device): RunReport {
  // The first second is the page being put together.
  const steady = run.fps.slice(1);
  return {
    build: run.build,
    device,
    opened: 1,
    seconds: Math.min(SECONDS_MOST, Math.max(0, Math.round((now - run.at) / 1000))),
    ...(steady.length ? { fps: round(steady.reduce((n, f) => n + f, 0) / steady.length) } : {}),
    errors: run.errors,
  };
}

/** Two of the same version as one. Null when they are of two, since each is told of its own. */
export function together(a: RunReport, b: RunReport): RunReport | null {
  if (a.build !== b.build) return null;
  const parts = [a, b].flatMap(({ fps, seconds }) => (fps === undefined ? [] : [{ fps, weight: Math.max(1, seconds) }]));
  const weight = parts.reduce((n, p) => n + p.weight, 0);
  return {
    build: a.build,
    device: b.device,
    opened: a.opened + b.opened,
    seconds: a.seconds + b.seconds,
    ...(weight ? { fps: round(parts.reduce((n, p) => n + p.fps * p.weight, 0) / weight) } : {}),
    errors: b.errors.reduce<Fault[]>(withFault, a.errors),
  };
}

const text = (raw: unknown, most: number) => (typeof raw === 'string' ? raw.slice(0, most) : '');
const count = (raw: unknown) => (typeof raw === 'number' && Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0);

/** The ones that were waiting for a network when the app closed, each under what it is about. */
export function readWaiting(raw: unknown): Map<string, RunReport> {
  const out = new Map<string, RunReport>();
  if (!isRaw(raw)) return out;
  for (const [id, r] of Object.entries(raw)) {
    if (!isRaw(r) || typeof r.build !== 'string' || !isRaw(r.device)) continue;
    const { model, os, app } = r.device;
    out.set(id, {
      build: r.build,
      device: { model: text(model, 60), os: text(os, 40), app: text(app, 20) },
      opened: count(r.opened),
      seconds: count(r.seconds),
      ...(typeof r.fps === 'number' && Number.isFinite(r.fps) ? { fps: r.fps } : {}),
      errors: (Array.isArray(r.errors) ? r.errors : []).slice(0, FAULTS_MOST).flatMap((f) => (isRaw(f) && f.message ? [{ message: text(f.message, TEXT_MOST), stack: text(f.stack, STACK_MOST), count: Math.max(1, count(f.count)) }] : [])),
    });
  }
  return out;
}
