import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { memo, useMemo, useState, type ComponentType, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type FlatListProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MovingImage, Still } from '@/components/ui/cached-image';
import { FlatList as SheetList, SheetModal } from '@/components/ui/sheet';
import { SheetEdge } from '@/components/ui/sheet-edge';
import { Text, TextInput } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { appAlert } from '@/data/dialog-store';
import { setGifConsent, useGifConsent } from '@/data/gif/consent';
import type { GifHit } from '@/data/gif/klipy';
import { forgetGif, gifFileUri, useMyGifs, type MyGif } from '@/data/gif/my-gifs';
import { gifRows, type GifRow } from '@/data/gif/rows';
import { useGifKey, useGifSearch, type GifSearch } from '@/hooks/use-gif-search';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const GAP = 6;
const ROW = 104;
const MINE = 76;
const EDGE = Spacing.md;

const tick = () => void Haptics.selectionAsync().catch(() => {});

/**
 * GIFs, beside the emojis (#751): the ones this person sent, then what the
 * provider has. Its results are on a wall of their own, in the order they
 * came, and nothing is asked of it before the person allows that.
 */
export const GifPage = memo(function GifPage({ shown, below, onPickPhone, onMine, onFound, onSearchLeft }: {
  shown: boolean;
  below: number;
  onPickPhone: () => void;
  onMine: (gif: MyGif) => void;
  onFound: (gif: GifHit) => void;
  /** The search was closed with nothing chosen. */
  onSearchLeft?: () => void;
}) {
  const [opened, setOpened] = useState(false);
  if (shown && !opened) setOpened(true);
  const allowed = useGifConsent();
  const { key, failed, retry } = useGifKey(opened);
  const popular = useGifSearch(allowed && opened ? key : null, '');
  const [searching, setSearching] = useState(false);
  const { width } = useWindowDimensions();

  const searches = !!key && allowed;
  const head = (
    <>
      <MyGifs wrap={key === null} onPickPhone={searches ? undefined : onPickPhone} onSend={onMine} />
      {key === null ? null : failed ? <Failed onRetry={retry} /> : !key ? <Busy /> : !allowed ? <Ask /> : null}
    </>
  );
  return (
    <View style={styles.page}>
      {searches ? <Top onSearch={() => setSearching(true)} onPickPhone={onPickPhone} /> : null}
      <Wall List={FlatList} search={popular} on={searches} width={width} below={below} head={head} onPick={onFound} />
      {key ? (
        <SheetModal visible={searching} onRequestClose={() => { setSearching(false); onSearchLeft?.(); }}>
          {/* The keyboard is where the panel was, which counts as out of sight. */}
          <Still value={false}>
            <Search apiKey={key} popular={popular} onClose={() => { setSearching(false); onSearchLeft?.(); }} onPick={(gif) => { setSearching(false); onFound(gif); }} />
          </Still>
        </SheetModal>
      ) : null}
    </View>
  );
});

/** What looks like a field opens the search. The words on it are the provider's condition for showing their results. */
function Top({ onSearch, onPickPhone }: { onSearch: () => void; onPickPhone: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.top}>
      <Pressable
        onPress={onSearch}
        accessibilityRole="search"
        accessibilityLabel={t('gifs.search')}
        style={({ pressed }) => [styles.field, styles.grows, { backgroundColor: colors.surfaceMuted }, pressed && styles.pressed]}
      >
        <Ionicons name="search" size={16} color={colors.textMuted} />
        <Text style={[styles.fieldText, { color: colors.textMuted }]} numberOfLines={1}>{t('gifs.search')}</Text>
      </Pressable>
      <Pressable
        onPress={onPickPhone}
        accessibilityRole="button"
        accessibilityLabel={t('gifs.from_phone')}
        style={({ pressed }) => [styles.round, { backgroundColor: colors.surfaceMuted }, pressed && styles.pressed]}
      >
        <Ionicons name="add" size={24} color={colors.primary} />
      </Pressable>
    </View>
  );
}

