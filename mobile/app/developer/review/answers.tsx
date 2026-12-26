import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/gallery/chips';
import { CreationIcon } from '@/components/gallery/creation-icon';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { sayWrong } from '@/components/review/say-wrong';
import { StaffGate } from '@/components/review/staff-gate';
import { WordsSheet } from '@/components/review/words-sheet';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { answerNote } from '@/data/api/staff';
import type { TeamNote } from '@/data/creations/review-model';
import { sinceOf } from '@/data/creations/say';
import { showToast } from '@/data/toast-store';
import { useMore } from '@/hooks/use-more';
import { askTeamNotes, useTeamNotes } from '@/hooks/use-review';
import { useSheetFor } from '@/hooks/use-sheet-for';
import { getLocale, t } from '@/i18n';

/** What creators say back: that something was switched off by mistake, or what they do not understand of a no. */
export default function AnswersScreen() {
  return <StaffGate>{(decides) => <Answers decides={decides} />}</StaffGate>;
}

function Answers({ decides }: { decides: boolean }) {
  const [state, setState] = useState<'open' | 'closed'>('open');
  const asked = useTeamNotes(state);
  const { again } = asked;
  useFocusEffect(useCallback(() => void again(), [again]));
  const { busy, more } = useMore(asked, (next) => askTeamNotes(state, next));
  const sheet = useSheetFor<TeamNote>();
  return (
    <PlainScreen title={t('review.answers')} onRefresh={() => void again()}>
      <View style={styles.parts} accessibilityRole="radiogroup">
        {(['open', 'closed'] as const).map((s) => <Chip key={s} label={t(`review.reports_${s}`)} on={s === state} onPress={() => setState(s)} />)}
      </View>
      {!asked.value ? <AskedNote state={asked.state} again={() => void again()} /> : !asked.value.items.length ? (
        <ThreadNote how="empty" title={t(state === 'open' ? 'review.reports_none' : 'review.reports_closed_none')} body={state === 'open' ? t('review.answers_none_body') : undefined} />
      ) : (
        <>
          {asked.value.items.map((it) => <One key={it.id} it={it} onAnswer={decides && it.open ? () => sheet.open(it) : undefined} />)}
          {asked.value.next ? <TableButton label={t('developer.more')} busy={busy} onPress={() => void more()} /> : null}
        </>
      )}
      {sheet.it ? (
        <WordsSheet
          key={sheet.key}
          visible={sheet.visible}
          title={t('review.answer_to', { name: sheet.it.by.name })}
          note={t('review.answers_body')}
          hint={t('review.answers_hint')}
          action={t('review.answer')}
          onClose={sheet.close}
          onDone={async (words) => {
            try {
              await answerNote(sheet.it!.id, words);
              showToast(t('review.answered'), 'success');
              return true;
            } catch (e) {
              sayWrong(e, 'review.answered_already');
              return false;
            } finally {
              void again();
            }
          }}
        />
      ) : null}
    </PlainScreen>
  );
}

function One({ it, onAnswer }: { it: TeamNote; onAnswer?: () => void }) {
  const c = useTable();
  const title = it.name ?? it.by.name;
  const what = it.creation ? [it.by.name, it.release, it.off ? t('review.outcome_off') : ''] : [t('review.about_account'), it.by.closed ? t('review.closed') : ''];
  return (
    <View style={[styles.card, { backgroundColor: c.tile }]}>
      <View style={styles.head}>
        {it.creation ? <CreationIcon uri={it.item?.icon} name={title} size={46} /> : <Avatar uri={it.by.avatar} id={`creator:${it.by.handle}`} username={it.by.name} size={46} />}
        <View style={styles.grow}>
          <Text style={[Typography.h3, { color: c.text }]} numberOfLines={1}>{title}</Text>
          <Text style={[Typography.caption, { color: c.soft }]} numberOfLines={2}>{what.filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      <Text style={[Typography.body, { color: c.text }]} selectable>{it.text}</Text>
      <Text style={[Typography.caption, { color: c.soft }]}>{`@${it.by.handle} · ${sinceOf(it.at, getLocale())}`}</Text>
      {it.answer ? <View style={[styles.back, { backgroundColor: c.quiet }]}><Text style={[Typography.callout, { color: c.text }]} selectable>{it.answer}</Text></View> : null}
      <View style={styles.ways}>
        {onAnswer ? <TableButton small tone="main" label={t('review.answer')} onPress={onAnswer} /> : null}
        {it.build ? <TableButton small label={t('review.see')} onPress={() => router.push({ pathname: '/developer/review/[build]', params: { build: it.build } } as Href)} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  card: { borderRadius: Radii.xxl, padding: Spacing.lg, gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  grow: { flex: 1 },
  back: { borderRadius: Radii.md, padding: Spacing.md },
  ways: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
