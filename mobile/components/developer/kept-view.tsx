import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Code } from '@/components/ui/code';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { emptyKept, keptIn } from '@/data/creations/kept';
import type { Kind } from '@/data/creations/model';
import { showToast } from '@/data/toast-store';
import { t } from '@/i18n';

/** What there is of it on this phone changes as it runs. */
const LOOK_MS = 1500;
const SHOWN_MOST = 60;

/** What it keeps, name by name, as it wrote it. Emptied, it opens as if for the first time. */
export function KeptView({ kind, id, onEmptied }: { kind: Kind; id: string; onEmptied: () => void }) {
  const c = useTable();
  const [kept, setKept] = useState<[string, string][] | null>(null);
  useEffect(() => {
    let here = true;
    const look = () =>
      void keptIn(kind, id).then((all) => {
        if (!here) return;
        const next = Object.entries(all).map(([key, value]): [string, string] => [key, JSON.stringify(value, null, 2) ?? '']);
        setKept((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
      });
    look();
    const timer = setInterval(look, LOOK_MS);
    return () => {
      here = false;
      clearInterval(timer);
    };
  }, [kind, id]);
  if (!kept) return null;
  const empty = async () => {
    try {
      await emptyKept(kind, id);
      setKept([]);
      onEmptied();
      showToast(t('developer.kept_emptied'), 'success');
    } catch {
      showToast(t('gallery.failed'), 'error');
    }
  };
  if (!kept.length) {
    return (
      <ThreadNote how="empty" title={t('developer.kept_none')} body={t('developer.kept_none_body')}>
        <TableButton label={t('developer.open_again')} onPress={onEmptied} />
      </ThreadNote>
    );
  }
  const weighs = kept.reduce((n, [key, text]) => n + key.length + text.length, 0);
  return (
    <View style={styles.view}>
      <Text style={[Typography.caption, { color: c.soft }]}>{t(kept.length === 1 ? 'developer.kept_size_one' : 'developer.kept_size', { size: weighs < 1000 ? `${weighs} B` : `${Math.round(weighs / 100) / 10} KB`, count: kept.length })}</Text>
      {kept.slice(0, SHOWN_MOST).map(([key, text]) => <One key={key} name={key} text={text} />)}
      <TableButton label={t('developer.kept_empty')} onPress={() => void empty()} />
    </View>
  );
}

/** A name and what is under it, which a touch opens. */
export function One({ name, text }: { name: string; text: string }) {
  const c = useTable();
  const [open, setOpen] = useState(false);
  return (
    <Pressable onPress={() => setOpen(!open)} style={({ pressed }) => [styles.one, { backgroundColor: c.quiet }, pressed && styles.pressed]} accessibilityRole="button" aria-expanded={open} accessibilityLabel={`${name}: ${text}`}>
      <Code style={[Typography.caption, { color: c.soft }]} numberOfLines={1}>{name}</Code>
      <Code style={[styles.code, { color: c.text }]} numberOfLines={open ? undefined : 2} selectable={open}>{text}</Code>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  view: { gap: Spacing.sm },
  one: { borderRadius: Radii.lg, padding: Spacing.md, gap: 2 },
  code: { fontSize: 13, lineHeight: 19 },
  pressed: { opacity: 0.7 },
});
