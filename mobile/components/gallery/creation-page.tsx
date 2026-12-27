import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, Pressable, Share, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent } from 'react-native';
import Animated, { interpolate, runOnJS, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NeverSees, PermissionRow } from '@/components/creations/permission-row';
import { StopNote } from '@/components/creations/stop-note';
import { AgeNote, useHeldByAge } from '@/components/gallery/age-note';
import { CreationIcon } from '@/components/gallery/creation-icon';
import type { Rows } from '@/components/gallery/creation-stage';
import { Fade } from '@/components/ui/fade';
import { MainButton, MainPill } from '@/components/gallery/main-button';
import { MoreSheet } from '@/components/gallery/more-sheet';
import { layoutOf } from '@/components/gallery/page-layout';
import { SectionTitle } from '@/components/gallery/rail';
import { Scene } from '@/components/gallery/scene';
import { ThreadNote } from '@/components/gallery/thread-note';
import { Wear } from '@/components/gallery/wear';
import { ModPlaces } from '@/components/mods/mod-places';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Text } from '@/components/ui/text';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { PlayColors, Radii, Sizes, Spacing, Typography } from '@/constants/theme';
import { tileOf } from '@/data/creations/browse';
import { useDesign } from '@/data/creations/designs';
import { loadCreation, toggleFavorite, useCreation, useFavorite } from '@/data/creations/gallery';
import { examine, type Examined } from '@/data/creations/install';
import { creationLink } from '@/data/creations/links';
import { said, type Creation, type Item } from '@/data/creations/model';
import { dayOf, many, weight } from '@/data/creations/say';
import { SHARES_UNTIL } from '@/data/play-list';
import { showToast } from '@/data/toast-store';
import { tryDesign, useTrial } from '@/data/creations/theme-trial';
import { goBackToPreviousTheme, useActiveThemeId, usePreviousTheme } from '@/data/theme-store';
import { useSpot } from '@/hooks/use-zoom-from';
import { getLocale, t } from '@/i18n';

type Props = {
  id: string;
  /** It is the one on the glass. */
  active: boolean;
  /** What is written on it, which comes a moment after the picture. */
  appears: object;
  scrolled: SharedValue<number>;
  rows: SharedValue<Rows>;
  onClose: () => void;
  place: string;
};

/**
 * One creation, which fills the glass: its picture, what it is called, whose it
 * is, and one button. Everything else there is to know is under it. A theme
 * dresses its own page.
 */
export function CreationPage(props: Props) {
  const look = useCreation(props.id, props.active);
  const found = look.creation ?? look.item;
  const held = useHeldByAge(found);
  const item = held ? null : found;
  const design = useDesign(item?.kind === 'theme' ? item : null);
  const page = <Page {...props} look={look} item={item} held={held ? found : null} />;
  return design ? <Wear pack={design}>{page}</Wear> : page;
}

