import type { MyVersion, VersionState } from '@/data/creations/studio-model';

/**
 * The way of a version from a computer to the gallery, as four knots on a
 * thread: sent, checked, looked at, there. Pure.
 */
export const STEPS = ['sent', 'checked', 'seen', 'there'] as const;
export type Step = (typeof STEPS)[number];
/** The way of one that is only for whoever tests it: nobody of the team has to look. */
export const TEST_STEPS = ['sent', 'checked', 'tried'] as const;

export type Way = {
  steps: readonly string[];
  /** How many of them are tied. */
  done: number;
  /** `goes`: the next one is on its way. `waits`: it is for the person to do. `broke`: it stopped at the next one. `rests`: nothing more is to come. */
  next: 'goes' | 'waits' | 'broke' | 'rests';
};

const LOOKED: readonly VersionState[] = ['approved', 'public', 'replaced', 'off'];

export function wayOf(v: Pick<MyVersion, 'state' | 'channel' | 'findings' | 'decided'>): Way {
  if (v.channel !== 'public') {
    const steps = TEST_STEPS;
    if (v.state === 'checking') return { steps, done: 1, next: 'goes' };
    if (v.state === 'refused') return { steps, done: 1, next: 'broke' };
    if (v.state === 'off') return { steps, done: 2, next: 'broke' };
    return { steps, done: 3, next: 'rests' };
  }
  const steps = STEPS;
  switch (v.state) {
    case 'checking':
      return { steps, done: 1, next: 'goes' };
    case 'review':
      return { steps, done: 2, next: 'goes' };
    case 'approved':
      return { steps, done: 3, next: 'waits' };
    case 'public':
    case 'replaced':
      return { steps, done: 4, next: 'rests' };
    // It was there, and was switched off.
    case 'off':
      return { steps, done: 3, next: 'broke' };
    case 'refused':
      // The checks refuse at once, with what they found. A person writes a reason, and comes after them.
      return { steps, done: v.findings.some((f) => f.level === 'error') && !v.decided ? 1 : 2, next: 'broke' };
    default:
      return { steps, done: 2, next: 'rests' };
  }
}

/** Whether somebody of the team has looked at it. */
export const wasSeen = (v: Pick<MyVersion, 'state'>): boolean => LOOKED.includes(v.state);
/** What the creator may do with it now. */
export const canWithdraw = (v: Pick<MyVersion, 'state' | 'channel'>): boolean => v.channel === 'public' && (v.state === 'review' || v.state === 'checking');
export const canPublish = (v: Pick<MyVersion, 'state' | 'channel'>): boolean => v.channel === 'public' && (v.state === 'approved' || v.state === 'replaced');
