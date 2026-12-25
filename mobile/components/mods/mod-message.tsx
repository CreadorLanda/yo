import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from '@react-navigation/native';
import { router } from 'expo-router';
import { memo, useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { ModSurface } from '@/components/mods/surface';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { personAs, useMods } from '@/data/mods/crew';
import type { What } from '@/data/mods/host';
import { useInSight } from '@/data/mods/in-sight';
import type { ModRef } from '@/data/mods/message';
import { t } from '@/i18n';

/** Where the bubble stops, on a wide screen. */
const WIDE_MOST = 300;
/** A message is a message: what needs more room opens a page. */
const TALL_MOST = 460;
/** How tall each one was, so that the list does not jump when it is drawn again. */
const heights = new Map<string, number>();

export type ModMessageProps = {
  id: string;
  mod: ModRef;
  mine: boolean;
  senderId: string;
  senderName: string;
  /** When it was sent, in milliseconds. */
  at: number;
  /** Colours of the bubble that it is in. */
  ink: { text: string; soft: string; accent: string };
  /** The words of the message as the app writes them. */
  words: ReactNode;
};

/**
 * A message that a mod made. Whoever has the mod sees what it draws; everybody
 * else reads the words. Under it, always, that it came from a mod.
 */
export const ModMessage = memo(function ModMessage({ id, mod, mine, senderId, senderName, at, ink, words }: ModMessageProps) {
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const inSight = useInSight(id);
  const has = useMods().find((o) => o.id === mod.id);
  const draws = has && mod.t !== undefined && has.offers.types.includes(mod.t);
  const what = useMemo<What>(
    () => ({ message: { id: mod.k ?? '', type: mod.t ?? '', data: mod.d ?? null, from: personAs(mod.id, senderId, senderName), mine, at } }),
    [mod, senderId, senderName, mine, at],
  );
  const via = <Via id={mod.id} name={has?.name ?? mod.n} missing={!has} old={!!has && mod.t !== undefined && !draws} ink={ink} />;
  if (!draws) return <>{words}{via}</>;
  const tall = heights.get(id);
  return (
    <View style={{ width: Math.min(WIDE_MOST, Math.floor(width * 0.7)) }}>
      <View
        style={[styles.drawn, tall !== undefined && { minHeight: tall }]}
        onLayout={(e) => {
          if (heights.size > 2000) heights.clear();
          heights.set(id, Math.round(e.nativeEvent.layout.height));
        }}
      >
        <ModSurface mod={mod.id} name={has.name} what={what} still={!focused || !inSight} coming={tall === undefined ? words : <View />} instead={() => words} />
      </View>
      {via}
    </View>
  );
});

function Via({ id, name, missing, old, ink }: { id: string; name: string; missing: boolean; old: boolean; ink: ModMessageProps['ink'] }) {
  const next = missing ? t('mods.get') : old ? t('mods.update') : null;
  return (
    <Pressable
      onPress={() => router.push(`/gallery/${id}` as never)}
      hitSlop={{ top: 8, bottom: 8 }}
      style={({ pressed }) => [styles.via, pressed && styles.pressed]}
      accessibilityRole="link"
      accessibilityLabel={[t('mods.via', { name }), next].filter(Boolean).join('. ')}
    >
      <Ionicons name="extension-puzzle-outline" size={12} color={ink.soft} />
      <Text style={[Typography.caption, styles.name, { color: ink.soft }]} numberOfLines={1}>{t('mods.via', { name })}</Text>
      {next ? <Text style={[Typography.caption, styles.next, { color: ink.accent }]}>{next}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  drawn: { maxHeight: TALL_MOST, overflow: 'hidden' },
  via: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: Spacing.xs },
  name: { flexShrink: 1 },
  next: { fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
