import { useSyncExternalStore } from 'react';

import type { Creation } from '@/data/creations/model';
import type { Permission } from '@/data/creations/permissions';
import type { Shown } from '@/data/creations/installed';

/**
 * Questions about creations, wherever in the app they come from. One is on the
 * screen at a time, in the sheet at the root of the app
 * (components/creations/asking-host.tsx), and the others wait.
 */
export type Consent = { allowed: Permission[]; shown: Shown };

export type Question =
  /** The first time: what it will know and do. Answers with what was allowed. */
  | { what: 'first'; creation: Creation; test: boolean }
  /** Something it asks for as it runs. */
  | { what: 'permission'; id: string; permission: Permission; chatId?: string; chatName?: string }
  /** A version that wants more than the one that is installed. */
  | { what: 'more'; id: string }
  /** The year they were born in: the first time in the gallery, or before something that is not for everybody. */
  | { what: 'age' };

type Waiting = { key: number; question: Question; answer: (said: unknown) => void };

let line: readonly Waiting[] = [];
let made = 0;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

function put(question: Question): Promise<unknown> {
  return new Promise((answer) => {
    line = [...line, { key: ++made, question, answer }];
    tell();
  });
}

const same = (a: Question, b: Question) => {
  const id = (q: Question) => (q.what === 'first' ? q.creation.id : q.what === 'age' ? '' : q.id);
  const where = (q: Question) => (q.what === 'permission' ? `${q.permission} ${q.chatId}` : '');
  return a.what === b.what && id(a) === id(b) && where(a) === where(b);
};

/** The same question twice is asked once, and both hear the answer: null when it was closed without one. */
function once(question: Question): Promise<unknown> {
  const known = line.find((w) => same(w.question, question));
  if (!known) return put(question);
  return new Promise((also) => {
    const first = known.answer;
    known.answer = (said) => {
      first(said);
      also(said);
    };
  });
}

export const asked = (question: Extract<Question, { what: 'permission' }>) => once(question) as Promise<boolean | null>;
export const askedFirst = (creation: Creation, test = false) => once({ what: 'first', creation, test }) as Promise<Consent | null>;
/** Whether they said it. The year itself goes to its store. */
export const askedAge = () => once({ what: 'age' }) as Promise<boolean | null>;
/** Which of the new things were allowed. */
export const askedMore = (id: string) => once({ what: 'more', id }) as Promise<Permission[] | null>;

/** The sheet has the answer. It stays until it has left the screen, so that the next one does not open over it. */
export function answered(key: number, said: unknown): void {
  line.find((w) => w.key === key)?.answer(said);
}

export function nextQuestion(key: number): void {
  line = line.filter((w) => w.key !== key);
  tell();
}

const first = () => line[0] ?? null;
export const useQuestion = (): Waiting | null =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  }, first, first);

/** Sign-out: whoever waits for an answer hears none. */
export function resetQuestions(): void {
  const waiting = line;
  line = [];
  tell();
  waiting.forEach((w) => w.answer(null));
}