function Search({ apiKey, popular, onClose, onPick }: { apiKey: string; popular: GifSearch; onClose: () => void; onPick: (gif: GifHit) => void }) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const written = !!q.trim();
  const found = useGifSearch(written ? apiKey : null, q);
  return (
    <>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel={t('common.close')} />
      {/* As tall with the keyboard as without it: it covers the end of the wall, which scrolls. */}
      <View style={[styles.sheet, { height: height - insets.top - Spacing.xl, backgroundColor: colors.surface }]}>
        <SheetEdge />
        <View style={[styles.grabber, { backgroundColor: colors.border }]} />
        <View style={[styles.field, styles.alone, { backgroundColor: colors.surfaceMuted }]}>
          <Ionicons name="search" size={16} color={colors.textMuted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            autoFocus
            autoCorrect={false}
            returnKeyType="search"
            placeholder={t('gifs.search')}
            placeholderTextColor={colors.textMuted}
            accessibilityLabel={t('gifs.search')}
            style={[styles.fieldText, { color: colors.text }]}
          />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('gifs.clear')}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <Wall List={SheetList} search={written ? found : popular} on width={Math.min(width, MAX)} below={height * 0.45} onPick={onPick} />
      </View>
    </>
  );
}

/** What was found, in rows from side to side, and what there is to say when nothing was. */
function Wall({ List, search, on, width, below, head, onPick }: {
  List: ComponentType<FlatListProps<GifRow<GifHit>>>;
  search: GifSearch;
  /** The provider may be asked. */
  on: boolean;
  width: number;
  below: number;
  head?: ReactNode;
  onPick: (gif: GifHit) => void;
}) {
  const { colors } = useTheme();
  const calm = useReduceMotion();
  const { gifs, state } = search;
  const rows = useMemo(() => (on ? gifRows(gifs, width - 2 * EDGE, ROW, GAP) : []), [on, gifs, width]);
  return (
    <List
      data={rows}
      keyExtractor={(row: GifRow<GifHit>) => row.items[0].gif.id}
      renderItem={({ item }: { item: GifRow<GifHit> }) => <Row row={item} paused={calm} onPick={onPick} />}
      ListHeaderComponent={
        <>
          {head}
          {on && head ? <Text style={[styles.title, { color: colors.textSecondary }]}>{t('gifs.trending')}</Text> : null}
        </>
      }
      ListFooterComponent={
        !on ? null
        : state === 'failed' ? <Failed onRetry={search.retry} />
        : state === 'loading' ? <Busy />
        : gifs.length ? null
        : <Text style={[styles.said, { color: colors.textSecondary }]}>{t('gifs.none')}</Text>
      }
      onEndReached={search.more}
      onEndReachedThreshold={0.6}
      // Each row is some films playing at once.
      initialNumToRender={3}
      maxToRenderPerBatch={2}
      windowSize={3}
      removeClippedSubviews
      keyboardShouldPersistTaps="always"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: EDGE, paddingBottom: below + Spacing.sm }}
    />
  );
}

const Row = memo(function Row({ row, paused, onPick }: { row: GifRow<GifHit>; paused: boolean; onPick: (gif: GifHit) => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { height: row.height }]}>
      {row.items.map(({ gif, width }) => (
        <Pressable
          key={gif.id}
          onPress={() => {
            tick();
            onPick(gif);
          }}
          accessibilityRole="button"
          accessibilityLabel={`GIF. ${gif.title}`}
          style={({ pressed }) => [styles.tile, { width, backgroundColor: colors.surfaceMuted }, pressed && styles.pressed]}
        >
          <MovingImage uri={gif.small} cachePolicy="memory" paused={paused} style={styles.fill} contentFit="cover" transition={140} />
        </Pressable>
      ))}
    </View>
  );
});

