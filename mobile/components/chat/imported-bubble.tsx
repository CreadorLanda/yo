import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { AttachmentBubble } from '@/components/chat/attachment-bubbles';
import { photoKey } from '@/components/chat/media-viewer';
import { MessageMeta } from '@/components/chat/message-meta';
import { VoiceMessage } from '@/components/chat/voice-message';
import { useSpot } from '@/hooks/use-zoom-from';
import { CachedImage } from '@/components/ui/cached-image';
import { Text } from '@/components/ui/text';
import { BubbleColors, Radii, Spacing, Typography } from '@/constants/theme';
import { bubbleInk } from '@/data/bubble-ink';
import { mediaBox, type ThreadMessage } from '@/data/bubble-layout';
import type { Message } from '@/data/mock';
import { personColor } from '@/data/person-color';
import { bubbleRadii } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';
import { t } from '@/i18n';

const FRAME = 3;

/**
 * A message of a conversation kept as an archive (#771). It looks like one in
 * a chat, and is only for reading: there is nobody to answer it to.
 */
export const ImportedBubble = memo(function ImportedBubble({
  msg,
  group,
  onOpen,
  onHold,
}: {
  msg: ThreadMessage;
  group: boolean;
  onOpen: (msg: Message) => void;
  /** Held: its words are copied, or its sticker offered to be kept. */
  onHold: (msg: Message) => void;
}) {
  const { colors, chat, layout, metrics, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const mine = msg.fromMe;
  const ink = bubbleInk(colors, chat, mine);
  const end = mine === (layout.myBubbleSide === 'right');

  if (msg.system) {
    return (
      <View style={styles.notice}>
        <Text style={[styles.noticeText, { color: chat.systemText || colors.textSecondary, backgroundColor: chat.systemBg || colors.surface }]}>
          {msg.systemEvent?.kind === 'imported' ? msg.systemEvent.text : ''}
        </Text>
      </View>
    );
  }

  const sticker = msg.attachment?.kind === 'sticker';
  const picture = !!msg.media && msg.media.type !== 'audio';
  const words = msg.text.trim();
  const meta = <MessageMeta msg={msg} place={sticker ? 'float' : picture && !words ? 'media' : 'row'} />;
  const sender = group && !mine && msg.isFirstInGroup && msg.senderName;
  const room = Math.floor(((width - Spacing.md * 2) * metrics.maxWidthPct) / 100) - FRAME * 2;

  return (
    <View style={[styles.row, { justifyContent: end ? 'flex-end' : 'flex-start', marginBottom: msg.isLastInGroup ? metrics.rowGap : metrics.groupedGap }]}>
      <Pressable
        onLongPress={() => onHold(msg)}
        delayLongPress={260}
        style={[
          { maxWidth: `${metrics.maxWidthPct}%` },
          bubbleRadii(layout, mine, msg.isLastInGroup, layout.myBubbleSide, msg.isFirstInGroup),
          sticker
            ? null
            : {
                backgroundColor:
                  mine && !msg.deletedAt ? chat.bubbleMine || colors.primary : chat.bubbleTheirs || colors.surface,
                paddingHorizontal: picture ? FRAME : metrics.bubblePaddingH,
                paddingVertical: picture ? FRAME : metrics.bubblePaddingV,
              },
        ]}
      >
        {sender ? (
          <Text
            numberOfLines={1}
            style={[styles.sender, picture && styles.inPicture, { color: personColor(msg.senderId ?? msg.senderName, isDark) }]}
          >
            {msg.senderName}
          </Text>
        ) : null}

        {msg.deletedAt ? (
          <View style={styles.line}>
            <Ionicons name="ban-outline" size={15} color={colors.textSecondary} />
            <Text style={[styles.quiet, { color: colors.textSecondary }]}>{mine ? t('chat.deleted_self') : t('chat.deleted_other')}</Text>
          </View>
        ) : null}
        {msg.importNote ? (
          <View style={styles.line}>
            <Ionicons name="document-outline" size={metrics.fontSize} color={ink.soft} />
            <Text style={[styles.quiet, { color: ink.soft }]}>{msg.importNote}</Text>
          </View>
        ) : null}
        {picture ? <Picture msg={msg} room={room} onOpen={onOpen} onLongPress={() => onHold(msg)} /> : null}
        {msg.media?.type === 'audio' ? (
          <VoiceMessage
            uri={msg.media.uri}
            mediaKey={msg.media.key}
            mime={msg.media.mime}
            durationSec={msg.media.durationSec ?? 0}
            mine={mine}
            meta={words ? null : meta}
          />
        ) : null}
        {msg.attachment ? <AttachmentBubble attachment={msg.attachment} mine={mine} messageId={msg.id} row={msg.id} onLongPress={() => onHold(msg)} /> : null}
        {words ? (
          <Text style={[{ color: ink.text, fontSize: metrics.fontSize, lineHeight: metrics.lineHeight }, picture && styles.inPicture]}>
            {msg.text}
          </Text>
        ) : null}
        {msg.media?.type === 'audio' && !words ? null : <View style={picture && words ? styles.inPicture : null}>{meta}</View>}
      </Pressable>
    </View>
  );
});

function Picture({
  msg,
  room,
  onOpen,
  onLongPress,
}: {
  msg: ThreadMessage;
  room: number;
  onOpen: (msg: Message) => void;
  onLongPress: () => void;
}) {
  const { colors } = useTheme();
  const media = msg.media!;
  const spot = useSpot(photoKey(msg.id), Radii.md);
  return (
    <Pressable
      ref={spot}
      onPress={() => onOpen(msg)}
      onLongPress={onLongPress}
      delayLongPress={260}
      accessibilityRole="imagebutton"
      accessibilityLabel={t(media.type === 'video' ? 'chat.video' : 'chat.photo')}
      style={[styles.picture, mediaBox(media.width, media.height, room), { backgroundColor: colors.surfaceMuted }]}
    >
      {media.type === 'video' ? (
        <View style={styles.play}>
          <Ionicons name="play" size={26} color={BubbleColors.onMedia} />
        </View>
      ) : (
        <CachedImage url={media.uri} mediaKey={media.key} mime={media.mime} sizeBytes={media.sizeBytes} style={StyleSheet.absoluteFill} onLongPress={onLongPress} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  notice: { alignItems: 'center', marginVertical: Spacing.sm },
  noticeText: {
    ...Typography.micro,
    fontWeight: '600',
    textAlign: 'center',
    maxWidth: '88%',
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radii.md,
    overflow: 'hidden',
  },
  sender: { ...Typography.caption, fontWeight: '700', marginBottom: 2 },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  quiet: { ...Typography.caption, fontStyle: 'italic', flexShrink: 1 },
  inPicture: { paddingHorizontal: 9, paddingTop: 4 },
  picture: { borderRadius: Radii.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  play: {
    width: 52,
    height: 52,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BubbleColors.mediaScrim,
    paddingLeft: 3,
  },
});
