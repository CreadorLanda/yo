import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import type { Story } from '@/data/mock';
import { collabMembers, collabNames } from '@/data/story-collab';
import { t } from '@/i18n';

const MAX_AVATARS = 5;

/**
 * Who a collaborative story is made by: every contributor's avatar and name,
 * under the story's header. The one whose part is on screen has a ring.
 */
export function CollabStrip({ story }: { story: Pick<Story, 'collab' | 'authorId'> }) {
  const people = collabMembers(story.collab?.contributors);
  if (people.length === 0) return null;
  const { shown, more } = collabNames(story);
  const names = shown.join(', ');
  const title = story.collab?.title;

  return (
    <View style={styles.row} accessibilityRole="summary">
      <View style={styles.stack}>
        {people.slice(0, MAX_AVATARS).map((p, i) => (
          <View
            key={p.user_id}
            style={[
              styles.avatar,
              i > 0 && styles.overlap,
              p.user_id === story.authorId && styles.current,
            ]}
          >
            <Avatar uri={p.avatar_uri ?? ''} id={p.user_id} username={p.username} size={20} />
          </View>
        ))}
      </View>
      <Ionicons name="people-outline" size={13} color="rgba(255,255,255,0.85)" />
      <Text style={styles.text} numberOfLines={1}>
        {title ? `${title} · ` : ''}
        {more > 0 ? t('stories.collab_with_more', { names, count: more }) : t('stories.collab_with', { names })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, paddingTop: Spacing.xs },
  stack: { flexDirection: 'row', alignItems: 'center' },
  avatar: { borderRadius: Radii.pill, borderWidth: 1.5, borderColor: 'transparent' },
  overlap: { marginLeft: -6 },
  current: { borderColor: '#FFFFFF' },
  text: { ...Typography.caption, color: 'rgba(255,255,255,0.9)', flexShrink: 1 },
});
