import { useEffect, useState, type ReactNode } from 'react';

import { loadFontFamily, needsFontLoad } from '@/data/theme-font-assets';
import type { ThemePack } from '@/data/theme-model';
import { getResolvedLayout } from '@/data/theme-store';
import { WornTheme } from '@/data/worn-theme';

/** Dresses what is inside in a theme that is not the one in force. */
export function Wear({ pack, children }: { pack: ThemePack; children: ReactNode }) {
  const { fontFamily } = getResolvedLayout(pack);
  // Its letters may not be here yet. Until they are the text is drawn in the phone's own.
  const [, setLoaded] = useState(0);
  useEffect(() => {
    if (!needsFontLoad(fontFamily)) return;
    let here = true;
    void loadFontFamily(fontFamily).then((ok) => {
      if (ok && here) setLoaded((n) => n + 1);
    });
    return () => {
      here = false;
    };
  }, [fontFamily]);
  return <WornTheme.Provider value={pack}>{children}</WornTheme.Provider>;
}
