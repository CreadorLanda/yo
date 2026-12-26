import { makeLedger } from '@/data/lens/ledger';

/** The same as `trying.ts`: a page that a filter hangs is closed by the person, and says nothing. */
const NAMES = { now: 'zwo.lens.trying', known: 'zwo.lens.known' } as const;

export const { closedApp, isFine, tryOn } = makeLedger({
  read: (what) => localStorage.getItem(NAMES[what]),
  write(what, text) {
    if (text === null) localStorage.removeItem(NAMES[what]);
    else localStorage.setItem(NAMES[what], text);
  },
});
