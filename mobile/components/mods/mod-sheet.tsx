import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ModSurface } from '@/components/mods/surface';
import { PlaySheet } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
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
    <PlaySheet key={last.key} visible={asked === last} onClose={() => dropSurface(last)} title={last.title ?? last.name}>
      <Inside it={last} />
    </PlaySheet>
  );
}

function Inside({ it }: { it: Surface }) {
  const c = useTable();
  return (
    <View style={styles.inside}>
      {it.title ? <Text style={[Typography.caption, { color: c.soft }]}>{t('mods.via', { name: it.name })}</Text> : null}
      <ModSurface mod={it.mod} name={it.name} what={it.what} coming={<View style={styles.coming} />} />
    </View>
  );
}

const styles = StyleSheet.create({
  inside: { gap: Spacing.md },
  coming: { height: 120 },
});
