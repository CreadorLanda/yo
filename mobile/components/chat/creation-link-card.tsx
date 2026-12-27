import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Scene, SCENE } from '@/components/gallery/scene';
import { Text } from '@/components/ui/text';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { bubbleInk } from '@/data/bubble-ink';
import { ageDoor } from '@/data/creations/age';
import { useDeclaredAge } from '@/data/creations/age-store';
import { useCreation } from '@/data/creations/gallery';
import { said } from '@/data/creations/model';
import { useTheme } from '@/hooks/use-theme';
import { getLocale, t } from '@/i18n';

const PICTURE = 72;

/**
 * A link to something of the gallery in a message, drawn as what it is: its
 * picture, its name and who made it. Tapping opens its page, which runs nothing
 * by itself. Something above the age of whoever reads it shows no picture.
 */
export function CreationLinkCard({ id, url, mine, onOpen }: { id: string; url: string; mine: boolean; onOpen: (url: string) => void }) {
  const { colors, chat, layout } = useTheme();
  const ink = bubbleInk(colors, chat, mine);
  const { state, item } = useCreation(id);
  const age = useDeclaredAge();
  // Nobody answered: the address in the words is still there to be opened.
  if (state === 'away' && !item) return null;
  const missing = state === 'missing';
  const shown = item && !missing ? item : null;
  const held = !!shown && ageDoor(shown.age, age, Date.now()) !== 'open';
  const kicker = shown ? t(`gallery.card_${shown.kind}`) : t('gallery.title');
  const title = shown ? shown.name : t(missing ? 'gallery.card_gone' : 'gallery.card_loading');
  const about = !shown ? null : held ? t('gallery.card_age', { age: shown.age }) : said(shown.about, getLocale());
  return (
    <Pressable
      onPress={() => onOpen(url)}
      disabled={!shown && !missing}
      accessibilityRole="button"
      accessibilityLabel={[kicker, title, about].filter(Boolean).join('. ')}
      style={({ pressed }) => [styles.card, { backgroundColor: ink.fill, borderRadius: Math.max(6, layout.bubbleRadius - 9), opacity: pressed ? 0.8 : 1 }]}
    >
      <View style={styles.row}>
        <View style={[styles.picture, { backgroundColor: ink.fill }]}>
          {shown && !held ? (
            <Scene item={shown} w={PICTURE} />
          ) : shown || missing ? (
            <Ionicons name={missing ? 'link-outline' : 'lock-closed-outline'} size={22} color={ink.soft} />
          ) : (
            <ActivityIndicator size="small" color={ink.soft} />
          )}
        </View>
        <View style={styles.body}>
          <Text style={[Typography.micro, { color: ink.accent }]} numberOfLines={1}>{kicker}</Text>
          <Text style={[styles.title, { color: ink.text }]} numberOfLines={2}>{title}</Text>
          {about ? <Text style={[Typography.caption, { color: ink.soft }]} numberOfLines={2}>{about}</Text> : null}
          {shown && !held ? <Text style={[Typography.caption, { color: ink.soft }]} numberOfLines={1}>{shown.house ? t('webgames.made_by') : t('gallery.by', { name: shown.by.name })}</Text> : null}
        </View>
      </View>
      {shown ? (
        <View style={[styles.action, { borderTopColor: ink.line }]}>
          <Text style={[Typography.label, { color: ink.accent }]}>{t(held ? 'gallery.card_why' : `gallery.card_see_${shown.kind}`)}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', marginTop: 7, marginBottom: 2, marginHorizontal: -5, minWidth: 244 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, padding: Spacing.sm },
  picture: { width: PICTURE, height: PICTURE * SCENE, borderRadius: Radii.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2 },
  title: { ...Typography.bodyStrong, fontSize: 16, lineHeight: 21 },
  action: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: Spacing.sm, alignItems: 'center' },
});
