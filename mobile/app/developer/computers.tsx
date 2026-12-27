import { StyleSheet } from 'react-native';

import { DevGate } from '@/components/developer/dev-gate';
import { Card, ListRow } from '@/components/gallery/list-row';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { Text } from '@/components/ui/text';
import { useTable } from '@/components/play/table-theme';
import { Typography } from '@/constants/theme';
import { signOutComputer } from '@/data/api/creators';
import { dayOf, sinceOf } from '@/data/creations/say';
import type { Computer } from '@/data/creations/studio-model';
import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { useComputers } from '@/hooks/use-studio';
import { getLocale, t } from '@/i18n';

/** The computers that may send in this person's name. */
export default function ComputersScreen() {
  return <DevGate><Computers /></DevGate>;
}

function Computers() {
  const c = useTable();
  const asked = useComputers(true);
  const out = (it: Computer) =>
    appAlert(t('developer.out_title', { name: it.name }), t('developer.out_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('developer.out'),
        style: 'destructive',
        onPress: () => {
          asked.set((all) => all.filter((x) => x.id !== it.id));
          signOutComputer(it.id).catch(() => {
            showToast(t('gallery.failed'), 'error');
            void asked.again();
          });
        },
      },
    ]);
  return (
    <PlainScreen title={t('developer.computers')} onRefresh={() => void asked.again()}>
      {!asked.value ? <AskedNote state={asked.state} again={() => void asked.again()} /> : !asked.value.length ? (
        <ThreadNote how="empty" title={t('developer.computers_none')} body={t('developer.computers_none_body')} />
      ) : (
        <>
          <Card>
            {asked.value.map((it) => (
              <ListRow key={it.id} icon="laptop-outline" title={it.name} line={t('developer.computer_since', { day: dayOf(it.since, getLocale()), used: it.used ? sinceOf(it.used, getLocale()) : t('developer.computer_unused') })}>
                <TableButton small label={t('developer.out')} onPress={() => out(it)} />
              </ListRow>
            ))}
          </Card>
          <Text style={[Typography.caption, styles.note, { color: c.soft }]}>{t('developer.computers_note')}</Text>
        </>
      )}
    </PlainScreen>
  );
}

const styles = StyleSheet.create({ note: { textAlign: 'center' } });
