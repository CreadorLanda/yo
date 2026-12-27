import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { PlaySheet, TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { t } from '@/i18n';

/** Something that is done with a reason, which somebody will read. */
export function WordsSheet({ visible, title, note, hint, action, danger, needed = true, onClose, onDone, children }: {
  visible: boolean;
  title: string;
  note?: string;
  hint: string;
  action: string;
  danger?: boolean;
  /** Without words it cannot be done. */
  needed?: boolean;
  onClose: () => void;
  /** True when it was done, and the sheet goes. */
  onDone: (words: string) => Promise<boolean>;
  /** What else there is to say about it, under the words. */
  children?: ReactNode;
}) {
  const c = useTable();
  const [words, setWords] = useState('');
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    const done = await onDone(words.trim());
    setBusy(false);
    if (!done) return;
    setWords('');
    onClose();
  };
  return (
    <PlaySheet
      visible={visible}
      onClose={onClose}
      title={title}
      note={note}
      foot={
        <>
          <TableButton tone={danger ? 'danger' : 'main'} label={action} busy={busy} disabled={needed && words.trim().length < 3} onPress={() => void go()} />
          <TableButton label={t('common.cancel')} disabled={busy} onPress={onClose} />
        </>
      }
    >
      <View style={styles.body}>
        <TextInput
          value={words}
          onChangeText={setWords}
          placeholder={hint}
          placeholderTextColor={c.soft}
          accessibilityLabel={hint}
          multiline
          maxLength={500}
          style={[Typography.body, styles.words, { color: c.text, backgroundColor: c.quiet }]}
        />
        {children}
      </View>
    </PlaySheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: Spacing.md },
  words: { minHeight: 104, borderRadius: Radii.lg, padding: Spacing.lg, textAlignVertical: 'top' },
});
