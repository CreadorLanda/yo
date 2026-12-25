import { chat, messages, type Chat } from '@zwosocial/mod/chat';
import { Canvas } from '@zwosocial/mod/game';
import { Button, close, effects, haptic, Input, ScrollView, t, Text, useState, useTheme, View } from '@zwosocial/mod/ui';

import { CARDS, drawCard, H, W, type Card } from './scenes';

type Sent = { card: Card; words: string };
const WORDS_MOST = 60;
/** After this it stands still, to spare the battery. A touch begins it again. */
const MOVES_FOR = 9;
/** A moment when every card has all of itself on it. */
const WHOLE = 3.1;

const cardOf = (id: unknown) => CARDS.find((c) => c.id === id) ?? CARDS[0];

/** A card that moves. */
function Moving({ card, words, label }: Sent & { label?: string }) {
  const { calm } = useTheme();
  const [round, setRound] = useState(0);
  const [still, setStill] = useState(false);
  return (
    <Canvas
      key={`${card} ${round}`}
      label={label}
      paused={calm || still}
      style={{ width: '100%', aspectRatio: W / H, radius: 14, clip: true }}
      onFrame={(c, { time, width, height }) => {
        drawCard(c, card, words, calm ? WHOLE : time, width, height);
        if (time > MOVES_FOR && !still && !calm) setStill(true);
      }}
      onTouch={({ kind }) => {
        if (kind !== 'up' || !still) return;
        setStill(false);
        setRound((n) => n + 1);
      }}
    />
  );
}

function Write({ into }: { into: Chat }) {
  const [card, setCard] = useState<Card>('festa');
  const [words, setWords] = useState('');
  const [sending, setSending] = useState(false);
  const said = words.trim() || t(cardOf(card).words);
  const send = async () => {
    setSending(true);
    try {
      await into.send({ type: 'postal', data: { card, words: said } satisfies Sent });
      close();
    } finally {
      setSending(false);
    }
  };
  return (
    <View style={{ gap: 16 }}>
      <Moving card={card} words={said} />
      <ScrollView horizontal style={{ direction: 'row', gap: 10 }}>
        {CARDS.map((it) => (
          <View
            key={it.id}
            onPress={() => {
              setCard(it.id);
              haptic();
            }}
            label={t(it.name)}
            style={{ width: 78, gap: 6, align: 'center' }}
          >
            <View style={{ padding: 3, radius: 14, border: 2, borderColor: it.id === card ? 'primary' : 'border' }}>
              <Canvas paused style={{ width: 66, height: 44, radius: 9, clip: true }} onFrame={(c, { width, height }) => drawCard(c, it.id, '', WHOLE, width, height)} />
            </View>
            <Text kind="caption" weight={it.id === card ? 'bold' : 'regular'} color={it.id === card ? 'text' : 'textSecondary'}>{t(it.name)}</Text>
          </View>
        ))}
      </ScrollView>
      <Input value={words} onChange={setWords} max={WORDS_MOST} placeholder={t(cardOf(card).words)} label={t({ pt: 'O que queres dizer', en: 'What you want to say' })} />
      <Button kind="main" icon="send" label={t({ pt: 'Enviar', en: 'Send' })} busy={sending} onPress={send} />
    </View>
  );
}

const open = ({ chat: into }: { chat: Chat }) => into.openSheet(() => <Write into={into} />, { title: t({ pt: 'Postal', en: 'Card' }) });

messages.defineType<Sent>('postal', {
  render: ({ data }) => <Moving card={cardOf(data.card).id} words={String(data.words).slice(0, WORDS_MOST)} label={`${t(cardOf(data.card).name)}: ${data.words}`} />,
  words: ({ words }) => ({ pt: words, en: words }),
  onReceive: ({ data }) => {
    if (data.card === 'festa') effects.confetti({ colors: ['#FFD166', '#4ECDC4', '#FF6B6B', 'primary'] });
  },
});

chat.composer.addButton({ icon: 'gift', label: { pt: 'Postal', en: 'Card' }, onPress: open });
chat.commands.register('postal', { about: { pt: 'Envia um postal que se mexe', en: 'Send a card that moves' } }, ({ chat: into, text }) => {
  if (!text.trim()) return open({ chat: into });
  return into.send({ type: 'postal', data: { card: 'festa', words: text.trim().slice(0, WORDS_MOST) } satisfies Sent });
});
