import { type StyleProp, type TextStyle } from 'react-native';

import { Text } from '@/components/ui/text';
import { splitMentions } from '@/data/mentions';

/**
 * Text whose @mentions of known people are coloured and tappable (#374):
 * channel posts and comments. Chat bubbles have their own renderer, which
 * also highlights search matches and links.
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
  const parts = splitMentions(text, usernames);
  if (parts.length === 1 && !parts[0].username) {
    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {text}
      </Text>
    );
  }
  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {parts.map((p, i) =>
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
    </Text>
  );
}