function Page({ id, active, appears, scrolled, rows, onClose, place, look, item, held }: Props & { look: ReturnType<typeof useCreation>; item: Item | null; held: Item | null }) {
  const c = useTable();
  const { width: W, height: H, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { part, words, beside, column } = layoutOf({ W, H, fontScale, top: insets.top });
  const own = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      own.value = e.contentOffset.y;
      if (active) scrolled.value = e.contentOffset.y;
    },
  }, [active]);
  const [mine, setMine] = useState<Record<string, { from: number; to: number }>>({});
  useEffect(() => {
    if (!active) return;
    scrolled.value = own.value;
    rows.value = Object.values(mine);
  }, [active, mine, own, scrolled, rows]);
  // A row says where it is, for the finger that goes sideways there to move it and not the page.
  const row = (name: string, top: number) => (e: LayoutChangeEvent) => {
    const { y, height } = e.nativeEvent.layout;
    setMine((was) => ({ ...was, [name]: { from: top + y, to: top + y + height } }));
  };

  // It goes up more slowly than what is written, which slides over it.
  const slower = useAnimatedStyle(() => ({ transform: [{ translateY: beside ? 0 : own.value > 0 ? -own.value * 0.55 : 0 }] }));
  const bar = useAnimatedStyle(() => ({ opacity: beside ? 0 : interpolate(own.value, [words - insets.top - 40, words - insets.top + 34], [0, 1], 'clamp') }));
  // Under a picture the hours are read on its shade, and further down on the page's own ground.
  const [above, setAbove] = useState(true);
  const [atTop, setAtTop] = useState(true);
  useAnimatedReaction(
    () => [own.value < words - insets.top, own.value <= 1],
    (now, was) => {
      if (now[0] !== was?.[0]) runOnJS(setAbove)(now[0]);
      if (Platform.OS === 'web' && now[1] !== was?.[1]) runOnJS(setAtTop)(now[1]);
    },
    [words, insets.top],
  );
  const onPicture = item?.kind === 'game' || item?.kind === 'filter';
  const over = useAnimatedStyle(() => ({ opacity: beside ? 1 : interpolate(own.value, [words - insets.top - 60, words - insets.top], [1, 0], 'clamp') }));
  const spot = useSpot(tileOf(place, id), beside ? Radii.xl : 0);

  if (!item) {
    return (
      <View style={[styles.page, styles.nothing, { backgroundColor: c.page }]}>
        <RoundButton icon="close" label={t('common.close')} onPress={onClose} style={{ position: 'absolute', top: insets.top + Spacing.sm, left: Spacing.md }} />
        {held ? <AgeNote item={held} /> : look.state === 'loading' ? <ThreadNote how="waiting" /> : (
          <ThreadNote how={look.state === 'away' ? 'broken' : 'empty'} title={t(look.state === 'away' ? 'gallery.away_title' : 'gallery.gone_title')} body={t(look.state === 'away' ? 'gallery.away_body' : 'gallery.gone_body')}>
            {look.state === 'away' ? <TableButton tone="main" label={t('gallery.again')} onPress={() => void loadCreation(id, { now: true })} /> : null}
          </ThreadNote>
        )}
      </View>
    );
  }

  const picture = (
    <Animated.View style={[{ position: 'absolute', left: part.x, top: part.y, width: part.w, height: part.h }, beside && styles.beside, slower]}>
      <View ref={spot} collapsable={false} style={beside ? styles.besideIn : null}>
        <Scene item={item} w={part.w} h={part.h} large />
      </View>
    </Animated.View>
  );
  return (
    <View style={styles.page} aria-hidden={!active} importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}>
      {active ? <StatusBar style={(onPicture && above && !beside) || c.dark ? 'light' : 'dark'} /> : null}
      {/* Its ground is there from the start under the words, and comes behind the picture with them: until then what is under it is the same picture on its tile. */}
      <View style={[StyleSheet.absoluteFill, { top: beside ? 0 : part.h - 1, backgroundColor: c.page }]} />
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.page }, appears]} />
      {picture}
      {beside || !onPicture ? null : (
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, appears]}>
          <Fade up color={PlayColors.clothShade} most={0.5} style={{ height: insets.top + 90 }} />
        </Animated.View>
      )}
      <Animated.ScrollView
        // A browser would take the finger that goes down for itself, even where there is nothing above to see.
        style={[styles.scroll, beside && { marginLeft: column.x, width: column.w }, Platform.OS === 'web' && ({ touchAction: atTop ? 'pan-down' : 'pan-y' } as object)]}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={{ paddingTop: words, paddingBottom: insets.bottom + Spacing.xxxl }}
      >
        <Animated.View style={appears}>
          {beside ? null : <Fade color={c.page} style={styles.fade} />}
          <View style={[styles.words, !beside && { backgroundColor: c.page }]}>
            <First item={item} spot={{ place, id }} />
            <Rest item={item} creation={look.creation} active={active} away={look.state === 'away'} onRow={(name) => row(name, words)} />
          </View>
        </Animated.View>
      </Animated.ScrollView>

      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, appears]}>
        <Animated.View pointerEvents="none" style={[styles.bar, { height: insets.top + 56, backgroundColor: c.tile }, bar]} />
        <Animated.View pointerEvents="box-none" style={[styles.barWords, { top: insets.top, height: 56 }, bar]}>
          <Text style={[Typography.h3, styles.barName, { color: c.text }]} numberOfLines={1}>{item.name}</Text>
          <Rising own={own} from={words - insets.top}><MainPill item={item} spot={{ place, id }} /></Rising>
        </Animated.View>
        <View pointerEvents="box-none" style={[styles.strip, { top: insets.top + (56 - ROUND) / 2 }]}>
          <RoundButton icon="chevron-down" label={t('gallery.close', { name: item.name })} onPress={onClose} />
          <Animated.View pointerEvents="box-none" style={[styles.right, over]}>
            {item.house ? null : <Favorite id={id} name={item.name} />}
            <RoundButton icon="share-outline" label={t('gallery.share', { name: item.name })} onPress={() => void shareCreation(item)} />
          </Animated.View>
        </View>
      </Animated.View>
    </View>
  );
}

