import { memo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MediaContent, pictureCorners, useBubbleStyle, type BubbleKind } from '@/components/chat/bubble-box';
import { BubbleRow, type MenuTarget, type ReactionEntry } from '@/components/chat/bubble-row';
import { CreationLinkCard } from '@/components/chat/creation-link-card';
import { FocusMenu, type MenuItem } from '@/components/chat/focus-menu';
import { LinkPreviewCard, LinkPreviewWait } from '@/components/chat/link-preview-card';
import { MessageMeta } from '@/components/chat/message-meta';
import { BubbleWords } from '@/components/chat/message-text';
import { ReplyQuote } from '@/components/chat/reply-quote';
import { threadStyles as styles } from '@/components/chat/thread-styles';
import { VoiceMessage } from '@/components/chat/voice-message';
import { Avatar } from '@/components/ui/avatar';
import { Text } from '@/components/ui/text';
import { soloEmoji, soloEmojiSize, timeFitsInline, type ThreadMessage } from '@/data/bubble-layout';
import { findOfficialLink } from '@/data/link-policy';
import { personColor } from '@/data/person-color';
import { bubbleRadii } from '@/data/theme-store';
import { withAlpha } from '@/data/theme-model';
import { useTheme } from '@/hooks/use-theme';

/** What a bubble holds besides what every message can. */
export type BubbleParts = {
  /** Something drawn for this kind of message, above its words. */
  card?: ReactNode;
  /** Under everything, as wide as the bubble. */
  foot?: ReactNode;
};

type Shown = {
  msg: ThreadMessage;
  /** Several people write in it: who wrote comes over the words. */
  named?: boolean;
  query?: string;
  onOpenMedia?: (msg: ThreadMessage) => void;
  onRetry?: (msgId: string) => void;
  onLinkPress?: (url: string) => void;
  onMentionPress?: (username: string) => void;
  onSenderPress?: (userId: string) => void;
  onQuotePress?: (msgId: string) => void;
  /** From side to side, with the picture of who wrote beside the name. */
  wide?: boolean;
};

const NONE: ReactionEntry[] = [];

function kindOf(msg: ThreadMessage, { card, foot }: BubbleParts, query = '', wide = false): BubbleKind & { solo: number } {
  const picture = !!msg.media && msg.media.type !== 'audio';
  const solo = !wide && !msg.media && !card && !foot && !msg.replyTo && !query ? soloEmoji(msg.text) : 0;
  return { gone: false, game: false, picture, bare: solo > 0, solo, wide };
}

/**
 * A message from outside the encrypted chats: a channel's post, someone on
 * Instagram. It is put together from the same pieces as the ones in them, so
 * nothing about it says that it came another way.
 */
export const ThreadBubble = memo(function ThreadBubble({
  msg,
  parts,
  avatar,
  reactions = NONE,
  onReact,
  onReply,
  onOpenMenu,
  flash,
  ...shown
}: Shown & {
  parts?: BubbleParts;
  avatar?: boolean;
  reactions?: ReactionEntry[];
  onReact?: (msgId: string, emoji: string) => void;
  onReply?: (msg: ThreadMessage) => void;
  onOpenMenu?: (target: MenuTarget) => void;
  flash?: boolean;
}) {
  const kind = kindOf(msg, parts ?? {}, shown.query, shown.wide);
  const box = useBubbleStyle(kind, msg, reactions.length > 0);
  return (
    <BubbleRow
      msg={msg}
      box={box}
      bare={kind.bare}
      avatar={avatar}
      wide={shown.wide}
      reactions={reactions}
      onReact={onReact}
      onReply={onReply}
      onOpenMenu={onOpenMenu}
      onSenderPress={shown.onSenderPress}
      flash={flash}
    >
      {(openMenu) => <Body msg={msg} parts={parts} kind={kind} onHold={onOpenMenu ? openMenu : undefined} {...shown} />}
    </BubbleRow>
  );
});

