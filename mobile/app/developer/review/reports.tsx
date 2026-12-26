import { router, useFocusEffect, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Chip } from '@/components/gallery/chips';
import { CreationIcon } from '@/components/gallery/creation-icon';
import { Card, ListRow } from '@/components/gallery/list-row';
import { AskedNote, PlainScreen } from '@/components/gallery/plain-screen';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { StaffGate } from '@/components/review/staff-gate';
import { WordsSheet } from '@/components/review/words-sheet';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { ApiError } from '@/data/api/client';
import { REPORT_REASONS } from '@/data/api/creations';
import { closeReport } from '@/data/api/staff';
import type { Told } from '@/data/creations/review-model';
import { sinceOf } from '@/data/creations/say';
import { showToast } from '@/data/toast-store';
import { useMore } from '@/hooks/use-more';
import { useSheetFor } from '@/hooks/use-sheet-for';
import { askReports, useReports } from '@/hooks/use-review';
import { getLocale, t } from '@/i18n';

type State = 'open' | 'closed';

/** What people told the team of. Whoever made it never hears who said so. */
export default function ReportsScreen() {
  return <StaffGate>{(decides) => <Reports decides={decides} />}</StaffGate>;
}

function Reports({ decides }: { decides: boolean }) {
  const [state, setState] = useState<State>('open');
  const asked = useReports(state);
  const { again } = asked;
  useFocusEffect(useCallback(() => void again(), [again]));
  const { busy, more } = useMore(asked, (next) => askReports(state, next));
  const sheet = useSheetFor<Told>();
  return (
    <PlainScreen title={t('review.reports')} onRefresh={() => void again()}>
      <View style={styles.parts} accessibilityRole="radiogroup">
        {(['open', 'closed'] as const).map((s) => <Chip key={s} label={t(`review.reports_${s}`)} on={s === state} onPress={() => setState(s)} />)}
      </View>
      {!asked.value ? <AskedNote state={asked.state} again={() => void again()} /> : !asked.value.items.length ? (
        <ThreadNote how="empty" title={t(state === 'open' ? 'review.reports_none' : 'review.reports_closed_none')} body={state === 'open' ? t('review.reports_none_body') : undefined} />
      ) : (
        <>
          {asked.value.items.map((it) => <One key={it.id} it={it} onAnswer={decides && !it.outcome ? () => sheet.open(it) : undefined} />)}
          {asked.value.next ? <TableButton label={t('developer.more')} busy={busy} onPress={() => void more()} /> : null}
        </>
      )}
      {sheet.it ? <AnswerSheet key={sheet.key} it={sheet.it} visible={sheet.visible} onClose={sheet.close} onDone={() => void again()} /> : null}
    </PlainScreen>
  );
}

/** A reason that this app has no words for is shown as another one. */
const reasonOf = (reason: string) => t(`gallery.reason_${REPORT_REASONS.find((r) => r === reason) ?? 'other'}`);

function One({ it, onAnswer }: { it: Told; onAnswer?: () => void }) {
  const c = useTable();
  return (
    <View style={[styles.card, { backgroundColor: c.tile }]}>
      <View style={styles.head}>
        <CreationIcon uri={it.item?.icon} name={it.name} size={46} />
        <View style={styles.grow}>
          <Text style={[Typography.h3, { color: c.text }]} numberOfLines={1}>{it.name}</Text>
          <Text style={[Typography.caption, { color: c.soft }]} numberOfLines={1}>{[it.gone ? t('review.maker_gone') : it.by?.name, it.release].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      <View style={styles.said}>
        <Text style={[Typography.bodyStrong, { color: c.text }]}>{reasonOf(it.reason)}</Text>
        {it.note ? <Text style={[Typography.body, { color: c.text }]}>{it.note}</Text> : null}
        <Text style={[Typography.caption, { color: c.soft }]}>
          {[t('review.from', { name: it.from, when: sinceOf(it.at, getLocale()) }), it.others === 1 ? t('review.others_one') : it.others ? t('review.others', { count: it.others }) : ''].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {it.outcome ? (
        <View style={[styles.outcome, { backgroundColor: c.quiet }]}>
          <Text style={[Typography.callout, { color: c.text }]}>{[t(`review.outcome_${it.outcome}`), it.answer].filter(Boolean).join('. ')}</Text>
        </View>
      ) : null}
      <View style={styles.ways}>
        {onAnswer ? <TableButton small tone="main" label={t('review.answer')} onPress={onAnswer} /> : null}
        {it.build && !it.gone ? <TableButton small label={t('review.see')} onPress={() => router.push({ pathname: '/developer/review/[build]', params: { build: it.build } } as Href)} /> : null}
      </View>
    </View>
  );
}

const OUTCOMES = ['nothing', 'off', 'strike'] as const;

function AnswerSheet({ it, visible, onClose, onDone }: { it: Told; visible: boolean; onClose: () => void; onDone: () => void }) {
  const c = useTable();
  const [outcome, setOutcome] = useState<(typeof OUTCOMES)[number]>('nothing');
  return (
    <WordsSheet
      visible={visible}
      danger={outcome !== 'nothing'}
      needed={outcome !== 'nothing'}
      title={t('review.answer_title')}
      note={t('review.answer_about', { name: it.name, by: it.by?.name ?? t('review.nobody') })}
      hint={t('review.answer_note')}
      action={t('review.answer')}
      onClose={onClose}
      onDone={async (note) => {
        try {
          await closeReport(it.id, { outcome, note });
          showToast(t('review.answered'), 'success');
          onDone();
          return true;
        } catch (e) {
          showToast(t(e instanceof ApiError && e.code === 'forbidden' ? 'review.not_yours' : 'gallery.failed'), 'error', 4200);
          onDone();
          return false;
        }
      }}
    >
      <Card>
        {/* There is nobody left to warn once its creator is gone. */}
        {OUTCOMES.filter((o) => o !== 'strike' || !it.gone).map((o) => (
          <ListRow key={o} title={t(`review.answer_${o}`)} line={o === 'strike' ? t('review.answer_strike_hint') : undefined} onPress={() => setOutcome(o)}>
            <Ionicons name={o === outcome ? 'checkmark-circle' : 'ellipse-outline'} size={23} color={o === outcome ? c.band : c.soft} />
          </ListRow>
        ))}
      </Card>
    </WordsSheet>
  );
}

const styles = StyleSheet.create({
  parts: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  card: { borderRadius: Radii.xxl, padding: Spacing.lg, gap: Spacing.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  grow: { flex: 1 },
  said: { gap: Spacing.xs },
  outcome: { borderRadius: Radii.md, padding: Spacing.md },
  ways: { flexDirection: 'row', gap: Spacing.sm },
});
