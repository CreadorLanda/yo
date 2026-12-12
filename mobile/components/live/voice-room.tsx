import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Initial, LIVE_RED } from '@/components/live/live-overlay';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import type { LiveMember } from '@/data/api/lives';
import { t } from '@/i18n';

type Person = { user_id: string; name: string };

/**
 * The voice room (#576): no video, a grid of round seats. The hosts come
 * first, marked as presenters; then the numbered seats, each with the
 * speaker's hearts, a ring while they talk and a badge when their
 * microphone is off. An empty seat shows + to whoever can take it or call
 * someone to it.
 */
export function VoiceRoom({
  hosts,
  seats,
  seated,
  speaking,
  micOn,
  open,
  onEmpty,
  onSeat,
}: {
  hosts: Person[];
  seats: number;
  seated: LiveMember[];
  speaking: Set<string>;
  micOn: Set<string>;
  open: boolean;
  onEmpty: () => void;
  onSeat: (guest: LiveMember) => void;
}) {
  return (
    <ScrollView style={styles.area} contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
      {hosts.map((h) => (
        <Speaker
          key={h.user_id}
          name={h.name}
          caption={t('live.presenter')}
          speaking={speaking.has(h.user_id)}
          muted={!micOn.has(h.user_id)}
        />
      ))}
      {Array.from({ length: seats }, (_, i) => i + 1).map((n) => {
        const guest = seated.find((m) => m.seat === n);
        if (!guest) {
          return (
            <View key={n} style={styles.cell}>
              <Pressable
                onPress={onEmpty}
                disabled={!open}
                style={[styles.circle, styles.empty]}
                accessibilityRole="button"
                accessibilityLabel={open ? t('live.take_seat') : t('live.seat_empty')}
              >
                {open ? <Ionicons name="add" size={30} color="rgba(255,255,255,0.8)" /> : null}
              </Pressable>
              <Text style={styles.caption}>{n}</Text>
            </View>
          );
        }
        return (
          <Speaker
            key={n}
            name={guest.name}
            hearts={guest.hearts ?? 0}
            speaking={speaking.has(guest.user_id)}
            muted={!micOn.has(guest.user_id)}
            onPress={() => onSeat(guest)}
          />
        );
      })}
    </ScrollView>
  );
}

function Speaker({
  name,
  caption,
  hearts,
  speaking,
  muted,
  onPress,
}: {
  name: string;
  caption?: string;
  hearts?: number;
  speaking: boolean;
  muted: boolean;
  onPress?: () => void;
}) {
  return (
    <View style={styles.cell}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={[styles.ring, speaking && styles.ringOn]}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={name}
      >
        <Initial name={name} size={72} />
        {muted ? (
          <View style={styles.muted}>
            <Ionicons name="mic-off" size={12} color="#FFF" />
          </View>
        ) : null}
      </Pressable>
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
      {caption ? (
        <Text style={styles.caption}>{caption}</Text>
      ) : (
        <View style={styles.hearts}>
          <Ionicons name="heart" size={11} color={LIVE_RED} />
          <Text style={styles.caption}>{hearts ?? 0}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { flex: 1 },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    rowGap: Spacing.md,
  },
  cell: { width: '33%', alignItems: 'center', gap: 2 },
  ring: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'transparent',
  },
  ringOn: { borderColor: '#34D399' },
  circle: { width: 72, height: 72, borderRadius: 36, marginVertical: 6 },
  empty: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  muted: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  name: { ...Typography.label, color: '#FFF', maxWidth: '90%' },
  caption: { ...Typography.micro, color: 'rgba(255,255,255,0.75)' },
  hearts: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
