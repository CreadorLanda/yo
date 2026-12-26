import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { BubbleColors, Radii, Typography } from '@/constants/theme';
import type { MetaParts } from '@/data/bubble-layout';
import { bubbleInk } from '@/data/bubble-ink';
import type { Message } from '@/data/mock';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

/** How long a disappearing message has left. Null when it does not disappear. */
export function timeLeft(iso?: string): string | null {
  if (!iso) return null;
  const ms = new Date(iso).getTime() - Date.now();
  if (ms <= 0) return '0s';
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

/** What the row will hold, so the text can leave room for it. */
export function metaParts(msg: Message): MetaParts {
  return {
    time: msg.timestamp,
    edited: msg.edited && msg.attachment?.kind !== 'location' ? t('chat.edited') : undefined,
    ttl: timeLeft(msg.expiresAt),
    starred: msg.isStarred,
    // An imported one was never sent from here: there is nothing to confirm. In a
    // channel it is everyone: who has it says less than how many saw it.
    tick: msg.fromMe && !msg.imported && msg.views === undefined,
    imported: !!msg.imported,
    views: msg.views,
  };
}

/**
 * The time, and whatever goes with it: edited, starred, about to disappear,
 * and on my own messages where it has got to.
 *
 * `row` sits in the bubble, `media` over a photo, `float` on the wallpaper
 * under something with no bubble.
 */
export function MessageMeta({
  msg,
  place = 'row',
  plain = false,
  onRetry,
}: {
  msg: Message;
  place?: 'row' | 'media' | 'float';
  /** In a bubble with the colours of the others' ones, whoever sent it. */
  plain?: boolean;
  onRetry?: () => void;
}) {
  const { colors, chat, metrics } = useTheme();
  const parts = metaParts(msg);
  const size = metrics.metaSize;
  const color =
    place === 'media'
      ? BubbleColors.onMedia
      : place === 'float'
        ? chat.datePillText || colors.textSecondary
        : bubbleInk(colors, chat, msg.fromMe && !plain).meta;
  const word = [styles.time, { color, fontSize: size, lineHeight: size + 3 }];
  return (
    <View
      style={[
        styles.row,
        place === 'media' && styles.media,
        place === 'float' && [
          styles.float,
          { backgroundColor: chat.datePillBg || colors.surface, alignSelf: msg.fromMe ? 'flex-end' : 'flex-start' },
        ],
      ]}
    >
      {parts.imported ? (
        <Ionicons name="logo-whatsapp" size={size} color={color} accessibilityLabel={t('wa_import.mark')} />
      ) : null}
      {parts.edited ? <Text style={word}>{parts.edited}</Text> : null}
      {parts.starred ? (
        <Ionicons name="star" size={size} color={msg.fromMe || place === 'media' ? color : colors.warning} />
      ) : null}
      {parts.ttl ? (
        <View style={styles.left}>
          <Ionicons name="timer-outline" size={size} color={color} />
          <Text style={word}>{parts.ttl}</Text>
        </View>
      ) : null}
      {parts.views ? (
        <View style={styles.left}>
          <Ionicons name="eye-outline" size={size + 2} color={color} />
          <Text style={word}>{parts.views}</Text>
        </View>
      ) : null}
      <Text style={word}>{parts.time}</Text>
      {parts.tick ? <Tick msg={msg} color={color} size={size + 4} read={place !== 'row' ? color : plain ? colors.primary : bubbleInk(colors, chat, true).text} onRetry={onRetry} /> : null}
    </View>
  );
}

/**
 * The tick, but also everything a still-queued send needs: a clock while it
 * waits its turn (not a tick, since nothing has confirmed it yet), and a
 * tap-to-retry once the outbox has given up on it. See data/outbox.ts for what
 * "sending" and "failed" mean here.
 */
function Tick({
  msg,
  color,
  size,
  read: readColor,
  onRetry,
}: {
  msg: Message;
  color: string;
  size: number;
  /** Read is the brighter of the two, in whatever colour the theme writes. */
  read: string;
  onRetry?: () => void;
}) {
  const { colors } = useTheme();
  if (msg.status === 'failed') {
    // White under it: red alone is lost on a violet bubble.
    return (
      <Pressable
        onPress={onRetry}
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={t('chat.retry_send')}
        style={[styles.failed, { width: size + 1, height: size + 1, backgroundColor: BubbleColors.onMedia }]}
      >
        <Ionicons name="alert-circle" size={size + 1} color={colors.danger} />
      </Pressable>
    );
  }
  if (msg.status === 'sending') return <Ionicons name="time-outline" size={size - 1} color={color} />;
  const read = msg.status === 'read';
  return (
    <Ionicons
      name={read ? 'checkmark-done' : 'checkmark'}
      size={size}
      color={read ? readColor : color}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', gap: 4 },
  left: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  time: { ...Typography.micro, fontVariant: ['tabular-nums'] },
  media: {
    position: 'absolute',
    right: 9,
    bottom: 9,
    backgroundColor: BubbleColors.mediaScrim,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  float: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radii.pill, marginTop: 2 },
  failed: { alignItems: 'center', justifyContent: 'center', borderRadius: Radii.pill },
});
