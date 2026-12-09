import { Fragment } from 'react';
import { type StyleProp, type TextStyle } from 'react-native';

import { renderFormatted } from '@/components/formatted-text';
import { Text } from '@/components/ui/text';
import { splitMentions } from '@/data/mentions';

/**
 * Text whose @mentions of known people are coloured and tappable (#374):
 * channel posts and comments. Chat bubbles have their own renderer, which
 * also highlights search matches and links. WhatsApp-style formatting (#434)
 * renders inside formatting runs.
 */
export function MentionText({
  text,
  usernames,
  style,
  mentionColor,
  onMentionPress,
  numberOfLines,
  mentionStyle,
}: {
  text: string;
  usernames: string[];
  style?: StyleProp<TextStyle>;
  mentionColor: string;
  onMentionPress?: (username: string) => void;
  numberOfLines?: number;
  /** On top of the colour: where the text is already bold and white, say. */
  mentionStyle?: StyleProp<TextStyle>;
}) {
  const renderLeaf = (value: string, key: string) => (
    <Fragment key={key}>
      {splitMentions(value, usernames).map((p, i) =>
        p.username ? (
          <Text
            key={i}
            style={[{ color: mentionColor, fontWeight: '700' }, mentionStyle]}
            onPress={onMentionPress ? () => onMentionPress(p.username!) : undefined}
            suppressHighlighting
          >
            {p.text}
          </Text>
        ) : (
          <Text key={i}>{p.text}</Text>
        ),
      )}
    </Fragment>
  );
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {renderFormatted(text, renderLeaf)}
    </Text>
  );
}
