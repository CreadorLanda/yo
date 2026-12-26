import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { AppLogo } from '@/components/connections/app-logo';
import { usePanel, usePanelStyles, type PanelColors } from '@/components/story/story-panel';
import { Text } from '@/components/ui/text';
import { PlayColors, Radii, Spacing, Typography } from '@/constants/theme';
import { cannotShare, chosenApps, shareApps, socialToConnect, type ShareApp, type ShareFacts, type ShareSource } from '@/data/also-to';
import { refreshConnections, useConnections } from '@/data/connections-store';
import { t } from '@/i18n';

export type AlsoToChoice = {
  apps: ShareApp[];
  facts: ShareFacts;
  /** The ones it goes to. */
  chosen: string[];
  set: (app: string, on: boolean) => void;
  /** None is connected yet, and one could be. */
  offer: boolean;
};

/**
 * Where else what is being made goes (#337): the apps to choose from, with the
 * ones it goes to by itself already on. `forFew` is something not everyone may
 * see here, which never goes by itself. `asked` is false while there is nothing
 * being made yet.
 */
export function useAlsoTo(source: ShareSource, facts: ShareFacts, forFew = false, asked = true): AlsoToChoice {
  const { apps } = useConnections();
  const [tapped, setTapped] = useState<Record<string, boolean>>({});
  useEffect(() => {
    // What was tapped was about the last one.
    if (!asked) setTapped({});
    else void refreshConnections();
  }, [asked]);
  const options = shareApps(apps);
  return {
    apps: options,
    facts,
    chosen: chosenApps(options, source, facts, tapped, forFew),
    set: (app, on) => setTapped((cur) => ({ ...cur, [app]: on })),
    offer: socialToConnect(apps),
  };
}

/** The switches for it. Nothing at all where no such app can be connected. */
export function AlsoTo({ to, notes = [], onOffer }: {
  to: AlsoToChoice;
  /** What is different over there, said once one of them is on. */
  notes?: (string | false)[];
  /** Before leaving for the screen where one is connected. */
  onOffer?: () => void;
}) {
  const c = usePanel();
  const styles = usePanelStyles(make);
  if (to.apps.length === 0 && !to.offer) return null;
  const said = to.chosen.length > 0 ? notes.filter((n): n is string => !!n) : [];
  return (
    <View style={styles.section}>
      <Text style={styles.title} accessibilityRole="header">{t('connections.also_to')}</Text>
      <View style={styles.card}>
        {to.apps.length === 0 ? (
          <Pressable
            onPress={() => {
              onOffer?.();
              router.push('/connections');
            }}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <AppLogo app="instagram" size={LOGO} />
            <View style={styles.words}>
              <Text style={styles.name}>{t('connections.also_offer')}</Text>
              <Text style={styles.hint}>{t('connections.also_offer_hint')}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.soft} />
          </Pressable>
        ) : (
          to.apps.map((app, i) => {
            const why = cannotShare(app.slug, to.facts);
            const on = to.chosen.includes(app.slug);
            return (
              <View key={app.slug}>
                {i > 0 ? <View style={styles.divider} /> : null}
                <Pressable
                  onPress={() => to.set(app.slug, !on)}
                  disabled={!!why}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed, !!why && styles.off]}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: on, disabled: !!why }}
                >
                  <AppLogo app={app.slug} size={LOGO} />
                  <View style={styles.words}>
                    <Text style={styles.name}>{app.name}</Text>
                    <Text style={styles.hint} numberOfLines={2}>
                      {why ? t(`connections.reason_${why}`) : app.account}
                    </Text>
                  </View>
                  <Switch
                    value={on}
                    disabled={!!why}
                    onValueChange={(v) => to.set(app.slug, v)}
                    accessibilityLabel={app.name}
                    trackColor={{ false: c.line, true: c.main }}
                    thumbColor={PlayColors.paper}
                  />
                </Pressable>
              </View>
            );
          })
        )}
      </View>
      {said.map((note) => (
        <Text key={note} style={styles.note}>{note}</Text>
      ))}
    </View>
  );
}

/** The same in one line, for a sheet with the keyboard under it. */
export function AlsoToChips({ to }: { to: AlsoToChoice }) {
  const c = usePanel();
  const styles = usePanelStyles(make);
  if (to.apps.length === 0) return null;
  return (
    <View style={styles.chips}>
      <Text style={styles.hint}>{t('connections.also_to')}</Text>
      {to.apps.map((app) => {
        const why = cannotShare(app.slug, to.facts);
        const on = to.chosen.includes(app.slug);
        return (
          <Pressable
            key={app.slug}
            onPress={() => to.set(app.slug, !on)}
            disabled={!!why}
            hitSlop={Spacing.xs}
            style={({ pressed }) => [styles.chip, on && styles.chipOn, pressed && styles.pressed, !!why && styles.off]}
            accessibilityRole="switch"
            accessibilityLabel={app.name}
            accessibilityHint={why ? t(`connections.reason_${why}`) : undefined}
            accessibilityState={{ checked: on, disabled: !!why }}
          >
            <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={on ? c.onInk : c.soft} />
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{app.name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const LOGO = 34;

const make = (c: PanelColors) => StyleSheet.create({
  section: { gap: Spacing.sm },
  title: { ...Typography.label, color: c.soft, paddingHorizontal: Spacing.xs },
  card: { borderRadius: Radii.xl, backgroundColor: c.pane, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 60,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  pressed: { backgroundColor: c.quiet },
  off: { opacity: 0.5 },
  words: { flex: 1, gap: Spacing.xxs },
  name: { ...Typography.bodyStrong, color: c.text },
  hint: { ...Typography.caption, color: c.soft },
  note: { ...Typography.caption, color: c.soft, paddingHorizontal: Spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    minHeight: 36,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: c.quiet,
  },
  chipOn: { backgroundColor: c.on },
  chipText: { ...Typography.label, color: c.text },
  chipTextOn: { color: c.onInk },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: c.line, marginLeft: LOGO + Spacing.md * 2 },
});
