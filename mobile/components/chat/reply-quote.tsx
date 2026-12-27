import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { renderFormatted } from '@/components/formatted-text';
import { CachedImage } from '@/components/ui/cached-image';
import { Text } from '@/components/ui/text';
import { Radii, Typography } from '@/constants/theme';
import { bubbleInk } from '@/data/bubble-ink';
import type { ReplyRef } from '@/data/mock';
import { personColor } from '@/data/person-color';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/**
 * The message a reply answers, above its text: who, what they said, and the
 * picture when it was one. Tapping it goes there.
 *
 * The theme chooses how it is set apart (`replyStyle`): a box of its own, the
 * box with a bar, or only the words.
 */
export function ReplyQuote({
  reply,
  mine,
  group,
  onPress,
}: {
  reply: ReplyRef;
  mine: boolean;
  group: boolean;
  onPress?: () => void;
}) {
  const { colors, chat, layout, isDark } = useTheme();
  const calm = useReduceMotion();
  const ink = bubbleInk(colors, chat, mine);
  const minimal = layout.replyStyle === 'minimal';
  const name = mine ? ink.text : group && !reply.fromMe ? personColor(reply.senderId, isDark) : ink.accent;
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityHint={onPress ? t('chat.reply_jump_hint') : undefined}
      style={({ pressed }) => [
        styles.quote,
        minimal ? styles.minimal : { backgroundColor: ink.fill, borderRadius: Math.max(6, layout.bubbleRadius - 9) },
        pressed && styles.pressed,
      ]}
    >
      {layout.replyStyle === 'bar' ? <View style={[styles.bar, { backgroundColor: name }]} /> : null}
      <View style={styles.words}>
        <View style={styles.line}>
          {minimal ? <Ionicons name="arrow-undo" size={11} color={name} /> : null}
          <Text style={[styles.name, { color: name }]} numberOfLines={1}>
            {[reply.fromMe ? t('chat.you') : reply.senderName, reply.via && 'WhatsApp'].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <View style={styles.line}>
          {reply.icon ? (
            <Ionicons name={reply.icon as keyof typeof Ionicons.glyphMap} size={13} color={ink.soft} />
          ) : null}
          <Text style={[styles.replyQuoteText, { color: ink.soft }]} numberOfLines={2}>
            {renderFormatted(reply.text, (v, k) => (
              <Text key={k}>{v}</Text>
            ))}
          </Text>
        </View>
      </View>
      {reply.photo ? (
        <CachedImage
          url={reply.photo.uri}
          mediaKey={reply.photo.key}
          mime={reply.photo.mime}
          paused={calm}
          style={styles.photo}
          contentFit="cover"
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // Wider than the text by a little, so its corners follow the bubble's.
  quote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginHorizontal: -5,
    marginTop: -1,
    marginBottom: 6,
    paddingLeft: 10,
    paddingRight: 6,
    paddingVertical: 6,
    overflow: 'hidden',
  },
  minimal: { marginHorizontal: 0, marginTop: 0, paddingLeft: 0, paddingRight: 0, paddingVertical: 0, marginBottom: 4 },
  pressed: { opacity: 0.7 },
  bar: { width: 3, alignSelf: 'stretch', borderRadius: Radii.pill },
  words: { flexShrink: 1, flexGrow: 1, gap: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { ...Typography.caption, fontWeight: '700', flexShrink: 1 },
  // `flexShrink`, not `flex: 1`. A zero flex basis makes Yoga measure this text
  // at width 0 while it is sizing the bubble: the quote then reports the
  // narrowest width it can take (one or two characters per line) and the whole
  // bubble shrinks to that, clipping the reply and its timestamp (#499). With
  // an automatic basis the quote keeps its natural width up to the bubble's
  // max width, and only wraps past it.
  replyQuoteText: { ...Typography.caption, flexShrink: 1 },
  photo: { width: 38, height: 38, borderRadius: Radii.sm, overflow: 'hidden' },
});
