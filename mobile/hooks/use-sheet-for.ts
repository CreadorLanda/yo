import { useState } from 'react';

/**
 * A sheet about one thing of many. It goes on knowing what it was about while it
 * leaves, and each time it opens it is a new one (`key`): what was chosen or
 * written for one of them is never there for the next.
 */
export function useSheetFor<T>() {
  const [now, setNow] = useState<{ it: T | null; visible: boolean; key: number }>({ it: null, visible: false, key: 0 });
  return {
    ...now,
    open: (it: T) => setNow((was) => ({ it, visible: true, key: was.key + 1 })),
    close: () => setNow((was) => ({ ...was, visible: false })),
  };
}
