import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from '@react-navigation/native';
import { router } from 'expo-router';
import { memo, useContext, useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';

import { ModsInChat, useDrawnByMod } from '@/components/mods/in-chat';
import { ModSurface } from '@/components/mods/surface';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import { useCurrentUser } from '@/data/auth-store';
import { useInstalled } from '@/data/creations/installed';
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
  /** The row it has in the list, which stays when the server gives it another id. */
  row: string;
  mod: ModRef;
  mine: boolean;
  senderId: string;
  senderName: string;
  /** When it was sent, in milliseconds. */
  at: number;
  /** Colours of the bubble that it is in. */
  ink: { text: string; soft: string; accent: string };
  /** What a picture may take of the room inside the bubble. */
  edge: { side: number; top: number };
  /** The words of the message as the app writes them. */
  words: ReactNode;
  /** The time, and whether it was read. */
  meta: ReactNode;
  /** Held with the finger. */
  onHold?: () => void;
};

/**
 * A message that a mod made. Whoever has the mod sees what it draws; everybody
 * else reads the words. Under it, always, that it came from a mod.
 */
export const ModMessage = memo(function ModMessage({ row, mod, mine, senderId, senderName, at, ink, edge, words, meta, onHold }: ModMessageProps) {
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const inSight = useInSight(row);
  const has = useMods().find((o) => o.id === mod.id);
  // One that was switched off is still here, and is not to be installed again.
  const here = useInstalled(mod.id);
  const draws = useDrawnByMod(mod);
  const chat = useContext(ModsInChat);
  const me = useCurrentUser()?.id;
  const by = mine ? (me ?? senderId) : senderId;
  // The moment that the server gives it a little later is not another message.
  const [when] = useState(() => at || Date.now());
  const what = useMemo<What>(
    () => ({ message: { id: mod.k ?? '', type: mod.t ?? '', data: mod.d ?? null, from: personAs(mod.id, chat ?? '', by, senderName), mine, at: when } }),
    [mod, chat, by, senderName, mine, when],
  );
  const under = (
    <View style={styles.under}>
      <Via id={mod.id} name={has?.name ?? here?.name ?? `${mod.n} · ${mod.id}`} next={!here ? 'get' : has && mod.t !== undefined && !draws && chat ? 'update' : null} ink={ink} onHold={onHold} />
      {meta}
    </View>
  );
  if (!draws || !has) return <>{words}{under}</>;
  const tall = heights.get(row);
  return (
    <View style={{ width: Math.min(WIDE_MOST, Math.floor(width * 0.7)) }}>
      <View
        style={[styles.drawn, tall !== undefined && { minHeight: tall }]}
        onLayout={(e) => {
          if (heights.size > 2000) heights.clear();
          heights.set(row, Math.round(e.nativeEvent.layout.height));
        }}
      >
        <ModSurface
          mod={mod.id}
          name={has.name}
          what={what}
          still={!focused || !inSight}
          inChat
          hold={onHold}
          picture={{ marginHorizontal: -edge.side, marginTop: -edge.top }}
          coming={tall === undefined ? words : <View />}
          instead={() => words}
        />
      </View>
      {under}
    </View>
  );
});

function Via({ id, name, next, ink, onHold }: { id: string; name: string; next: 'get' | 'update' | null; ink: ModMessageProps['ink']; onHold?: () => void }) {
  // Without the mod here, the name is what the phone of whoever sent it says, so its id is beside it: anybody can call one "Zwo".
  const by = t('mods.via', { name });
  const then = next && t(`mods.${next}`);
  return (
    <Pressable
      onPress={() => router.push(`/gallery/${id}` as never)}
      onLongPress={onHold}
      hitSlop={{ top: 8, bottom: 8 }}
      style={({ pressed }) => [styles.via, pressed && styles.pressed]}
      accessibilityRole="link"
      accessibilityLabel={[by, then].filter(Boolean).join('. ')}
    >
      <Ionicons name="extension-puzzle-outline" size={12} color={ink.soft} />
      <Text style={[Typography.caption, styles.name, { color: ink.soft }]} numberOfLines={1}>{by}</Text>
      {then ? <Text style={[Typography.caption, styles.next, { color: ink.accent }]}>{then}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  drawn: { maxHeight: TALL_MOST, overflow: 'hidden' },
  under: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.md, marginTop: Spacing.xs },
  via: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  name: { flexShrink: 1 },
  next: { fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
