import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { One } from '@/components/developer/kept-view';
import { Chip } from '@/components/gallery/chips';
import { Card, ListRow } from '@/components/gallery/list-row';
import { ThreadNote } from '@/components/gallery/thread-note';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { seatColor } from '@/components/web-games/table-pill';
import { Avatar } from '@/components/ui/avatar';
import { Code } from '@/components/ui/code';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import { weight } from '@/data/creations/say';
import { clearWords, roomSight, roughen, type RoomSight } from '@/data/web-games/at-table';
import { MESSAGE_MOST, OWN_MOST, STATE_MOST } from '@/data/web-games/room';
import { MOST } from '@/data/web-games/room-meter';
import type { Rough } from '@/data/web-games/rough-line';
import { getLocale, t } from '@/i18n';

/** As quick as an eye can read it. */
const LOOK_MS = 250;
const WORDS_SHOWN = 40;
const NETS: readonly Rough[] = ['fine', 'slow', 'none'];
/** From here on it is close to being too much, and says so. */
const MUCH = 0.8;

const sizeOf = (v: unknown) => JSON.stringify(v)?.length ?? 0;

/** The room that the game is in, as this phone has it: who is there, what everybody knows, and what is being said. */
export function RoomView({ id, asks }: { id: string; /** It has rooms in its permissions. */ asks: boolean }) {
  const c = useTable();
  const lang = getLocale();
  const [at, setAt] = useState<RoomSight | null>(() => roomSight(id));
  useEffect(() => {
    const timer = setInterval(() => setAt(roomSight(id)), LOOK_MS);
    return () => clearInterval(timer);
  }, [id]);
  if (!asks) return <ThreadNote how="empty" title={t('developer.room_never')} body={t('developer.room_never_body')} />;
  if (!at) return <ThreadNote how="waiting" title={t('developer.room_none')} body={t('developer.room_none_body')} />;

  const { me, people, host, state, mine, rate, words, how, stage } = at;
  const all = [{ ...me, who: '', here: stage === 'in', trip: null }, ...people];
  const nameOf = (who: string) => (who === me.id ? t('play.you') : (all.find((p) => p.id === who)?.name ?? '?'));
  const lineOf = (p: (typeof all)[number]) =>
    [p.id === me.id && stage === 'coming' ? t('developer.room_coming') : !p.here ? t('developer.room_fell') : p.seat === null ? t('webgames.watches') : t('developer.room_seat', { n: p.seat + 1 }), p.id === host ? t('developer.room_host') : ''].filter(Boolean).join(' · ');
  const keys = Object.keys(state).sort();
  const own = Object.entries(mine).filter(([, v]) => Object.keys(v).length);
  const used = sizeOf(state);
  return (
    <View style={styles.view}>
      <Card title={t('developer.room_people')} foot={t('developer.room_trip_what')}>
        {all.map((p) => (
          <ListRow
            key={p.id}
            lead={<View style={[styles.ring, { borderColor: p.seat === null ? 'transparent' : seatColor(p.seat) }, !p.here && styles.gone]}><Avatar uri={p.avatar} id={p.id} username={p.name} size={34} /></View>}
            title={p.id === me.id ? t('play.you') : p.name}
            line={lineOf(p)}
            strong={!p.here}
            value={p.trip === null ? undefined : t('developer.room_ms', { n: p.trip })}
          />
        ))}
      </Card>

      <View style={styles.block}>
        <Text style={[Typography.label, styles.title, { color: c.soft }]} accessibilityRole="header">{t('developer.room_net')}</Text>
        <View style={styles.nets} accessibilityRole="radiogroup" accessibilityLabel={t('developer.room_net')}>
          {NETS.map((n) => <Chip key={n} label={t(`developer.room_net_${n}`)} on={how === n} onPress={() => { roughen(n); setAt(roomSight(id)); }} />)}
        </View>
        <Text style={[Typography.caption, styles.title, { color: c.soft }]}>{t(`developer.room_net_${how}_what`)}</Text>
      </View>

      <Card title={t('developer.room_says')} foot={t('developer.room_says_what')}>
        <Share title={t('developer.room_messages')} used={rate.said} most={MOST.said} words={`${Math.round(rate.said)} / ${MOST.said}`} />
        <Share title={t('developer.room_packets')} used={rate.packets} most={MOST.packets} words={`${Math.round(rate.packets)} / ${MOST.packets}`} />
        <Share title={t('developer.room_bytes')} used={rate.letters} most={MOST.letters} words={`${weight(rate.letters, lang)} / ${weight(MOST.letters, lang)}`} />
        <ListRow title={t('developer.room_hears')} value={weight(rate.heard, lang)} />
      </Card>

      <View style={styles.block}>
        <Head title={t('developer.room_state')} used={used} most={STATE_MOST} />
        {keys.length ? keys.map((key) => <One key={key} name={key} text={JSON.stringify(state[key], null, 2) ?? ''} />) : <Text style={[Typography.caption, styles.title, { color: c.soft }]}>{t('developer.room_state_none')}</Text>}
      </View>

      {own.map(([who, values]) => (
        <View key={who} style={styles.block}>
          <Head title={who === me.id ? t('developer.room_own_mine') : t('developer.room_own', { name: nameOf(who) })} used={sizeOf(values)} most={OWN_MOST} />
          {Object.keys(values).sort().map((key) => <One key={key} name={key} text={JSON.stringify(values[key], null, 2) ?? ''} />)}
        </View>
      ))}

      <View style={styles.block}>
        <Text style={[Typography.label, styles.title, { color: c.soft }]} accessibilityRole="header">{t('developer.room_said')}</Text>
        {words.length ? (
          <>
            {words.slice(-WORDS_SHOWN).reverse().map((w) => (
              <View key={w.n} style={[styles.word, { backgroundColor: c.quiet }]} accessible accessibilityLabel={`${nameOf(w.from)}: ${w.text}`}>
                <Text style={[Typography.micro, { color: w.size > MESSAGE_MOST * MUCH ? c.error : c.soft }]} numberOfLines={1}>
                  {[nameOf(w.from), w.to === null ? '' : t('developer.room_to', { count: w.to }), w.fast ? t('developer.room_fast') : '', weight(w.size, lang)].filter(Boolean).join(' · ')}
                </Text>
                <Code style={[styles.code, { color: c.text }]} numberOfLines={2}>{w.text}</Code>
              </View>
            ))}
            <TableButton label={t('developer.console_clear')} onPress={() => { clearWords(); setAt(roomSight(id)); }} />
          </>
        ) : <Text style={[Typography.caption, styles.title, { color: c.soft }]}>{t('developer.room_said_none')}</Text>}
      </View>
    </View>
  );
}