/** Not there until it can be seen, for a finger and for a screen reader: it is a second one of what the page already has. */
function Rising({ own, from, children }: { own: SharedValue<number>; from: number; children: ReactNode }) {
  const [there, setThere] = useState(false);
  useAnimatedReaction(
    () => from > 0 && own.value > from - 10,
    (now, was) => {
      if (now !== was) runOnJS(setThere)(now);
    },
    [from],
  );
  return there ? children : null;
}

const ROUND = 40;

/** A button over a picture that somebody else drew: the dark of what lies on a photo. */
export function RoundButton({ icon, label, onPress, on, style }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; on?: boolean; style?: object }) {
  return (
    <Pressable onPress={onPress} hitSlop={6} style={({ pressed }) => [styles.round, pressed && styles.pressed, style]} accessibilityRole={on === undefined ? 'button' : 'switch'} accessibilityLabel={label} {...(on === undefined ? {} : { 'aria-checked': on })}>
      <Ionicons name={icon} size={21} color={on ? PlayColors.gold : PlayColors.onScrim} />
    </Pressable>
  );
}

function Favorite({ id, name }: { id: string; name: string }) {
  const on = useFavorite(id);
  return <RoundButton icon={on ? 'heart' : 'heart-outline'} on={on} label={t('gallery.favorite', { name })} onPress={() => void toggleFavorite(id).catch(() => showToast(t('gallery.failed'), 'error'))} />;
}

export async function shareCreation(item: Item): Promise<void> {
  const url = creationLink(item.id);
  await Share.share({ message: `${item.name} · ${said(item.about, getLocale())}\n${url}`, title: item.name }).catch(() => {});
}

/** What is seen without moving the page. */
function First({ item, spot }: { item: Item; spot: { place: string; id: string } }) {
  const c = useTable();
  const lang = getLocale();
  return (
    <View style={styles.first}>
      <Text style={[Typography.display, { color: c.text }]} accessibilityRole="header">{item.name}</Text>
      <Pressable
        onPress={() => router.push({ pathname: '/gallery/by/[handle]', params: { handle: item.by.handle } } as Href)}
        disabled={item.house}
        hitSlop={8}
        style={({ pressed }) => [styles.by, pressed && styles.pressed]}
        accessibilityRole={item.house ? 'text' : 'link'}
      >
        <Text style={[Typography.callout, styles.byName, { color: c.text }]} numberOfLines={1}>{item.house ? t('webgames.made_by') : t('gallery.by', { name: item.by.name })}</Text>
        {item.by.verified ? <VerificationBadge kind="verified" size={16} interactive={false} /> : null}
        <Text style={[Typography.callout, { color: c.soft }]} numberOfLines={1}>{`· ${t(`gallery.cat_${item.category}`)}`}</Text>
      </Pressable>
      <Text style={[Typography.body, { color: c.soft }]}>{said(item.about, lang)}</Text>
      <StopNote id={item.id} name={item.name} />
      <View style={styles.main}>
        <View style={styles.grow}><MainButton item={item} spot={spot} /></View>
        {item.kind === 'theme' ? <TryIt item={item} /> : null}
      </View>
      <Facts item={item} />
    </View>
  );
}

/** Beside the main button of a theme: it is put on for a minute, and once it is in use the one before it is a touch away. */
function TryIt({ item }: { item: Item }) {
  const design = useDesign(item);
  const inForce = useActiveThemeId() === item.id;
  const before = usePreviousTheme();
  const trying = useTrial()?.pack.id === item.id;
  if (inForce && !trying) return before ? <View style={styles.grow}><TableButton label={t('gallery.back_before')} onPress={goBackToPreviousTheme} /></View> : null;
  if (!design || trying) return null;
  return <View style={styles.grow}><TableButton label={t('gallery.try')} onPress={() => tryDesign(design)} /></View>;
}

/** Three things that are looked for in the same place on every page. */
function Facts({ item }: { item: Item }) {
  const c = useTable();
  const lang = getLocale();
  // Three words side by side do not fit once they are this large.
  const tall = useWindowDimensions().fontScale > SHARES_UNTIL;
  const facts = [
    ...(item.house ? [] : [{ big: many(item.users, lang), small: t(item.users === 1 ? 'gallery.users_one' : 'gallery.users') }]),
    { big: `${item.age}+`, small: t('gallery.age') },
    { big: weight(item.size, lang), small: t('gallery.size') },
  ];
  if (tall) return <View style={styles.told}>{facts.map((f) => <Fact key={f.small} label={f.small} value={f.big} />)}</View>;
  return (
    <View style={styles.facts}>
      {facts.map((f, i) => (
        <View key={f.small} style={[styles.fact, i > 0 && { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: c.line }]}>
          <Text style={[Typography.h3, { color: c.text }]} numberOfLines={1}>{f.big}</Text>
          <Text style={[Typography.caption, { color: c.soft }]} numberOfLines={1}>{f.small}</Text>
        </View>
      ))}
    </View>
  );
}

