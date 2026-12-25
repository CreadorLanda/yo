import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { plural, TableButton } from '@/components/play/bits';
import { useTable, useTableStyles } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { patchTable, playMove, type GameId, type PlayTable, type SuecaView, type TableOptions } from '@/data/api/play';
import { appAlert } from '@/data/dialog-store';
import { firstName, HAND_SIZE, waitingMatch } from '@/data/play-model';
import { suecaSides, turnPairs } from '@/data/play-sueca';
import type { TableColors } from '@/data/play-theme';
import { t } from '@/i18n';

type Props = { table: PlayTable; me: string; host: boolean; onFail: (e: unknown) => void };

/** What there is to choose about a game before it starts: the host chooses, the others read it. */
export function GameOptions(props: Props) {
  const { table } = props;
  if (table.game === 'burro' && table.options?.hand) return <HandSize {...props} hand={table.options.hand} />;
  const waits = waitingMatch(table);
  if (waits) return <Waiting table={table} view={waits} me={props.me} onBack={() => void playMove(table.id, { type: 'back' }).catch(props.onFail)} />;
  if (table.game === 'sueca' && table.options) return <SuecaOptions {...props} options={table.options} />;
  if (table.game === 'ludo' && table.options) return <LudoOptions {...props} options={table.options} />;
  return null;
}

