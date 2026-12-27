import { useSyncExternalStore } from 'react';

import { getActivityRules, putActivityRules, type ActivityLevel, type ActivityRulesDTO, type ServerActivityKind } from '@/data/api/activity';
import type { NotifTopic } from '@/data/notif-topics';

/**
 * How much of each thing in the activity tab this person gets. The server
 * keeps it, and stops what was turned off before it is written or sent.
 */
type Rules = ActivityRulesDTO['rules'];
type State = { rules: Rules | null; failed: boolean };

let state: State = { rules: null, failed: false };
/** Raised by every change, so an answer asked for before one does not undo it. */
let turn = 0;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

export function useActivityRules(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

export async function refreshActivityRules(): Promise<void> {
  const mine = ++turn;
  try {
    const { rules } = await getActivityRules();
    if (mine === turn) set({ rules, failed: false });
  } catch {
    if (mine === turn) set({ ...state, failed: state.rules === null });
  }
}

const RANK: ActivityLevel[] = ['off', 'quiet', 'all'];

/** How much of it is let through: of several kinds, what the most open one says. */
export function levelOf(topic: NotifTopic, rules: Rules | null): ActivityLevel {
  const levels = topic.kinds.map((k) => rules?.[k as ServerActivityKind] ?? 'all');
  return RANK[Math.max(...levels.map((l) => RANK.indexOf(l)))];
}

/** It changes at once, and goes back if the server says no. */
export async function setTopicLevel(topics: readonly NotifTopic[], level: ActivityLevel): Promise<void> {
  const kinds = topics.filter((x) => !x.fixed).flatMap((x) => x.kinds as ServerActivityKind[]);
  if (kinds.length === 0) return;
  const mine = ++turn;
  const before = state.rules;
  const rules: Rules = { ...before };
  for (const k of kinds) {
    if (level === 'all') delete rules[k];
    else rules[k] = level;
  }
  set({ rules, failed: false });
  try {
    const now = await putActivityRules(kinds, level);
    if (mine === turn) set({ rules: now.rules, failed: false });
  } catch (e) {
    // What was chosen since, about other things, stays.
    const back: Rules = { ...state.rules };
    for (const k of kinds) {
      if (before?.[k]) back[k] = before[k];
      else delete back[k];
    }
    set({ rules: before === null && mine === turn ? null : back, failed: false });
    throw e;
  }
}

export function resetActivityRules(): void {
  turn += 1;
  set({ rules: null, failed: false });
}
