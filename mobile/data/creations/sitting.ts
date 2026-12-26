import { getCurrentUser } from '@/data/auth-store';

/**
 * Whose phone it is while something waits. A file, an answer or a question can
 * take minutes, and one person can sign out and another one in meanwhile: what
 * one of them said yes to is never done for the other. Whatever waits takes a
 * hold before, and asks it after each wait, before it writes anything down.
 */
let sittings = 0;

/** Says yes from the moment they are gone. It can stop a download, which asks the same (data/creations/files.ts). */
export type Hold = { readonly aborted: boolean };

export function holdAccount(): Hold {
  const [who, sitting] = [getCurrentUser()?.id, sittings];
  return {
    get aborted() {
      return sitting !== sittings || getCurrentUser()?.id !== who;
    },
  };
}

/** Stops when any of them does. */
export const either = (...all: (Hold | undefined)[]): Hold => ({
  get aborted() {
    return all.some((it) => it?.aborted);
  },
});

/** Sign-out. */
export function endSitting(): void {
  sittings++;
}
