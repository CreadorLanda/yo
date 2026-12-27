import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Share, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Grid } from '@/components/gallery/grid';
import { ThreadNote } from '@/components/gallery/thread-note';
import { BarButton, TitleBar } from '@/components/gallery/top-bar';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { Avatar } from '@/components/ui/avatar';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Text } from '@/components/ui/text';
import { VerificationBadge } from '@/components/ui/verification-badge';
import { Spacing, Typography } from '@/constants/theme';
import { openInApp } from '@/data/browser';
import { useDeclaredAge } from '@/data/creations/age-store';
import { blockThis } from '@/data/creations/block';
import { askMaker, blockMaker, shownTo, useMakerBlocked, type MakerPage } from '@/data/creations/gallery';
import { makerLink } from '@/data/creations/links';
import { said } from '@/data/creations/model';
import { many } from '@/data/creations/say';
import { appAlert } from '@/data/dialog-store';
import { showToast } from '@/data/toast-store';
import { getLocale, t } from '@/i18n';

/** Whoever makes things for the gallery, and what they made. */
export default function MakerScreen() {
  const c = useTable();
  const { width } = useWindowDimensions();
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const [page, setPage] = useState<MakerPage | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'away' | 'gone'>('loading');
  const [attempt, setAttempt] = useState(0);
  const age = useDeclaredAge();
  const blocked = useMakerBlocked(handle);
  useEffect(() => {
    let here = true;
    askMaker(handle).then(
      (it) => {
        if (!here) return;
        setPage(it);
        setState(it ? 'ready' : 'gone');
      },
      () => here && setState('away'),
    );
    return () => {
      here = false;
    };
  }, [handle, attempt]);

  const toggle = () => {
    const change = (on: boolean) => void (on ? blockThis({ handle }) : blockMaker(handle, false)).catch(() => showToast(t('gallery.failed'), 'error'));
    if (blocked) return change(false);
    appAlert(t('gallery.block_maker_title', { name: page?.maker.name }), t('gallery.block_maker_body'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('gallery.block'), style: 'destructive', onPress: () => change(true) },
    ]);
  };
  const items = page && !blocked ? shownTo(page.items, age) : [];
  const users = page?.items.reduce((n, it) => n + it.users, 0) ?? 0;
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.ground }]} edges={['top']}>
      <ScreenBackdrop veil={c.veil} />
      <TitleBar onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
        {page ? <BarButton icon="share-outline" label={t('gallery.share', { name: page.maker.name })} onPress={() => void Share.share({ message: `${page.maker.name}\n${makerLink(handle)}` }).catch(() => {})} /> : null}
      </TitleBar>
      <Grid
        items={items}
        place={`by-${handle}`}
        width={width}
        state={state === 'loading' ? 'loading' : 'ready'}
        header={
          page ? (
            <View style={styles.head}>
              <Avatar uri={page.maker.avatar} id={`creator:${handle}`} username={page.maker.name} size={84} />
              <View style={styles.name}>
                <Text style={[Typography.h1, styles.middle, { color: c.text }]} accessibilityRole="header">{page.maker.name}</Text>
                {page.maker.verified ? <VerificationBadge kind="verified" name={page.maker.name} size={22} /> : null}
              </View>
              <Text style={[Typography.callout, { color: c.soft }]}>{`@${handle}`}</Text>
              {page.about ? <Text style={[Typography.body, styles.about, { color: c.text }]}>{said(page.about, getLocale())}</Text> : null}
              {page.site ? (
                <Pressable onPress={() => void openInApp(page.site!).catch(() => {})} hitSlop={8} accessibilityRole="link">
                  <Text style={[Typography.callout, { color: c.band }]} numberOfLines={1}>{page.site.replace(/^https:\/\//, '').replace(/\/$/, '')}</Text>
                </Pressable>
              ) : null}
              <Text style={[Typography.caption, { color: c.soft }]}>{`${t(page.items.length === 1 ? 'gallery.made_one' : 'gallery.made', { count: page.items.length })} · ${many(users, getLocale())} ${t(users === 1 ? 'gallery.users_one' : 'gallery.users')}`}</Text>
              <TableButton small label={t(blocked ? 'gallery.unblock' : 'gallery.block')} onPress={toggle} />
            </View>
          ) : undefined
        }
        empty={
          state === 'away' ? (
            <ThreadNote how="broken" title={t('gallery.away_title')} body={t('gallery.away_body')}>
              <TableButton label={t('gallery.again')} tone="main" onPress={() => { setState('loading'); setAttempt((n) => n + 1); }} />
            </ThreadNote>
          ) : state === 'gone' ? (
            <ThreadNote how="empty" title={t('gallery.maker_gone')} body={t('gallery.maker_gone_body')} />
          ) : (
            <ThreadNote how="empty" title={t(blocked ? 'gallery.maker_blocked' : 'gallery.maker_empty')} />
          )
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { alignItems: 'center', gap: Spacing.sm, paddingHorizontal: Spacing.xl, paddingBottom: Spacing.xl + 4 },
  name: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: Spacing.sm },
  middle: { textAlign: 'center' },
  about: { textAlign: 'center', maxWidth: 420 },
});