/** What is under it, for whoever wants to know more before saying yes. */
function Rest({ item, creation, active, away, onRow }: { item: Item; creation: Creation | null; active: boolean; away: boolean; onRow: (name: string) => (e: LayoutChangeEvent) => void }) {
  const c = useTable();
  const lang = getLocale();
  const seen = useExamined(creation, active);
  const [more, setMore] = useState(false);
  if (!creation && away) {
    return (
      <View style={[styles.pad, styles.rest, styles.away]}>
        <Text style={[Typography.callout, { color: c.soft }]}>{t('gallery.rest_away')}</Text>
        <TableButton small label={t('gallery.again')} onPress={() => void loadCreation(item.id, { now: true })} />
      </View>
    );
  }
  if (!creation) return <Bones />;
  const manifest = seen?.ok ? seen.manifest : null;
  const last = creation.releases[0];
  const game = manifest?.game;
  return (
    <View style={styles.rest}>
      {item.kind === 'mod' ? <View style={styles.places}><ModPlaces id={item.id} /></View> : null}
      {creation.description ? <Told text={said(creation.description, lang)} /> : null}
      {creation.screens.length ? (
        <View onLayout={onRow('screens')}>
          <Animated.ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.screens}>
            {creation.screens.map((uri, i) => (
              <Image key={uri} source={uri} style={[styles.screen, { backgroundColor: c.quiet }]} contentFit="cover" cachePolicy="memory-disk" transition={160} accessibilityLabel={t('gallery.screen', { n: i + 1, name: item.name })} />
            ))}
          </Animated.ScrollView>
        </View>
      ) : null}
      {creation.news ? (
        <View style={[styles.pad, styles.block]}>
          <Text style={[Typography.h2, { color: c.text }]} accessibilityRole="header">{t('gallery.news')}</Text>
          <Text style={[Typography.caption, { color: c.soft }]}>{[t('gallery.release', { release: creation.release }), item.updated ? dayOf(item.updated, lang) : ''].filter(Boolean).join(' · ')}</Text>
          <Text style={[Typography.body, { color: c.text }]}>{said(creation.news, lang)}</Text>
        </View>
      ) : null}
      <View style={[styles.pad, styles.block, styles.knows]}>
        <Text style={[Typography.h2, { color: c.text }]} accessibilityRole="header">{t('gallery.knows')}</Text>
        {creation.permissions.length ? (
          <>
            {creation.permissions.map((p) => <PermissionRow key={p} permission={p} hosts={creation.network} />)}
            <NeverSees kind={item.kind} network={creation.permissions.includes('network')} />
          </>
        ) : (
          <Text style={[Typography.body, { color: c.text }]}>{t(`gallery.knows_nothing_${item.kind}`)}</Text>
        )}
      </View>
      {manifest?.mod?.bot ? <BotCard username={manifest.mod.bot} name={item.name} /> : null}
      <View style={[styles.pad, styles.block]}>
        <Text style={[Typography.h2, { color: c.text }]} accessibilityRole="header">{t('gallery.about')}</Text>
        <Fact label={t('gallery.version')} value={creation.release} />
        {last?.at ? <Fact label={t('gallery.updated')} value={dayOf(item.updated || last.at, lang)} /> : null}
        {game && game.players.max > 1 ? <Fact label={t('gallery.players')} value={t('gallery.players_range', game.players)} /> : null}
        {game && game.engine !== 'other' ? <Fact label={t('gallery.engine')} value={ENGINES[game.engine] ?? game.engine} /> : null}
      </View>
      {item.house ? null : (
        <View style={[styles.pad, styles.links]}>
          <TableButton small icon="flag-outline" label={t('gallery.report')} onPress={() => router.push({ pathname: '/gallery/report/[id]', params: { id: item.id } } as Href)} />
          <TableButton small icon="ban-outline" label={t('gallery.block')} onPress={() => setMore(true)} />
        </View>
      )}
      <MoreSheet item={item} visible={more} onClose={() => setMore(false)} />
    </View>
  );
}

const ENGINES: Record<string, string> = { web: 'HTML5', phaser: 'Phaser', pixi: 'PixiJS', three: 'three.js', babylon: 'Babylon.js', playcanvas: 'PlayCanvas', godot: 'Godot', unity: 'Unity' };

