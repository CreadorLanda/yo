import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Speaking, useLiveLook } from '@/components/live/live-parts';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Spacing, Typography } from '@/constants/theme';
import type { LiveMember } from '@/data/api/lives';
import { t } from '@/i18n';

type Person = { user_id: string; name: string; avatar_url?: string };

/**
 * The voice room (#576): no video, a grid of faces on the theme's ground. The
 * hosts come first, larger, marked as presenters; then the numbered seats, each
 * with the speaker's hearts, rings while they talk and a badge when their
 * microphone is off. An empty seat shows + to whoever can take it or call someone
 * to it, and is quiet: the people are what to look at.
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
  const look = useLiveLook();
  return (
    <ScrollView style={styles.area} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <View style={styles.hosts}>
        {hosts.map((h) => (
          <Speaker
            key={h.user_id}
            person={h}
            size={104}
            caption={t('live.presenter')}
            speaking={speaking.has(h.user_id)}
            muted={!micOn.has(h.user_id)}
          />
        ))}
      </View>
      <View style={styles.grid}>
        {Array.from({ length: seats }, (_, i) => i + 1).map((n) => {
          const guest = seated.find((m) => m.seat === n);
          return (
            <View key={n} style={styles.cell}>
              {guest ? (
                <Speaker
                  person={guest}
                  size={64}
                  hearts={guest.hearts ?? 0}
                  speaking={speaking.has(guest.user_id)}
                  muted={!micOn.has(guest.user_id)}
                  onPress={() => onSeat(guest)}
                />
              ) : (
                <Pressable
                  onPress={onEmpty}
                  disabled={!open}
                  style={({ pressed }) => [styles.empty, { backgroundColor: look.chip, borderColor: look.line }, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel={open ? t('live.take_seat') : t('live.seat_empty')}
                >
                  {open ? <Ionicons name="add" size={26} color={look.soft} /> : null}
                </Pressable>
              )}
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

function Speaker({
  person,
  size,
  caption,
  hearts,
  speaking,
  muted,
  onPress,
}: {
  person: Person;
  size: number;
  caption?: string;
  hearts?: number;
  speaking: boolean;
  muted: boolean;
  onPress?: () => void;
}) {
  const look = useLiveLook();
  const box = size + 10;
  return (
    <View style={styles.speaker}>
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        style={[styles.face, { width: box, height: box }]}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityLabel={person.name}
      >
        <Speaking on={speaking} size={box} />
        <Avatar uri={person.avatar_url} id={person.user_id} username={person.name} size={size} />
        {muted ? (
          <View style={[styles.muted, { backgroundColor: look.off }]}>
            <Ionicons name="mic-off" size={12} color={look.offInk} />
          </View>
        ) : null}
      </Pressable>
      <Text style={[styles.name, { color: look.text }]} numberOfLines={1}>
        {person.name}
      </Text>
      {caption ? (
        <Text style={[styles.caption, { color: look.soft }]}>{caption}</Text>
      ) : (
        <View style={styles.hearts}>
          <Ionicons name="heart" size={11} color={look.live} />
          <Text style={[styles.caption, { color: look.soft }]}>{hearts ?? 0}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { flex: 1 },
  content: { paddingVertical: Spacing.lg, gap: Spacing.lg },
  hosts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: Spacing.xl, rowGap: Spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', paddingHorizontal: Spacing.md, rowGap: Spacing.md },
  cell: { width: '25%', alignItems: 'center' },
  speaker: { alignItems: 'center', maxWidth: 140 },
  face: { alignItems: 'center', justifyContent: 'center' },
  empty: {
    width: 64,
    height: 64,
    borderRadius: 32,
    margin: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  pressed: { opacity: 0.7 },
  muted: {
    position: 'absolute',
    right: 2,
    bottom: 2,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { ...Typography.label, maxWidth: 104, marginTop: 2 },
  caption: { ...Typography.micro },
  hearts: { flexDirection: 'row', alignItems: 'center', gap: 3 },
});
