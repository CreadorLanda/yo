import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { WebGameFrame } from '@/components/web-games/frame';
import { faceFailed, faceMade } from '@/data/character/faces';
import { gameBridge } from '@/data/web-games/bridge';
import type { WebGame } from '@/data/web-games/model';
import { useTheme } from '@/hooks/use-theme';
import { getLocale } from '@/i18n';

/** A phone that took longer than this will not do it now. */
const WITHIN = 25_000;

/** The mirror, where nobody sees it: it draws one face, says it, and is gone. */
export function DrawsFace({ look, page }: { look: string; page: WebGame }) {
  const { colors } = useTheme();
  const [line] = useState(() =>
    gameBridge((m) => {
      if (m.type === 'store' && m.key === 'face') faceMade(look, m.value);
      else if (m.type === 'exit') faceFailed(look);
    }),
  );
  useEffect(() => {
    line.open();
    const late = setTimeout(() => faceFailed(look), WITHIN);
    return () => clearTimeout(late);
  }, [line, look]);
  return (
    <View style={styles.unseen} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
      <WebGameFrame
        game={page}
        hello={() => ({ theme: { dark: false, main: colors.primary }, insets: [0, 0, 0, 0], name: '', lang: getLocale(), calm: true, letters: 1, caps: [], share: false, store: {}, start: { data: { look, face: true } } })}
        onSaid={line.hear}
        onGone={() => faceFailed(look)}
      />
    </View>
  );
}

const styles = StyleSheet.create({ unseen: { position: 'absolute', width: 2, height: 2, opacity: 0.01, overflow: 'hidden' } });
