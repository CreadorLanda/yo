import { chat, messages, type Chat } from '@zwosocial/mod/chat';
import { Animated, haptic, Name, Row, t, Text, toast, View } from '@zwosocial/mod/ui';

import { read, roll, total, type Roll } from './dice';

const NAMES = { pt: 'Escreve assim: /dado, /dado 2d6 ou /dado d20', en: 'Write it like this: /dado, /dado 2d6 or /dado d20' };

async function throwDice(here: Chat, text: string) {
  const what = read(text);
  if (!what) return toast(t(NAMES), 'error');
  haptic('firm');
  await here.send({ type: 'roll', data: roll(what, Math.random) });
}

chat.commands.register('dado', { about: { pt: 'Lança dados: /dado 2d6', en: 'Rolls dice: /dado 2d6' } }, ({ chat: here, text }) => throwDice(here, text));
chat.composer.addButton({ icon: 'dice', label: { pt: 'Dado', en: 'Dice' }, onPress: ({ chat: here }) => throwDice(here, '') });

messages.defineType<Roll>('roll', {
  words: (r) => ({ pt: `Saiu ${r.faces.join(' + ')}`, en: `Got ${r.faces.join(' + ')}` }),
  render: ({ data, from }) => (
    <View style={{ gap: 10 }}>
      <Row style={{ gap: 8, wrap: true }}>
        {data.faces.map((n, i) => (
          <Animated key={i} from={{ y: -40, rotate: -220 - i * 60, opacity: 0 }} to={{ y: 0, rotate: 0, opacity: 1 }} how="bounce" delay={i * 90}>
            <Die n={n} sides={data.sides} />
          </Animated>
        ))}
      </Row>
      <Text kind="caption">
        <Name of={from} /> · {data.faces.length}d{data.sides}
        {data.faces.length > 1 ? ` · ${total(data)}` : ''}
      </Text>
    </View>
  ),
});

/** Where the dots of each face are, in a square of three by three. */
const DOTS: Record<number, readonly number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function Die({ n, sides }: { n: number; sides: number }) {
  const dots = sides === 6 ? DOTS[n] : undefined;
  return (
    <View style={{ width: 46, height: 46, radius: 12, background: 'primary', align: 'center', justify: 'center' }}>
      {dots ? (
        dots.map((d) => <View key={d} style={{ position: 'absolute', width: 8, height: 8, radius: 4, background: 'onPrimary', left: 8 + (d % 3) * 11, top: 8 + Math.floor(d / 3) * 11 }} />)
      ) : (
        <Text weight="bold" size={20} color="onPrimary">{n}</Text>
      )}
    </View>
  );
}
