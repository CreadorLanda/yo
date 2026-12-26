import { StyleSheet, View } from 'react-native';

import { ProgressThread } from '@/components/gallery/progress-thread';
import { Avatar } from '@/components/ui/avatar';
import { Spacing } from '@/constants/theme';
import { useCurrentUser } from '@/data/auth-store';
import type { Maker } from '@/data/creations/model';

const FACE = 46;

/** Whoever made it, whoever is asked to try it, and the thread between the two: held out until there is a yes, and tied with it. */
export function HeldOut({ by, tied }: { by: Maker; tied: boolean }) {
  const me = useCurrentUser();
  return (
    <View style={styles.row} aria-hidden importantForAccessibility="no-hide-descendants">
      <Avatar uri={by.avatar} id={`creator:${by.handle}`} username={by.name} size={FACE} />
      <View style={styles.thread}><ProgressThread at={tied ? 1 : 0.6} h={FACE} /></View>
      <Avatar uri={me?.avatar_uri} id={me?.id} username={me?.username} size={FACE} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  thread: { flex: 1 },
});
