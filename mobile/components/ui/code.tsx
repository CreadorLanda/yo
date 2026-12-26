import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { Text, type ThemedTextProps } from '@/components/ui/text';
import { loadFontFamily, needsFontLoad } from '@/data/theme-font-assets';

/** The phone's own, until ours is there. */
const OWN = { fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) };

/** What a machine writes or reads: a command, a path, a line of a console. Every letter is as wide as the others. */
export function Code({ style, ...rest }: Omit<ThemedTextProps, 'font'>) {
  const [ready, setReady] = useState(() => !needsFontLoad('jetbrains'));
  useEffect(() => {
    if (ready) return;
    let here = true;
    void loadFontFamily('jetbrains').then((ok) => here && ok && setReady(true));
    return () => {
      here = false;
    };
  }, [ready]);
  return ready ? <Text {...rest} font="jetbrains" style={style} /> : <Text {...rest} style={[style, OWN]} />;
}
