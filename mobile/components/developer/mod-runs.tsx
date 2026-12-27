import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ListRow, Card } from '@/components/gallery/list-row';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import type { Health } from '@/data/creations/frames';
import { weight } from '@/data/creations/say';
import { modHealth } from '@/data/mods/crew';
import { modFrames } from '@/data/mods/watch';
import { getLocale, t } from '@/i18n';

/** A mod lives in 32 MB, and is stopped when it works too long at a time (docs/tech/creators.md, section 7.1). */
const MEMORY = { all: 32 * 2 ** 20, low: 22 * 2 ** 20, bad: 28 * 2 ** 20 };
const BUSY = { low: 0.35, bad: 0.7 };
/** One picture in sixteen milliseconds is sixty a second. */
const PICTURE_MS = 16;

export type ModRuns = { memory: number; busy: number; picture: number | null } | null;

/** How a mod is doing, looked at each second. Null while it rests: it is only awake when there is something for it to do. */
export function useModRuns(id: string | null): ModRuns {
  const [runs, setRuns] = useState<ModRuns>(null);
  useEffect(() => {
    if (!id) return;
    const look = () => {
      const health = modHealth(id);
      const last = modFrames(id).slice(-30);
      setRuns(health && { ...health, picture: last.length ? last.reduce((n, ms) => n + ms, 0) / last.length : null });
    };
    look();
    const timer = setInterval(look, 1000);
    return () => clearInterval(timer);
  }, [id]);
  return id ? runs : null;
}

const over = (v: number, { low, bad }: { low: number; bad: number }): Health => (v > bad ? 'bad' : v > low ? 'low' : 'fine');
export function modRunsHow(runs: ModRuns): Health {
  if (!runs) return 'fine';
  const all = [over(runs.memory, MEMORY), over(runs.busy, BUSY)];
  return all.includes('bad') ? 'bad' : all.includes('low') ? 'low' : 'fine';
}

export function ModRunsView({ id, size }: { id: string; size: number }) {
  const c = useTable();
  const lang = getLocale();
  const runs = useModRuns(id);
  return (
    <View style={styles.view}>
      <Text style={[Typography.body, { color: c.text }]}>{t(runs ? 'developer.mod_awake' : 'developer.mod_rests')}</Text>
      <Card>
        {runs ? <ListRow title={t('developer.mod_memory')} value={t('developer.mod_of', { some: weight(runs.memory, lang), all: '32 MB' })} line={over(runs.memory, MEMORY) === 'fine' ? undefined : t('developer.mod_memory_much')} strong /> : null}
        {runs ? <ListRow title={t('developer.mod_busy')} value={`${Math.round(runs.busy * 100)}%`} line={over(runs.busy, BUSY) === 'fine' ? undefined : t('developer.mod_busy_much')} strong /> : null}
        {runs?.picture ? <ListRow title={t('developer.mod_picture')} value={`${Math.round(runs.picture)} ms`} line={runs.picture > PICTURE_MS ? t('developer.mod_picture_slow') : undefined} strong /> : null}
        <ListRow title={t('developer.size')} value={weight(size, lang)} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({ view: { gap: Spacing.lg } });
