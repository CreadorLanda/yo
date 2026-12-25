import { chat, messages } from '@zwosocial/mod/chat';
import { Animated, effects, haptic, Icon, Row, Text } from '@zwosocial/mod/ui';

/** What goes in the message, sealed with it. Change it here and TypeScript shows where else. */
type Shake = { how: 'soft' | 'hard' };

messages.defineType<Shake>('shake', {
  // How it looks in the chat, for whoever has the mod.
  render: ({ data, from, mine }) => (
    <Row style={{ gap: 12 }}>
      <Animated from={{ rotate: -14 }} to={{ rotate: 14 }} how={data.how === 'hard' ? 90 : 220} loop>
        <Icon name="notifications" size={30} color="primary" />
      </Animated>
      <Text weight="bold">{mine ? 'Abanaste a conversa' : `${from.name} abanou a conversa`}</Text>
    </Row>
  ),
  // What everybody else reads, and what the notification says.
  words: () => ({ pt: 'Abanei a conversa!', en: 'I shook the chat!' }),
  // Once on each phone, when it arrives.
  onReceive: ({ data }) => {
    haptic('firm');
    effects.shake({ durationMs: data.how === 'hard' ? 1000 : 500 });
  },
});

// `/abanar`, or `/abanar forte`.
chat.commands.register('abanar', { about: { pt: 'Abana a conversa', en: 'Shakes the chat' } }, ({ chat: here, text }) =>
  here.send({ type: 'shake', data: { how: /forte|hard/i.test(text) ? 'hard' : 'soft' } satisfies Shake }),
);

// A button in the "+" of the chat.
chat.composer.addButton({
  icon: 'notifications',
  label: { pt: 'Abanar', en: 'Shake' },
  onPress: ({ chat: here }) => here.send({ type: 'shake', data: { how: 'soft' } satisfies Shake }),
});
