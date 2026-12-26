import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { Card, ListRow } from '@/components/gallery/list-row';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { sayWrong } from '@/components/review/say-wrong';
import { StaffGate } from '@/components/review/staff-gate';
import { Avatar } from '@/components/ui/avatar';
import { PeoplePicker } from '@/components/ui/people-picker';
import { Text } from '@/components/ui/text';
import { Typography } from '@/constants/theme';
import { addGuest, dropGuest } from '@/data/api/staff';
import type { Guest } from '@/data/creations/review-model';
import { sinceOf } from '@/data/creations/say';
import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { useMore } from '@/hooks/use-more';
import { askGuests, useGuests } from '@/hooks/use-review';
import { useStanding } from '@/hooks/use-studio';
import { getLocale, t } from '@/i18n';

/** Who may become a creator while it is by invitation. */
export default function GuestsScreen() {
  return <StaffGate>{(decides) => <Guests decides={decides} />}</StaffGate>;
}

function Guests({ decides }: { decides: boolean }) {
  const c = useTable();
  const asked = useGuests();
  const standing = useStanding();
  const { again } = asked;
  useFocusEffect(useCallback(() => void again(), [again]));
  const { busy, more } = useMore(asked, (next) => askGuests(Number(next)));
  const [picking, setPicking] = useState(false);
  const [adding, setAdding] = useState(false);
  const add = async (names: string[]) => {
    setAdding(true);
    const done = await Promise.allSettled(names.map(addGuest));
    const no = done.find((d) => d.status === 'rejected');
    if (no) sayWrong(no.reason);
    else showToast(t('review.guest_added'), 'success');
    await again();
    setAdding(false);
  };
  const drop = (it: Guest) =>
    appAlert(t('review.guest_out_title', { name: it.name }), t(it.handle ? 'review.guest_out_creator' : 'review.guest_out_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('review.guest_out'), style: 'destructive', onPress: () => void dropGuest(it.id).catch(sayWrong).finally(() => void again()) },
    ]);
  const all = asked.value?.items ?? [];
  return (
    <PlainScreen title={t('review.guests')} onRefresh={() => void again()} foot={decides ? <TableButton tone="main" label={t('review.guest_add')} busy={adding} onPress={() => setPicking(true)} /> : undefined}>
      <Text style={[Typography.callout, { color: c.soft }]}>{t(standing.value?.open === true ? 'review.guests_open' : 'review.guests_body')}</Text>
      {!asked.value ? <AskedNote state={asked.state} again={() => void again()} /> : !all.length ? (
        <ThreadNote how="empty" title={t('review.guests_none')} />
      ) : (
        <>
          <Card>
            {all.map((it) => (
              <ListRow key={it.id} lead={<Avatar uri={undefined} id={it.id} username={it.username || it.name} size={42} />} title={it.name} line={it.handle ? t('review.guest_in', { handle: it.handle }) : sinceOf(it.at, getLocale())}>
                {decides ? <TableButton small label={t('review.guest_out')} onPress={() => drop(it)} /> : null}
              </ListRow>
            ))}
          </Card>
          {asked.value.next ? <TableButton label={t('developer.more')} busy={busy} onPress={() => void more()} /> : null}
        </>
      )}
      <PeoplePicker
        visible={picking}
        title={t('review.guest_add')}
        confirmLabel={t('review.guest_add')}
        excludeIds={all.map((it) => it.id)}
        onClose={() => setPicking(false)}
        onConfirm={(people) => {
          setPicking(false);
          void add(people.map((p) => p.username));
        }}
      />
    </PlainScreen>
  );
}