/** The ones sent from this phone, and the way to send another where nothing else has it. */
function MyGifs({ wrap, onPickPhone, onSend }: { wrap: boolean; onPickPhone?: () => void; onSend: (gif: MyGif) => void }) {
  const { colors } = useTheme();
  const calm = useReduceMotion();
  const gifs = useMyGifs();
  if (!onPickPhone && !gifs.length) return null;
  const forget = (gif: MyGif) => {
    tick();
    appAlert(t('gifs.forget_title'), t('gifs.forget_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('gifs.forget'), style: 'destructive', onPress: () => forgetGif(gif.id) },
    ]);
  };
  const tiles = (
    <>
      {onPickPhone ? (
        <Pressable
          onPress={onPickPhone}
          accessibilityRole="button"
          accessibilityLabel={t('gifs.from_phone')}
          style={({ pressed }) => [styles.mine, styles.add, { borderColor: colors.border }, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={26} color={colors.primary} />
        </Pressable>
      ) : null}
      {gifs.map((gif) => (
        <Pressable
          key={gif.id}
          onPress={() => {
            tick();
            onSend(gif);
          }}
          onLongPress={() => forget(gif)}
          accessibilityRole="button"
          accessibilityLabel={t('gifs.send_mine')}
          accessibilityHint={t('gifs.forget_hint')}
          style={({ pressed }) => [styles.mine, { backgroundColor: colors.surfaceMuted }, pressed && styles.pressed]}
        >
          <MovingImage uri={gifFileUri(gif) ?? ''} paused={calm} style={styles.fill} contentFit="cover" />
        </Pressable>
      ))}
      {gifs.length ? null : <Text style={[styles.hint, { color: colors.textSecondary }]}>{t('gifs.mine_hint')}</Text>}
    </>
  );
  return (
    <View>
      <Text style={[styles.title, { color: colors.textSecondary }]}>{t('gifs.mine')}</Text>
      {wrap ? (
        <View style={[styles.strip, styles.wrap]}>{tiles}</View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" contentContainerStyle={styles.strip}>
          {tiles}
        </ScrollView>
      )}
    </View>
  );
}

function Ask() {
  const { colors } = useTheme();
  return (
    <View style={[styles.ask, { backgroundColor: colors.surfaceMuted }]}>
      <View style={styles.askHead}>
        <Text style={[styles.askTitle, { color: colors.text }]}>{t('gifs.ask_title')}</Text>
        <Pressable
          onPress={() => void setGifConsent(true)}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t('gifs.allow')}
          style={({ pressed }) => [styles.allow, { backgroundColor: colors.primary }, pressed && styles.pressed]}
        >
          <Text style={[styles.allowText, { color: colors.onPrimary }]}>{t('gifs.allow')}</Text>
        </Pressable>
      </View>
      <Text style={[styles.askBody, { color: colors.textSecondary }]}>{t('gifs.ask_body')}</Text>
    </View>
  );
}

const Busy = () => <ActivityIndicator style={styles.busy} color={useTheme().colors.primary} />;

function Failed({ onRetry }: { onRetry: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onRetry} accessibilityRole="button" accessibilityLabel={t('gifs.retry')} style={styles.failed}>
      <Text style={[styles.said, { color: colors.textSecondary }]}>{t('gifs.failed')}</Text>
      <Text style={[styles.allowText, { color: colors.primary }]}>{t('gifs.retry')}</Text>
    </Pressable>
  );
}

const MAX = 560;
const styles = StyleSheet.create({
  page: { flex: 1 },
  field: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, height: 42, paddingHorizontal: Spacing.md, borderRadius: Radii.pill },
  top: { flexDirection: 'row', gap: Spacing.sm, paddingHorizontal: EDGE, paddingBottom: Spacing.xs },
  grows: { flex: 1 },
  alone: { marginHorizontal: EDGE, marginBottom: Spacing.sm },
  round: { width: 42, height: 42, borderRadius: Radii.pill, alignItems: 'center', justifyContent: 'center' },
  fieldText: { ...Typography.body, flex: 1, fontSize: 15, padding: 0 },
  sheet: { position: 'absolute', bottom: 0, alignSelf: 'center', width: '100%', maxWidth: MAX, paddingTop: Spacing.sm, borderTopLeftRadius: Radii.xxl, borderTopRightRadius: Radii.xxl, overflow: 'hidden' },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: Spacing.md },
  title: { ...Typography.caption, height: 30, lineHeight: 30 },
  row: { flexDirection: 'row', gap: GAP, marginBottom: GAP },
  tile: { height: '100%', borderRadius: Radii.sm, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  strip: { flexDirection: 'row', gap: GAP, paddingBottom: Spacing.sm },
  wrap: { flexWrap: 'wrap' },
  mine: { width: MINE, height: MINE, borderRadius: Radii.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  add: { borderWidth: 1, borderStyle: 'dashed' },
  said: { ...Typography.callout, textAlign: 'center', paddingVertical: Spacing.sm },
  hint: { ...Typography.callout, alignSelf: 'center', maxWidth: 220, marginLeft: Spacing.sm },
  ask: { gap: Spacing.xs, padding: Spacing.md, borderRadius: Radii.lg },
  askHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  askTitle: { ...Typography.bodyStrong, flex: 1 },
  askBody: { ...Typography.callout },
  allow: { justifyContent: 'center', height: 36, paddingHorizontal: Spacing.lg, borderRadius: Radii.pill },
  allowText: { ...Typography.bodyStrong, textAlign: 'center' },
  busy: { paddingVertical: Spacing.lg },
  failed: { minHeight: 44, justifyContent: 'center', paddingVertical: Spacing.md },
  pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
});