function Head({ title, used, most }: { title: string; used: number; most: number }) {
  const c = useTable();
  const lang = getLocale();
  return (
    <View style={styles.head}>
      <Text style={[Typography.label, styles.fill, { color: c.soft }]} numberOfLines={1} accessibilityRole="header">{title}</Text>
      <Text style={[Typography.caption, { color: used > most * MUCH ? c.error : c.soft }]}>{`${weight(used, lang)} / ${weight(most, lang)}`}</Text>
    </View>
  );
}

/** How much of what is allowed is being used. */
function Share({ title, used, most, words }: { title: string; used: number; most: number; words: string }) {
  const c = useTable();
  const part = Math.min(1, used / most);
  return (
    <View>
      <ListRow title={title} value={words} />
      <View style={[styles.bar, { backgroundColor: c.quiet }]} aria-hidden>
        <View style={[styles.part, { width: `${part * 100}%`, backgroundColor: part >= 1 ? c.error : part > MUCH ? PlayColors.gold : c.band }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  view: { gap: Spacing.xl },
  block: { gap: Spacing.sm },
  title: { marginHorizontal: Spacing.lg },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: Spacing.md, marginHorizontal: Spacing.lg },
  fill: { flex: 1 },
  ring: { borderWidth: 2, borderRadius: Radii.pill, padding: 1.5 },
  gone: { opacity: 0.4, borderStyle: 'dashed' },
  nets: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  bar: { height: 3, marginHorizontal: Spacing.lg, marginTop: -4, marginBottom: Spacing.sm, borderRadius: 2, overflow: 'hidden' },
  part: { height: 3, borderRadius: 2 },
  word: { borderRadius: Radii.lg, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, gap: 1 },
  code: { fontSize: 13, lineHeight: 19 },
});
