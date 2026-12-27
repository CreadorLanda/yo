import { useSyncExternalStore } from 'react';

import { getCurrentUser } from '@/data/auth-store';
import { declare, readDeclared, type Declared } from '@/data/creations/age';
import { readNote, writeNote } from '@/data/creations/notes';

/** The year somebody said they were born in. On this phone and nowhere else: no request carries it. */
const listeners = new Set<() => void>();
let held: { of: string; declared: Declared | null } | null = null;

const place = () => `age:${getCurrentUser()?.id ?? ''}`;

export function declaredAge(): Declared | null {
  const of = place();
  if (held?.of !== of) held = { of, declared: readDeclared(readNote(of)) };
  return held.declared;
}

export function sayYear(year: number): Declared {
  const of = place();
  const declared = declare(declaredAge(), year, Date.now());
  held = { of, declared };
  writeNote(of, declared);
  listeners.forEach((l) => l());
  return declared;
}

/** After the notes were read, or when somebody else signed in. */
export function forgetAge(): void {
  held = null;
  listeners.forEach((l) => l());
}

export const onAge = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useDeclaredAge = (): Declared | null => useSyncExternalStore(onAge, declaredAge, declaredAge);