/** Its seal is looked at as soon as it is on the glass, so that the button does not have to wait for it. */
function useExamined(creation: Creation | null, active: boolean): Examined | null {
  const [seen, setSeen] = useState<Examined | null>(null);
  useEffect(() => {
    if (!creation || !active || creation.house) return;
    let here = true;
    void examine(creation).then((r) => here && setSeen(r));
    return () => {
      here = false;
    };
  }, [creation, active]);
  return seen;
}

const LINES = 5;

/** What its creator says of it, a few lines at first. */
function Told({ text }: { text: string }) {
  const c = useTable();
  const [all, setAll] = useState(false);
  const long = useMemo(() => text.length > 220 || text.split('\n').length > LINES, [text]);
  return (
    <View style={[styles.pad, styles.told]}>
      <Text style={[Typography.body, styles.para, { color: c.text }]} numberOfLines={all || !long ? undefined : LINES}>{text}</Text>
      {long && !all ? (
        <Pressable onPress={() => setAll(true)} hitSlop={8} accessibilityRole="button">
          <Text style={[Typography.label, { color: c.band }]}>{t('gallery.read_all')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function BotCard({ username, name }: { username: string; name: string }) {
  const c = useTable();
  return (
    <Pressable onPress={() => router.push({ pathname: '/bot-link/[id]', params: { id: username } } as Href)} style={({ pressed }) => [styles.bot, { backgroundColor: c.tile }, pressed && styles.pressed]} accessibilityRole="button">
      <CreationIcon name={username} size={42} />
      <View style={styles.grow}>
        <Text style={[Typography.bodyStrong, { color: c.text }]} numberOfLines={1}>{`@${username}`}</Text>
        <Text style={[Typography.caption, { color: c.soft }]}>{t('gallery.bot', { name })}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.soft} />
    </Pressable>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  const c = useTable();
  return (
    <View style={[styles.line, { borderTopColor: c.line }]}>
      <Text style={[Typography.callout, styles.grow, { color: c.soft }]}>{label}</Text>
      <Text style={[Typography.callout, { color: c.text }]}>{value}</Text>
    </View>
  );
}

function Bones() {
  const c = useTable();
  return (
    <View aria-hidden style={[styles.pad, styles.block]}>
      {[0.96, 0.88, 0.5].map((w) => <View key={w} style={[styles.bone, { width: `${w * 100}%`, backgroundColor: c.quiet }]} />)}
    </View>
  );
}

export { SectionTitle };

const styles = StyleSheet.create({
  page: { flex: 1, overflow: 'hidden' },
  nothing: { alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  beside: { borderRadius: Radii.xl, overflow: 'hidden' },
  besideIn: { borderRadius: Radii.xl, overflow: 'hidden' },
  fade: { position: 'absolute', left: 0, right: 0, top: -120, height: 121 },
  words: { paddingBottom: Spacing.xl },
  first: { paddingHorizontal: Spacing.lg + 2, gap: Spacing.sm },
  by: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  byName: { fontWeight: '600', flexShrink: 1 },
  main: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.sm },
  grow: { flex: 1 },
  facts: { flexDirection: 'row', marginTop: Spacing.md },
  fact: { flex: 1, alignItems: 'center', gap: 1, paddingHorizontal: Spacing.xs },
  rest: { gap: Spacing.xl + 4, paddingTop: Spacing.xl + 4 },
  pad: { paddingHorizontal: Spacing.lg + 2 },
  away: { alignItems: 'flex-start', gap: Spacing.md },
  places: { paddingHorizontal: Spacing.lg },
  told: { gap: Spacing.sm },
  para: { lineHeight: 24 },
  screens: { paddingHorizontal: Spacing.lg + 2, gap: Spacing.md },
  screen: { width: 196, height: 196 * (16 / 9), borderRadius: Radii.lg },
  block: { gap: Spacing.sm },
  knows: { gap: Spacing.md },
  bot: { marginHorizontal: Spacing.lg + 2, borderRadius: Radii.xl, padding: Spacing.md, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 44, borderTopWidth: StyleSheet.hairlineWidth },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  bone: { height: 14, borderRadius: Radii.sm, marginTop: 6 },
  strip: { position: 'absolute', left: Spacing.md, right: Spacing.md, flexDirection: 'row', justifyContent: 'space-between' },
  right: { flexDirection: 'row', gap: Spacing.sm },
  round: { width: ROUND, height: ROUND, borderRadius: Radii.pill, backgroundColor: PlayColors.scrim, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.7 },
  bar: { position: 'absolute', top: 0, left: 0, right: 0 },
  barWords: { position: 'absolute', left: Spacing.md + ROUND + Spacing.md, right: Spacing.md, flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  barName: { flex: 1 },
  control: { minHeight: Sizes.control },
});
