import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThreadNote } from '@/components/gallery/thread-note';
import { TitleBar } from '@/components/gallery/top-bar';
import { TableButton } from '@/components/play/bits';
import { useTable } from '@/components/play/table-theme';
import { DRAG_AWAY } from '@/components/ui/keyboard-away';
import { Fade } from '@/components/ui/fade';
import { ScreenBackdrop } from '@/components/ui/screen-backdrop';
import { Spacing } from '@/constants/theme';
import { isLiquidLayout, withAlpha } from '@/data/theme-model';
import type { Asked } from '@/hooks/use-asked';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** Back to where this was opened from. From a link there may be nothing under it. */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** A page of words and rows, in one column: what is installed, developer mode, tests and the review. */
export function PlainScreen({ title, onBack = goBack, right, foot, onRefresh, refreshing = false, still, children }: {
  title?: string;
  onBack?: () => void;
  /** At the end of the bar. */
  right?: ReactNode;
  /** What stays in reach under the page: what there is to do. */
  foot?: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  /** What is on it moves by itself, like a list. */
  still?: boolean;
  children: ReactNode;
}) {
  const c = useTable();
  const insets = useSafeAreaInsets();
  const { layout } = useTheme();
  // Where the ground flows, some of it is still seen through.
  const under = isLiquidLayout(layout) ? 0.86 : 1;
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.ground }]} edges={foot ? ['top', 'bottom'] : ['top']}>
      <ScreenBackdrop veil={c.veil} />
      <TitleBar title={title} onBack={onBack}>{right}</TitleBar>
      <KeyboardAvoidingView behavior="padding" style={styles.fill}>
        {still ? (
          <View style={styles.fill}>{children}</View>
        ) : (
          <ScrollView
            style={styles.fill}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={DRAG_AWAY}
            showsVerticalScrollIndicator={false}
            refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.soft} colors={[c.main]} /> : undefined}
          >
            {children}
          </ScrollView>
        )}
        {foot ? (
          <View>
            {/* The page goes out softly under what is pinned, and is not cut there. */}
            <Fade color={c.page} most={under} style={styles.fade} />
            <View pointerEvents="none" style={[styles.under, { bottom: -insets.bottom, backgroundColor: withAlpha(c.page, under) }]} />
            <View style={styles.foot}>{foot}</View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** In the place of what was asked for: on its way, nobody answered, or not there. */
export function AskedNote({ state, again, title, body, children }: { state: Asked<unknown>['state']; again: () => void; /** Said when there is no such thing. */ title?: string; body?: string; /** What there is to do then. */ children?: ReactNode }) {
  if (state === 'loading') return <ThreadNote how="waiting" />;
  if (state === 'missing') return <ThreadNote how="empty" title={title ?? t('gallery.gone_title')} body={body}>{children}</ThreadNote>;
  return (
    <ThreadNote how="broken" title={t('gallery.away_title')} body={t('gallery.away_body')}>
      <TableButton tone="main" label={t('gallery.again')} onPress={again} />
    </ThreadNote>
  );
}

const styles = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, top: -30, height: 30 },
  under: { position: 'absolute', left: 0, right: 0, top: 0 },
  screen: { flex: 1 },
  fill: { flex: 1 },
  body: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.xxxl, gap: Spacing.xl },
  foot: { width: '100%', maxWidth: 640, alignSelf: 'center', paddingHorizontal: Spacing.lg, paddingTop: Spacing.sm, paddingBottom: Spacing.md, gap: Spacing.sm },
});
