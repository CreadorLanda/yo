import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HomePage } from '@/components/gallery/home-page';
import { Found, KindPage } from '@/components/gallery/kind-page';
import { SearchBar } from '@/components/gallery/top-bar';
import { WordTabs } from '@/components/gallery/word-tabs';
import { useTable } from '@/components/play/table-theme';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { askedAge } from '@/data/creations/asking';
import { declaredAge } from '@/data/creations/age-store';
import { useAllInstalled } from '@/data/creations/installed';
import { loadNotes, readNote, writeNote } from '@/data/creations/notes';
import { readKind, type Kind } from '@/data/creations/model';
import { moreOf } from '@/data/creations/updates';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useSettledPage } from '@/hooks/use-settled-page';
import { t } from '@/i18n';

const TABS = ['all', 'game', 'mod', 'filter', 'theme'] as const;
/** What is being written is not asked for at each letter. */
const TYPED_MS = 280;
const LEAST = 2;
const ASKED = 'asked-age';

/**
 * The gallery (docs/tech/creators.md, section 4.5): what people from outside the
 * team made, by kind, side by side under the finger.
 *
 *   /gallery                all of it
 *   /gallery?kind=theme     open at one kind
 */
export default function GalleryScreen() {
  useSettledPage();
  const c = useTable();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ kind?: string }>();
  const first = Math.max(0, TABS.indexOf((readKind(params.kind) ?? 'all') as (typeof TABS)[number]));
  const [at, setAt] = useState(first);
  /** The pages that were ever looked at: the others are drawn when the finger gets there. */
  const [seen, setSeen] = useState<readonly number[]>([first]);
  const pager = useAnimatedRef<Animated.ScrollView>();
  const pos = useSharedValue(first);
  const calm = useReduceMotion();
  const [text, setText] = useState('');
  const q = useTyped(text.trim());
  const waiting = useAllInstalled().some((it) => moreOf(it));

  const near = (i: number) => {
    setSeen((was) => (was.includes(i) ? was : [...was, i]));
  };
  const settle = (i: number) => {
    setAt(i);
    near(i);
  };
  const onScroll = useAnimatedScrollHandler({ onScroll: (e) => { pos.value = e.contentOffset.x / width; } }, [width]);
  // The page that comes in is drawn as soon as its edge does, and named once it has most of the glass.
  useAnimatedReaction(
    () => [Math.floor(pos.value + 0.02), Math.ceil(pos.value - 0.02), Math.round(pos.value)],
    (now, was) => {
      if (was && now[0] === was[0] && now[1] === was[1] && now[2] === was[2]) return;
      if (was && now[2] !== was[2]) runOnJS(setAt)(now[2]);
      for (const i of [now[0], now[1]]) if (i >= 0 && i < TABS.length) runOnJS(near)(i);
    },
  );
  const go = (i: number) => {
    settle(i);
    if (q) pos.value = i;
    pager.current?.scrollTo({ x: i * width, animated: !calm });
  };
  // Turned on its side, or opened at a kind, the page that was open is still the one on the glass.
  const place = useRef(at);
  useEffect(() => {
    place.current = at;
  });
  useEffect(() => {
    const timer = setTimeout(() => pager.current?.scrollTo({ x: place.current * width, animated: false }), 0);
    return () => clearTimeout(timer);
  }, [width, pager, q]);

  useEffect(() => {
    // Asked once, the first time somebody comes in. After that it is theirs to say, or not.
    void loadNotes().then(() => {
      if (declaredAge() || readNote(ASKED)) return;
      writeNote(ASKED, true);
      void askedAge();
    });
  }, []);

  const kind = TABS[at] === 'all' ? undefined : (TABS[at] as Kind);
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.ground }]} edges={['top']}>
      <ScreenBackdrop veil={c.veil} />
      <SearchBar value={text} onChange={setText} onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} onMine={() => router.push('/gallery/mine' as Href)} waiting={waiting} />
      <WordTabs words={TABS.map((tab) => t(`gallery.tab_${tab}`))} pos={pos} at={at} onPick={go} />
      {q ? (
        <Found q={q} kind={kind} width={width} />
      ) : (
        <Animated.ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          style={styles.pager}
          // A browser would let each page be as tall as what is on it, and then none of them would scroll.
          contentContainerStyle={styles.tall}
          {...(Platform.OS === 'ios' ? { contentOffset: { x: first * width, y: 0 } } : {})}
        >
          {TABS.map((tab, i) => (
            <View key={tab} style={[styles.tall, { width }]} {...(i === at ? {} : { 'aria-hidden': true, importantForAccessibility: 'no-hide-descendants' as const })}>
              {!seen.includes(i) ? null : tab === 'all' ? <HomePage width={width} onKind={(k) => go(TABS.indexOf(k))} /> : <KindPage kind={tab} width={width} wanted={seen.includes(i)} />}
            </View>
          ))}
        </Animated.ScrollView>
      )}
    </SafeAreaView>
  );
}

/** What was written, once the fingers rest. Nothing at once when it is wiped. */
function useTyped(text: string): string {
  const [typed, setTyped] = useState('');
  const long = text.length >= LEAST;
  useEffect(() => {
    if (!long) return;
    const timer = setTimeout(() => setTyped(text), TYPED_MS);
    return () => clearTimeout(timer);
  }, [text, long]);
  if (!long && typed) setTyped('');
  return long ? typed : '';
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  pager: { flex: 1 },
  tall: { height: '100%' },
});