function Body({
  msg,
  parts = {},
  kind,
  named,
  query,
  onOpenMedia,
  onHold,
  onRetry,
  onLinkPress,
  onMentionPress,
  onSenderPress,
  onQuotePress,
}: Shown & { parts?: BubbleParts; kind: ReturnType<typeof kindOf>; onHold?: () => void }) {
  const { colors, chat, isDark, layout, metrics } = useTheme();
  const mine = msg.fromMe;
  const words = msg.text.trim().length > 0;
  const retry = onRetry ? () => onRetry(msg.id) : undefined;
  const who = named && !mine && msg.isFirstInGroup && msg.senderName ? msg.senderName : '';
  const head =
    who || msg.replyTo ? (
      <View style={kind.picture && styles.headOnPicture}>
        {who ? (
          <Pressable
            style={[styles.senderRow, kind.bare && [styles.senderFloat, { backgroundColor: chat.datePillBg || colors.surface }]]}
            disabled={!onSenderPress || !msg.senderId}
            onPress={() => msg.senderId && onSenderPress?.(msg.senderId)}
            hitSlop={6}
          >
            {kind.wide ? <Avatar uri={msg.senderAvatarUri} id={msg.senderId} username={who} size={22} /> : null}
            <Text
              style={[
                styles.senderName,
                { color: personColor(msg.senderId ?? who, isDark), fontWeight: layout.groupSenderBold ? '700' : '500' },
              ]}
              numberOfLines={1}
            >
              {who}
            </Text>
          </Pressable>
        ) : null}
        {msg.replyTo ? (
          <ReplyQuote
            reply={msg.replyTo}
            mine={mine}
            group={!!named}
            onPress={onQuotePress ? () => onQuotePress(msg.replyTo!.id) : undefined}
          />
        ) : null}
      </View>
    ) : null;

  if (kind.solo) {
    const size = soloEmojiSize(kind.solo, metrics.emojiScale);
    return (
      <>
        {head}
        <Text style={{ fontSize: size, lineHeight: Math.round(size * 1.2) }}>{msg.text.trim()}</Text>
        <MessageMeta msg={msg} place="float" onRetry={retry} />
      </>
    );
  }

  // A link to something of the gallery becomes a card of it.
  const made = words ? findOfficialLink(msg.text, 'creation') : null;
  const inline = layout.timestampInside && timeFitsInline(msg) && !made;
  const time = <MessageMeta msg={msg} onRetry={retry} />;
  const voice = msg.media?.type === 'audio' ? msg.media : null;
  return (
    <>
      {head}
      {kind.picture ? (
        <View>
          <MediaContent
            id={msg.id}
            media={msg.media!}
            wide={kind.wide}
            corners={pictureCorners(
              bubbleRadii(layout, mine, kind.wide || msg.isLastInGroup, layout.myBubbleSide, kind.wide || msg.isFirstInGroup),
              !!head,
              words || !!parts.card || !!parts.foot,
            )}
            onOpen={onOpenMedia ? () => onOpenMedia(msg) : undefined}
            onLongPress={onHold}
          />
          {words || parts.card ? null : <MessageMeta msg={msg} place="media" onRetry={retry} />}
        </View>
      ) : null}
      {voice ? (
        <VoiceMessage uri={voice.uri} mediaKey={voice.key} mime={voice.mime} durationSec={voice.durationSec ?? 0} mine={mine} meta={words ? null : time} />
      ) : null}
      {parts.card}
      {words ? (
        <View style={kind.picture && styles.captionWrap}>
          <View>
            <BubbleWords
              msg={msg}
              query={query}
              inline={inline}
              onRetry={retry}
              onLinkPress={onLinkPress}
              onMentionPress={onMentionPress}
            />
          </View>
          {made ? (
            <CreationLinkCard id={made.id} url={made.url} mine={mine} onOpen={(url) => onLinkPress?.(url)} />
          ) : msg.linkPreview ? (
            <LinkPreviewCard preview={msg.linkPreview} mine={mine} onOpen={(url) => onLinkPress?.(url)} />
          ) : msg.linkWait ? (
            <LinkPreviewWait key={msg.sentAt} since={msg.sentAt} mine={mine} />
          ) : null}
          {inline ? null : <View style={styles.timeUnder}>{time}</View>}
        </View>
      ) : kind.picture || voice ? null : (
        <View style={styles.timeUnder}>{time}</View>
      )}
      {parts.foot ? <View style={kind.picture && own.footOnPicture}>{parts.foot}</View> : null}
    </>
  );
}

/** The menu a long press opens, around the same bubble. */
export function ThreadMenu({
  target,
  parts,
  items,
  reactions = NONE,
  onReact,
  onClose,
  named,
  wide,
}: {
  target: MenuTarget;
  parts?: BubbleParts;
  items: MenuItem[];
  reactions?: ReactionEntry[];
  onReact?: (emoji: string) => void;
  onClose: () => void;
  named?: boolean;
  wide?: boolean;
}) {
  const { colors, isDark, layout } = useTheme();
  const { msg, rect, mine } = target;
  const kind = kindOf(msg, parts ?? {}, '', wide);
  const box = useBubbleStyle(kind, msg, reactions.length > 0);
  return (
    <FocusMenu rect={rect} mine={mine} box={box} items={items} reactions={reactions} onReact={onReact} onClose={onClose}>
      {/* Lifted off the dimmed screen, where a dark bubble gets lost. */}
      {mine || kind.bare ? null : (
        <View
          style={[
            StyleSheet.absoluteFill,
            bubbleRadii(layout, mine, kind.wide || msg.isLastInGroup, layout.myBubbleSide, kind.wide || msg.isFirstInGroup),
            isDark && { backgroundColor: withAlpha(colors.text, 0.08) },
            { borderWidth: StyleSheet.hairlineWidth, borderColor: withAlpha(colors.text, 0.16) },
          ]}
        />
      )}
      <Body msg={msg} parts={parts} kind={kind} named={named} />
    </FocusMenu>
  );
}

const own = StyleSheet.create({
  footOnPicture: { paddingHorizontal: 9, paddingBottom: 4 },
});
