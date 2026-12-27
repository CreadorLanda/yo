import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { memo, useMemo, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, View } from 'react-native';

import { Chip } from '@/components/gallery/chips';
import { ThreadNote } from '@/components/gallery/thread-note';
import { useTable } from '@/components/play/table-theme';
import { Code } from '@/components/ui/code';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { FlatList } from '@/components/ui/sheet';
import { Text, TextInput } from '@/components/ui/text';
import { PlayColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { asText, clockOf, countOf, found, placeOf, stackOf, type Line, type Shows } from '@/data/creations/console';
import { showToast } from '@/data/toast-store';
import { clearLines, type Tools } from '@/data/creations/tools';
import { t } from '@/i18n';

const SHOWS: readonly Shows[] = ['all', 'error', 'warn'];

/** What it writes to its console and what broke in it, the last thing first. */
export function ConsoleView({ tools, name, bottom }: { tools: Tools; name: string; bottom: number }) {
  const c = useTable();
  const [shows, setShows] = useState<Shows>('all');
  const [q, setQ] = useState('');
  const { lines } = tools;
  const some = useMemo(() => [...found(lines, shows, q)].reverse(), [lines, shows, q]);
  const text = () => asText(found(lines, shows, q));
  const copy = async () => {
    await Clipboard.setStringAsync(text());
    showToast(t('developer.copied'), 'success');
  };
  return (
    <View style={styles.fill}>
      <View style={styles.head}>
        <View style={[styles.field, { backgroundColor: c.quiet }]}>
          <Ionicons name="search" size={17} color={c.soft} />
          <TextInput value={q} onChangeText={setQ} placeholder={t('developer.console_search')} placeholderTextColor={c.soft} autoCapitalize="none" autoCorrect={false} style={[Typography.callout, styles.input, { color: c.text }]} accessibilityLabel={t('developer.console_search')} maxLength={80} />
          {q ? <Act icon="close-circle" label={t('gallery.search_clear')} onPress={() => setQ('')} small /> : null}
        </View>
        <Act icon="copy-outline" label={t('developer.copy_all')} onPress={() => void copy()} disabled={!some.length} />
        <Act icon="share-outline" label={t('developer.share_all')} onPress={() => void Share.share({ title: name, message: text() }).catch(() => {})} disabled={!some.length} />
        <Act icon="trash-outline" label={t('developer.console_clear')} onPress={clearLines} disabled={!lines.length} />
      </View>
      <View style={styles.shows} accessibilityRole="radiogroup">
        {SHOWS.map((s) => {
          const n = s === 'all' ? 0 : countOf(lines, s);
          return <Chip key={s} label={`${t(`developer.console_${s}`)}${n ? ` ${n}` : ''}`} on={s === shows} onPress={() => setShows(s)} />;
        })}
      </View>
      <FlatList
        data={some}
        keyExtractor={(l) => String(l.key)}
        renderItem={({ item }) => <Said it={item} />}
        ItemSeparatorComponent={Between}
        keyboardDismissMode={DRAG_AWAY}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={16}
        maxToRenderPerBatch={16}
        windowSize={7}
        style={styles.fill}
        contentContainerStyle={{ paddingBottom: bottom }}
        ListEmptyComponent={<ThreadNote how="empty" title={t(lines.length ? 'developer.console_none' : 'developer.console_quiet')} body={lines.length ? undefined : t('developer.console_quiet_body')} />}
      />
    </View>
  );
}

function Between() {
  const c = useTable();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.line }} />;
}

function Act({ icon, label, onPress, disabled, small }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; disabled?: boolean; small?: boolean }) {
  const c = useTable();
  return (
    <Pressable onPress={onPress} disabled={disabled} hitSlop={small ? 10 : 2} style={({ pressed }) => [small ? null : styles.act, pressed && styles.pressed, disabled && styles.off]} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={small ? 18 : 21} color={small ? c.soft : c.text} />
    </Pressable>
  );
}

/** One line. The levels are told by a mark and a word to a screen reader, and by a colour to the eye. */
const Said = memo(function Said({ it }: { it: Line }) {
  const c = useTable();
  const [open, setOpen] = useState(false);
  if (it.turn !== undefined) {
    return (
      <View style={styles.turn}>
        <View style={[styles.rule, { backgroundColor: PlayColors.gold }]} />
        <Text style={[Typography.micro, { color: c.soft }]}>{t('developer.console_turn', { turn: it.turn })}</Text>
        <View style={[styles.rule, { backgroundColor: PlayColors.gold }]} />
      </View>
    );
  }
  const wrong = it.level === 'error';
  const place = placeOf(it.stack);
  const copy = async () => {
    await Clipboard.setStringAsync(`${it.text}${it.stack ? `\n${stackOf(it.stack)}` : ''}`);
    showToast(t('developer.copied'), 'success');
  };
  return (
    <Pressable onPress={() => setOpen(!open)} onLongPress={() => void copy()} style={({ pressed }) => [styles.line, pressed && { backgroundColor: c.quiet }]} accessibilityRole="button" aria-expanded={open} accessibilityLabel={[wrong ? t('developer.console_error') : it.level === 'warn' ? t('developer.console_warn') : '', it.text, place].filter(Boolean).join('. ')}>
      <View style={styles.side}>
        {wrong ? <Ionicons name="close-circle" size={15} color={c.error} /> : it.level === 'warn' ? <Ionicons name="warning" size={15} color={PlayColors.gold} /> : <View style={[styles.dot, { backgroundColor: c.line }]} />}
      </View>
      <View style={styles.words}>
        <Code style={[styles.code, { color: wrong ? c.error : it.level === 'debug' ? c.soft : c.text }]} numberOfLines={open ? undefined : 4} selectable={open}>{it.text}</Code>
        <View style={styles.under}>
          <Text style={[Typography.micro, styles.time, { color: c.soft }]}>{clockOf(it.at)}</Text>
          {place ? <Code style={[Typography.micro, styles.place, { color: c.soft }]} numberOfLines={1}>{place}</Code> : null}
          {it.times > 1 ? <View style={[styles.times, { backgroundColor: c.quiet }]}><Text style={[Typography.micro, { color: c.text }]}>{it.times > 999 ? '999+' : it.times}</Text></View> : null}
        </View>
        {open && it.stack ? <Code style={[styles.code, styles.stack, { color: c.text, backgroundColor: c.quiet }]} selectable>{stackOf(it.stack)}</Code> : null}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  fill: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: Spacing.lg, paddingRight: Spacing.sm },
  field: { flex: 1, minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, borderRadius: Radii.pill, paddingHorizontal: Spacing.md, marginRight: Spacing.xs },
  input: { flex: 1, paddingVertical: Platform.OS === 'web' ? 9 : 0, ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null) },
  act: { width: 42, height: Sizes.hitTarget, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
  pressed: { opacity: 0.6 },
  shows: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  line: { flexDirection: 'row', paddingVertical: 9, paddingRight: Spacing.lg },
  side: { width: 38, alignItems: 'center', paddingTop: 2 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 5 },
  words: { flex: 1, gap: 3 },
  code: { fontSize: 13, lineHeight: 19 },
  under: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  time: { fontVariant: ['tabular-nums'] },
  place: { flexShrink: 1 },
  times: { borderRadius: Radii.pill, paddingHorizontal: 7, paddingVertical: 1 },
  stack: { borderRadius: Radii.md, padding: Spacing.md, marginTop: Spacing.xs, overflow: 'hidden' },
  turn: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  rule: { flex: 1, height: 1.5, borderRadius: 1 },
});
