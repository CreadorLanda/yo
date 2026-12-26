import { File, Paths } from 'expo-file-system';

import { makeLedger } from '@/data/lens/ledger';

const FILES = { now: 'lens-trying.json', known: 'lens-known.json' } as const;

export const { closedApp, isFine, tryOn } = makeLedger({
  read(what) {
    const file = new File(Paths.document, FILES[what]);
    return file.exists ? file.textSync() : null;
  },
  write(what, text) {
    const file = new File(Paths.document, FILES[what]);
    if (text !== null) file.write(text);
    else if (file.exists) file.delete();
  },
});