function HandSize({ table, host, onFail, hand }: Props & { hand: number }) {
  const styles = useTableStyles(make);
  const c = useTable();
  if (!host) return <Text style={styles.note}>{t('play.hand_size_note', { count: hand })}</Text>;
  const set = (n: number) => void patchTable(table.id, { options: { hand: n } }).catch(onFail);
  const step = (by: 1 | -1) => {
    const n = hand + by;
    const off = n < HAND_SIZE.min || n > HAND_SIZE.max;
    return (
      <Pressable
        onPress={() => set(n)}
        disabled={off}
        accessibilityRole="button"
        aria-disabled={off}
        accessibilityLabel={`${t('play.hand_size')}: ${t(by > 0 ? 'play.more' : 'play.less')}`}
        style={({ pressed }) => [styles.step, off && styles.off, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name={by > 0 ? 'add' : 'remove'} size={20} color={c.text} />
      </Pressable>
    );
  };
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{t('play.hand_size')}</Text>
      {step(-1)}
      <Text style={styles.value} accessibilityLiveRegion="polite">{hand}</Text>
      {step(1)}
    </View>
  );
}

function SuecaOptions({ table, host, onFail, options }: Props & { options: TableOptions }) {
  const styles = useTableStyles(make);
  const four = table.people.slice(0, 4);
  const set = (over: TableOptions) => void patchTable(table.id, { options: { short: !!options.short, points: !!options.points, ...over } }).catch(onFail);
  const length = t(options.short ? 'play.short_match_hint' : 'play.long_match_hint');
  const count = t(options.points ? 'play.points_seen_hint' : 'play.points_hidden_hint');
  return (
    <View style={styles.options}>
      {four.length === 4 ? (
        <View style={styles.pairs}>
          <Pair table={table} at={[0, 2]} />
          {host ? (
            <Pressable
              onPress={() => void patchTable(table.id, { seats: turnPairs(table.people).map((p) => p.user_id) }).catch(onFail)}
              accessibilityRole="button"
              accessibilityLabel={t('play.pairs_change')}
              style={({ pressed }) => [styles.step, pressed && { opacity: 0.7 }]}
            >
              <Change />
            </Pressable>
          ) : (
            <Text style={styles.note}>vs</Text>
          )}
          <Pair table={table} at={[1, 3]} />
        </View>
      ) : null}
      {host ? (
        <View style={styles.choices}>
          <Choice label={t('play.short_match')} value={!!options.short} onChange={(short) => set({ short })} />
          <Choice label={t('play.points_seen')} value={!!options.points} onChange={(points) => set({ points })} />
        </View>
      ) : null}
      <Text style={styles.hint}>{length}. {count}.</Text>
    </View>
  );
}

function LudoOptions({ table, host, onFail, options }: Props & { options: TableOptions }) {
  const styles = useTableStyles(make);
  const set = (over: TableOptions) => void patchTable(table.id, { options: { short: !!options.short, blocks: !!options.blocks, ...over } }).catch(onFail);
  return (
    <View style={styles.options}>
      {host ? (
        <View style={styles.choices}>
          <Choice label={t('play.short_match')} value={!!options.short} onChange={(short) => set({ short })} />
          <Choice label={t('play.ludo_blocks')} value={!!options.blocks} onChange={(blocks) => set({ blocks })} />
        </View>
      ) : null}
      <Text style={styles.hint}>{t(options.short ? 'play.ludo_short_hint' : 'play.ludo_long_hint')}. {t(options.blocks ? 'play.ludo_blocks_hint' : 'play.ludo_open_hint')}.</Text>
    </View>
  );
}

function Change() {
  const c = useTable();
  return <Ionicons name="swap-horizontal" size={20} color={c.text} />;
}

/** Two who play together. */
function Pair({ table, at }: { table: PlayTable; at: [number, number] }) {
  const styles = useTableStyles(make);
  const [a, b] = at.map((i) => table.people[i]);
  return (
    <View style={styles.pair} accessible accessibilityLabel={t('play.pair_a11y', { a: firstName(a), b: firstName(b) })}>
      <View style={styles.two}>
        {[a, b].map((p, i) => (
          <View key={p.user_id} style={i ? styles.second : null}>
            <Avatar uri={p.avatar} id={p.user_id} username={p.username} size={32} />
          </View>
        ))}
      </View>
      <Text style={styles.names} numberOfLines={1}>{firstName(a)} + {firstName(b)}</Text>
    </View>
  );
}

/** Something that is on or off. */
function Choice({ label, value, onChange }: { label: string; value: boolean; onChange: (on: boolean) => void }) {
  const styles = useTableStyles(make);
  const c = useTable();
  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="checkbox"
      aria-checked={value}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.choice, value && styles.chosen, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={value ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={value ? c.onInk : c.soft} />
      <Text style={[styles.choiceText, value && { color: c.onInk }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

/** The match stands until there are four people again, and then goes on by itself. */
function Waiting({ table, view, me, onBack }: { table: PlayTable; view: SuecaView; me: string; onBack: () => void }) {
  const styles = useTableStyles(make);
  const { pairs } = suecaSides(view, me);
  const here = (id: string) => table.people.find((p) => p.user_id === id);
  const names = (pair: 0 | 1) => pairs[pair].map((id) => firstName(here(id))).filter(Boolean).join(' + ') || '–';
  const missing = table.min_players - table.people.length;
  // At the table, and the table was playing for them.
  const quiet = view.seats.filter((s) => s.away && here(s.user_id) && s.user_id !== me).map((s) => firstName(here(s.user_id)));
  return (
    <View style={styles.options}>
      <View style={styles.pairs}>
        {([0, 1] as const).map((pair) => (
          <View key={pair} style={styles.pair}>
            <Text style={styles.value}>{view.games[pair]}</Text>
            <Text style={styles.names} numberOfLines={1}>{names(pair)}</Text>
          </View>
        ))}
      </View>
      {missing > 0 ? <Text style={styles.hint}>{t('play.match_stands')}</Text> : null}
      {view.can_back ? (
        <TableButton tone="main" icon="hand-left-outline" label={t('play.back_in')} onPress={onBack} />
      ) : (
        <Text style={styles.note}>{missing > 0 ? plural('play.match_waits', missing) : t('play.match_waits_for', { names: quiet.join(', ') })}</Text>
      )}
    </View>
  );
}

/** Choosing the game of a table. A match that waits is lost with it, so that is asked first. */
export function changeGame(table: PlayTable, game: GameId, onFail: (e: unknown) => void): void {
  const go = () => void patchTable(table.id, { game }).catch(onFail);
  if (!waitingMatch(table) || game === table.game) return go();
  appAlert(t('play.drop_match_title'), t('play.drop_match_body'), [
    { text: t('play.stay'), style: 'cancel' },
    { text: t('play.drop_match'), style: 'destructive', onPress: go },
  ]);
}

const make = (c: TableColors) => StyleSheet.create({
  note: { ...Typography.callout, color: c.soft, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  label: { ...Typography.body, color: c.text, flex: 1 },
  hint: { ...Typography.caption, color: c.soft, textAlign: 'center' },
  choices: { flexDirection: 'row', gap: Spacing.sm },
  choice: { flex: 1, height: Sizes.iconButton, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: Spacing.sm, borderRadius: Radii.pill, backgroundColor: c.quiet },
  chosen: { backgroundColor: c.on },
  choiceText: { ...Typography.label, color: c.text, flexShrink: 1 },
  step: { width: Sizes.iconButton, height: Sizes.iconButton, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: c.quiet },
  off: { opacity: 0.4 },
  value: { ...Typography.h3, color: c.text, minWidth: 28, textAlign: 'center', fontVariant: ['tabular-nums'] },
  options: { gap: Spacing.sm },
  pairs: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.md },
  pair: { flex: 1, alignItems: 'center', gap: 4 },
  two: { flexDirection: 'row' },
  second: { marginLeft: -8 },
  names: { ...Typography.label, color: c.text },
});
