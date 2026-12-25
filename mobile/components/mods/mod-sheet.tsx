import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ModSurface } from '@/components/mods/surface';
import { PlaySheet } from '@/components/play/bits';
import { dropSurface, useSurfaces, type Surface } from '@/data/mods/crew';
import { t } from '@/i18n';

/** The sheets that mods open, over whatever is on the screen. One at a time: the last one that was asked for. */
export function ModSheets() {
  const asked = useSurfaces().findLast((s) => s.kind === 'sheet');
  // The one that was closed stays as it was while it leaves.
  const [last, setLast] = useState<Surface | undefined>(asked);
  if (asked && asked !== last) setLast(asked);
  if (!last) return null;
  return (
    <PlaySheet key={last.key} visible={asked === last} onClose={() => dropSurface(last)} title={last.title ?? last.name} note={last.title ? t('mods.via', { name: last.name }) : undefined}>
      <ModSurface mod={last.mod} name={last.name} what={last.what} coming={<View style={styles.coming} />} />
    </PlaySheet>
  );
}

const styles = StyleSheet.create({
  coming: { height: 120 },
});
