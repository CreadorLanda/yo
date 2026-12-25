import { useEffect } from 'react';
import { useWindowDimensions } from 'react-native';

import { ModSheets } from '@/components/mods/mod-sheet';
import { ModRecorder } from '@/components/mods/record-sheet';
import { useCurrentUser } from '@/data/auth-store';
import { setLook, startMods } from '@/data/mods/crew';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';
import { getLocale } from '@/i18n';

/** Everything of the mods that belongs to no page, for as long as somebody is signed in. */
export function ModsHost() {
  const me = useCurrentUser()?.id;
  const { colors, isDark } = useTheme();
  const calm = useReduceMotion();
  const { fontScale } = useWindowDimensions();
  const lang = getLocale() === 'pt' ? 'pt' : 'en';
  useEffect(() => (me ? startMods() : undefined), [me]);
  useEffect(() => {
    const paints = Object.entries(colors).filter((c): c is [string, string] => typeof c[1] === 'string');
    setLook({ dark: isDark, colors: Object.fromEntries(paints), lang, calm, letters: fontScale });
  }, [colors, isDark, calm, fontScale, lang]);
  if (!me) return null;
  return (
    <>
      <ModSheets />
      <ModRecorder />
    </>
  );
}
