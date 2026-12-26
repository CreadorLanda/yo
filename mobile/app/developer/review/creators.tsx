import { router, useFocusEffect, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, ListRow } from '@/components/gallery/list-row';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { sayWrong } from '@/components/review/say-wrong';
import { StaffGate } from '@/components/review/staff-gate';
import { WordsSheet } from '@/components/review/words-sheet';
import { Avatar } from '@/components/ui/avatar';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { closeCreator, openCreator, strikeCreator } from '@/data/api/staff';
import type { Reviewee } from '@/data/creations/review-model';
import { dayOf } from '@/data/creations/say';
import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { useMore } from '@/hooks/use-more';
import { askCreators, useCreators } from '@/hooks/use-review';
import { useSheetFor } from '@/hooks/use-sheet-for';
import { getLocale, t } from '@/i18n';

const STRIKES = 3;
/** Nobody is asked at each letter. */
const TYPES_MS = 300;

/** Everybody who makes things for Zwo, those with warnings first, and what can be done about an account. */
export default function CreatorsScreen() {
  return <StaffGate>{(decides) => <Creators decides={decides} />}</StaffGate>;
}

function Creators({ decides }: { decides: boolean }) {
  const c = useTable();
  const [words, setWords] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQ(words.trim()), TYPES_MS);
    return () => clearTimeout(timer);
  }, [words]);
  const asked = useCreators(q);
  const { again } = asked;
  useFocusEffect(useCallback(() => void again(), [again]));
  const { busy, more } = useMore(asked, (next) => askCreators(q, Number(next)));
  const sheet = useSheetFor<Reviewee>();
  const open = (by: Reviewee) =>
    appAlert(t('review.open_title', { name: by.name }), t('review.open_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('review.open_account'),
        onPress: () => void openCreator(by.id)
          .then(() => showToast(t('review.opened', { name: by.name }), 'success'), (e: unknown) => sayWrong(e, 'review.account_changed'))
          .finally(() => void again()),
      },
    ]);
  return (
    <PlainScreen title={t('review.creators')} onRefresh={() => void again()}>
      <View style={[styles.find, { backgroundColor: c.tile }]}>
        <Ionicons name="search" size={18} color={c.soft} />
        <TextInput value={words} onChangeText={setWords} placeholder={t('review.creators_find')} placeholderTextColor={c.soft} accessibilityLabel={t('review.creators_find')} autoCapitalize="none" autoCorrect={false} style={[Typography.body, styles.grow, { color: c.text }]} />
      </View>
      {!asked.value ? <AskedNote state={asked.state} again={() => void again()} /> : !asked.value.items.length ? (
        <ThreadNote how="empty" title={t(q ? 'review.creators_nobody' : 'review.creators_none')} />
      ) : (
        <>
          {asked.value.items.map((by) => <One key={by.id} by={by} onAct={decides ? () => (by.closed ? open(by) : sheet.open(by)) : undefined} />)}
          {asked.value.next ? <TableButton label={t('developer.more')} busy={busy} onPress={() => void more()} /> : null}
        </>
      )}
      {decides ? <Card><ListRow icon="mail-open-outline" title={t('review.guests')} onPress={() => router.push('/developer/review/guests' as Href)} /></Card> : null}
      {sheet.it ? <ActSheet key={sheet.key} by={sheet.it} visible={sheet.visible} onClose={sheet.close} onDone={() => void again()} /> : null}
    </PlainScreen>
  );
}

function One({ by, onAct }: { by: Reviewee; onAct?: () => void }) {
  const c = useTable();
  const made = t(by.made === 1 ? 'gallery.made_one' : 'gallery.made', { count: by.made });
  return (
    <View style={[styles.card, { backgroundColor: c.tile }]}>
      <View style={styles.head}>
        <Avatar uri={by.avatar} id={`creator:${by.handle}`} username={by.name} size={46} />
        <View style={styles.grow}>
          <Text style={[Typography.h3, { color: c.text }]} numberOfLines={1}>{by.name}</Text>
          <Text style={[Typography.caption, { color: c.soft }]} numberOfLines={1}>{[`@${by.handle}`, made, by.since ? dayOf(by.since, getLocale()) : ''].filter(Boolean).join(' · ')}</Text>
        </View>
        <Strikes n={by.strikes} />
      </View>
      {by.closed ? (
        <View style={[styles.closed, { backgroundColor: c.quiet }]}>
          <Text style={[Typography.callout, { color: c.text }]}>{[t('review.closed'), by.why].filter(Boolean).join('. ')}</Text>
        </View>
      ) : null}
      <View style={styles.ways}>
        {onAct ? <TableButton small tone={by.closed ? 'main' : 'quiet'} label={t(by.closed ? 'review.open_account' : 'review.act')} onPress={onAct} /> : null}
        {by.made && !by.closed ? <TableButton small label={t('review.see_made')} onPress={() => router.push({ pathname: '/gallery/by/[handle]', params: { handle: by.handle } } as Href)} /> : null}
      </View>
    </View>
  );
}

/** Three marks, and as many of them full as there were warnings. */
function Strikes({ n }: { n: number }) {
  const c = useTable();
  if (!n) return null;
  return (
    <View style={styles.strikes} accessible accessibilityLabel={n === 1 ? t('review.strike') : t('review.strikes', { count: n })}>
      {Array.from({ length: STRIKES }, (_, i) => <View key={i} style={[styles.strike, { backgroundColor: i < n ? c.error : c.quiet }]} />)}
    </View>
  );
}

function ActSheet({ by, visible, onClose, onDone }: { by: Reviewee; visible: boolean; onClose: () => void; onDone: () => void }) {
  const c = useTable();
  const [act, setAct] = useState<'strike' | 'close'>('strike');
  const last = by.strikes >= STRIKES - 1;
  return (
    <WordsSheet
      visible={visible}
      danger
      title={t('review.act_title', { name: by.name })}
      note={t('review.act_body')}
      hint={t('review.off_hint')}
      action={t(act === 'strike' ? 'review.give_strike' : 'review.close_account')}
      onClose={onClose}
      onDone={async (reason) => {
        try {
          await (act === 'strike' ? strikeCreator : closeCreator)(by.id, reason);
          showToast(t(act === 'close' || last ? 'review.account_closed' : 'review.struck', { name: by.name }), 'success');
          return true;
        } catch (e) {
          sayWrong(e, 'review.account_changed');
          return false;
        } finally {
          onDone();
        }
      }}
    >
      <Card>
        {(['strike', 'close'] as const).map((a) => (
          <ListRow key={a} title={t(a === 'strike' ? 'review.give_strike' : 'review.close_account')} line={t(a === 'close' ? 'review.close_hint' : last ? 'review.strike_last' : 'review.answer_strike_hint')} onPress={() => setAct(a)}>
            <Ionicons name={a === act ? 'checkmark-circle' : 'ellipse-outline'} size={23} color={a === act ? c.band : c.soft} />
          </ListRow>
        ))}
      </Card>
    </WordsSheet>
  );
}

const styles = StyleSheet.create({
  find: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderRadius: Radii.lg, paddingHorizontal: Spacing.lg, minHeight: 48 },
  grow: { flex: 1 },
  card: { borderRadius: Radii.xxl, padding: Spacing.lg, gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  closed: { borderRadius: Radii.md, padding: Spacing.md },
  ways: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  strikes: { flexDirection: 'row', gap: 4 },
  strike: { width: 8, height: 18, borderRadius: Radii.pill },
});
