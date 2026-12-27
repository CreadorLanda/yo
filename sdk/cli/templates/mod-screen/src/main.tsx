import { chat, useChat } from '@zwosocial/mod/chat';
import { app, Avatar, Button, Card, close, haptic, Input, List, openSheet, Row, t, Text, useState, View } from '@zwosocial/mod/ui';

import { balances, book, read, show, type Cost } from './money';

const TITLE = { pt: 'Contas do grupo', en: 'Group money' };

function Page() {
  const { costs } = book.use();
  const here = useChat();
  const people = balances(costs, here.members);
  return (
    <View style={{ flex: 1, padding: 16, gap: 16 }}>
      <Card>
        {people.map((p) => (
          <Row key={p.id}>
            <Avatar of={p} size={32} />
            <Text style={{ flex: 1 }} lines={1}>{p.id === here.me?.id ? t({ pt: 'Tu', en: 'You' }) : p.name}</Text>
            <Text weight="bold" color={p.cents < 0 ? 'danger' : p.cents > 0 ? 'success' : 'textSecondary'}>{show(p.cents)}</Text>
          </Row>
        ))}
      </Card>
      <List
        items={costs}
        keyOf={(c) => c.id}
        gap={4}
        style={{ flex: 1 }}
        render={(c) => <Line cost={c} mine={c.by === here.me?.id} />}
        empty={<Text align="center" color="textSecondary" style={{ flex: 1, padding: 32 }}>{t({ pt: 'Ainda ninguém pagou nada.', en: 'Nobody has paid for anything yet.' })}</Text>}
      />
      <Button kind="main" icon="add" label={t({ pt: 'Paguei uma coisa', en: 'I paid for something' })} onPress={() => openSheet(() => <Add />, { title: t({ pt: 'O que pagaste', en: 'What you paid for' }) })} />
    </View>
  );
}

function Line({ cost, mine }: { cost: Cost; mine: boolean }) {
  return (
    <Row style={{ paddingY: 8 }}>
      <View style={{ flex: 1 }}>
        <Text lines={1}>{cost.what}</Text>
        <Text kind="caption">{cost.name}</Text>
      </View>
      <Text>{show(cost.cents)}</Text>
      {mine ? <Button kind="quiet" icon="trash" label={t({ pt: 'Tirar', en: 'Remove' })} onPress={() => book.remove(cost.id)} /> : null}
    </Row>
  );
}

function Add() {
  const [what, setWhat] = useState('');
  const [amount, setAmount] = useState('');
  const cents = read(amount);
  const add = () => {
    if (!cents) return;
    book.add(what, cents, chat.me?.name || t({ pt: 'Alguém', en: 'Somebody' }));
    haptic('win');
    close();
  };
  return (
    <View style={{ gap: 16 }}>
      <Input label={t({ pt: 'O quê', en: 'What' })} placeholder={t({ pt: 'Pão e fiambre', en: 'Bread and ham' })} value={what} onChange={setWhat} max={40} autoFocus />
      <Input label={t({ pt: 'Quanto', en: 'How much' })} placeholder="1500" kind="decimal" value={amount} onChange={setAmount} error={amount && !cents ? t({ pt: 'Escreve um valor, como 1500 ou 12,50', en: 'Write an amount, like 1500 or 12.50' }) : undefined} />
      <Button kind="main" label={t({ pt: 'Juntar', en: 'Add' })} disabled={!what.trim() || !cents} onPress={add} />
    </View>
  );
}

// From the "+" of the chat, and in the list of mods.
chat.composer.addButton({ icon: 'wallet', label: { pt: 'Contas', en: 'Money' }, onPress: ({ chat: here }) => here.openScreen(() => <Page />, { title: t(TITLE) }) });
app.addScreen('money', { title: TITLE, icon: 'wallet', render: () => <Page /> });
