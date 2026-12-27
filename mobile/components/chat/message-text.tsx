import { Fragment, type ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type TextStyle } from 'react-native';

import { MessageMeta, metaParts } from '@/components/chat/message-meta';
import { renderFormatted } from '@/components/formatted-text';
import { Text } from '@/components/ui/text';
import { Typography } from '@/constants/theme';
import { prepareLink } from '@/data/browser';
import { bubbleInk } from '@/data/bubble-ink';
import { metaWidth, timeSpacer } from '@/data/bubble-layout';
import type { Message } from '@/data/mock';
import { useTheme } from '@/hooks/use-theme';

/** The words of a message, with their links, mentions and what a search found. */
export function HighlightedText({
  text,
  query,
  mentions,
  style,
  highlight,
  mentionColor,
  linkColor,
  onLinkPress,
  onMentionPress,
  tail,
  underline = true,
}: {
  text: string;
  query: string;
  mentions?: string[];
  /** Blank room after the last word, for the time. */
  tail?: { text: string; size: number };
  underline?: boolean;
  style: StyleProp<TextStyle>;
  highlight: string;
  mentionColor?: string;
  linkColor?: string;
  onLinkPress?: (url: string) => void;
  /** A tapped @mention, without the @ (#374). */
  onMentionPress?: (username: string) => void;
}) {
  const q = (query ?? '').trim().toLowerCase();
  const hasMentions = !!mentions && mentions.length > 0;

  // `www.` links too: openInApp adds the scheme (#348). Our own app-scheme
  // links (an invite, a profile) open their screen (#565).
  const linkRe = /(?:https?:\/\/|www\.|zwosocial:\/\/)[^\s]+/gi;

  // Mentions first, then search matches, then links, per plain run. Applied
  // inside every formatting run (bold/italic/strike/code…) by renderFormatted.
  const renderLeaf = (value: string, key: string): ReactNode => {
    if (!value) return null;

    // 1) Split by mentions first so each "@user" is its own segment we won't recolor.
    const mentionRe = hasMentions ? new RegExp(`@(?:${mentions!.join('|')})\\b`, 'gi') : null;
    type Tok = { text: string; mention?: boolean };
    const tokens: Tok[] = [];
    if (mentionRe) {
      let last = 0;
      let m: RegExpExecArray | null;
      while ((m = mentionRe.exec(value)) !== null) {
        if (m.index > last) tokens.push({ text: value.slice(last, m.index) });
        tokens.push({ text: m[0], mention: true });
        last = m.index + m[0].length;
      }
      if (last < value.length) tokens.push({ text: value.slice(last) });
    } else {
      tokens.push({ text: value });
    }

    // 2) Within plain tokens, split by search-query matches.
    type Part = { text: string; kind: 'plain' | 'match' | 'mention' };
    const parts: Part[] = [];
    for (const tok of tokens) {
      if (tok.mention) {
        parts.push({ text: tok.text, kind: 'mention' });
        continue;
      }
      if (!q) {
        parts.push({ text: tok.text, kind: 'plain' });
        continue;
      }
      const lower = tok.text.toLowerCase();
      let last = 0;
      let i = lower.indexOf(q, last);
      while (i !== -1) {
        if (i > last) parts.push({ text: tok.text.slice(last, i), kind: 'plain' });
        parts.push({ text: tok.text.slice(i, i + q.length), kind: 'match' });
        last = i + q.length;
        i = lower.indexOf(q, last);
      }
      if (last < tok.text.length) parts.push({ text: tok.text.slice(last), kind: 'plain' });
    }

    const renderText = (val: string, k: string | number, sty?: TextStyle) => {
      if (!onLinkPress) return <Text key={k} style={sty}>{val}</Text>;
      const chunks = val.split(linkRe);
      const matches = val.match(linkRe) ?? [];
      return (
        <Text key={k} style={sty}>
          {chunks.map((chunk, index) => (
            <Text key={`${k}-${index}`}>
              {chunk}
              {matches[index] ? (
                <Text
                  onPressIn={() => prepareLink(matches[index])}
                  onPress={() => onLinkPress(matches[index])}
                  style={[underline && styles.link, linkColor ? { color: linkColor } : null]}
                >
                  {matches[index]}
                </Text>
              ) : null}
            </Text>
          ))}
        </Text>
      );
    };

    return (
      <Fragment key={key}>
        {parts.map((p, i) =>
          p.kind === 'mention' ? (
            <Text
              key={`${key}.${i}`}
              style={{ color: mentionColor, fontWeight: '700' }}
              onPress={onMentionPress ? () => onMentionPress(p.text.slice(1)) : undefined}
              suppressHighlighting
            >
              {p.text}
            </Text>
          ) : p.kind === 'match' ? (
            <Text key={`${key}.${i}`} style={{ backgroundColor: highlight, fontWeight: '700' }}>
              {p.text}
            </Text>
          ) : (
            renderText(p.text, `${key}.${i}`)
          ),
        )}
      </Fragment>
    );
  };

  return (
    <Text style={style}>
      {renderFormatted(text, renderLeaf)}
      {tail ? <Text style={[styles.timeRoom, { fontSize: tail.size }]}>{tail.text}</Text> : null}
    </Text>
  );
}

/** The words in a bubble. With `inline`, the time comes after the last one. */
export function BubbleWords({
  msg,
  query = '',
  inline,
  onRetry,
  onLinkPress,
  onMentionPress,
}: {
  msg: Message;
  query?: string;
  inline: boolean;
  onRetry?: () => void;
  onLinkPress?: (url: string) => void;
  onMentionPress?: (username: string) => void;
}) {
  const { colors, chat, metrics, layout } = useTheme();
  const ink = bubbleInk(colors, chat, msg.fromMe);
  return (
    <>
      <HighlightedText
        text={msg.text}
        query={query}
        mentions={msg.mentions}
        highlight={colors.warning}
        mentionColor={ink.accent}
        linkColor={ink.link}
        underline={layout.linkUnderline}
        tail={inline ? { text: timeSpacer(metaWidth(metaParts(msg), metrics.metaSize), metrics.metaSize), size: metrics.metaSize } : undefined}
        style={[
          styles.bubbleText,
          {
            color: ink.text,
            fontSize: metrics.fontSize,
            lineHeight: metrics.lineHeight,
            letterSpacing: metrics.letterSpacing,
            fontWeight: msg.fromMe && layout.boldOutgoing ? '700' : '400',
          },
        ]}
        onLinkPress={onLinkPress}
        onMentionPress={onMentionPress}
      />
      {inline ? (
        <View style={styles.timeCorner}>
          <MessageMeta msg={msg} onRetry={onRetry} />
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  link: { textDecorationLine: 'underline' },
  timeRoom: { color: 'transparent' },
  // On the baseline of the last line, a touch lower, as a footnote sits.
  timeCorner: { position: 'absolute', right: 0, bottom: -1 },
  bubbleText: {
    ...Typography.body,
    // A browser lets a long link push the bubble off the screen unless told
    // that it may break anywhere. The phones already do.
    ...(Platform.OS === 'web' ? ({ wordBreak: 'break-word' } as object) : {}),
    lineHeight: 21,
  },
});

/** How the words of a bubble are set, for the ones of a mod. */
export const bubbleWords = styles.bubbleText;
