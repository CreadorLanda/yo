import { chat, messages, type Chat } from '@zwosocial/mod/chat';
import { Animated, Avatar, Button, effects, haptic, Row, t, Text, toast, useEffect, useRef, useState, View } from '@zwosocial/mod/ui';

import { Board } from './board';
import { isOver, pairsOf, SEATS_MOST, SIZES, table, upNow, WAITS, winners, type Seat, type Table } from './table';

const me = () => chat.me?.id;
const myName = () => chat.me?.name || t({ pt: 'Alguém', en: 'Somebody' });
/** As the chat knows them. What was written on sitting down is for whoever is not there any more. */
const nameOf = (seat: Seat | undefined) => chat.members.find((m) => m.id === seat?.id)?.name || seat?.name || '';
const list = (names: string[]) => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} ${t({ pt: 'e', en: 'and' })} ${names.at(-1)}`);

function result(s: Table): string {
  const won = winners(s);
  const pairs = won.length ? pairsOf(s, won[0].id) : 0;
  if (s.seats.length === 1) return t({ pt: 'Encontrou todos', en: 'You found them all' });
  if (won.length > 1) return t({ pt: `Empate entre ${list(won.map(nameOf))}, com ${pairs} pares`, en: `A tie between ${list(won.map(nameOf))}, with ${pairs} pairs` });
  if (won[0]?.id === me()) return t({ pt: `Vitória, com ${pairs} pares`, en: `You won, with ${pairs} pairs` });
  return t({ pt: `${nameOf(won[0])} ganhou, com ${pairs} pares`, en: `${nameOf(won[0])} won, with ${pairs} pairs` });
}

/** Who plays, how many pairs each one has, and whose turn it is. */
function Players({ s, small }: { s: Table; small?: boolean }) {
  const over = isOver(s);
  return (
    <Row style={{ justify: 'center', wrap: true, gap: small ? 10 : 16 }}>
      {s.seats.map((seat, i) => {
        const now = !over && i === s.turn;
        return (
          <View key={seat.id} style={{ align: 'center', gap: 3, width: small ? 44 : 60 }}>
            <Animated to={{ scale: now ? 1.08 : 0.94 }} how="bounce">
              <View style={{ padding: 2, radius: 999, border: 2.5, borderColor: now ? 'primary' : 'surface/0' }}>
                <Avatar of={seat} size={small ? 30 : 42} />
              </View>
            </Animated>
            <Text weight="bold" size={small ? 13 : 15}>{pairsOf(s, seat.id)}</Text>
          </View>
        );
      })}
    </Row>
  );
}

function Deal({ again }: { again?: boolean }) {
  return (
    <View style={{ gap: 12 }}>
      <Text align="center" color="textSecondary">{again ? t({ pt: 'Outra?', en: 'Another?' }) : t({ pt: 'Quantos pares há na mesa?', en: 'How many pairs are on the table?' })}</Text>
      <Row style={{ gap: 10 }}>
        {SIZES.map((n) => (
          <Button
            key={n}
            style={{ flex: 1 }}
            kind={n === SIZES[0] ? 'main' : 'plain'}
            label={String(n)}
            onPress={() => {
              haptic('firm');
              deal(n);
            }}
          />
        ))}
      </Row>
    </View>
  );
}
async function deal(pairs: number) {
  const first = !table.state.seats.some((x) => x.id === me());
  table.deal(pairs, myName());
  if (first) await chat.send({ type: 'table' });
}

function Page() {
  const s = table.use();
  const over = isOver(s);
  const now = upNow(s);
  const mine = now?.id === me();
  const seated = s.seats.some((x) => x.id === me());
  const [late, setLate] = useState(false);
  const cheered = useRef(over ? s.n : -1);
  useEffect(() => {
    setLate(false);
    if (over || mine || !seated) return;
    const timer = setTimeout(() => setLate(true), WAITS + 1000);
    return () => clearTimeout(timer);
  }, [s.at, s.turn, over, mine, seated]);
  useEffect(() => {
    if (!over || cheered.current === s.n) return;
    cheered.current = s.n;
    if (winners(s).some((x) => x.id === me())) {
      haptic('win');
      effects.confetti();
    }
  }, [over, s.n]);

  if (!s.cards.length) {
    return (
      <View style={{ flex: 1, justify: 'center', padding: 24, gap: 24 }}>
        <Text kind="title" align="center">{t({ pt: 'Vire duas. Se forem iguais, são suas.', en: 'Turn two. If they match, they are yours.' })}</Text>
        <Deal />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, padding: 12, gap: 12 }}>
      <Players s={s} />
      <Text align="center" weight="medium" color={mine && !over ? 'text' : 'textSecondary'}>
        {over ? result(s) : mine ? t({ pt: 'É a sua vez', en: 'It is your turn' }) : t({ pt: `É a vez de ${nameOf(now)}`, en: `It is ${nameOf(now)}'s turn` })}
      </Text>
      <Board s={s} mine={mine} onFlip={over ? undefined : (i) => (mine ? table.flip(i) : seated ? toast(t({ pt: `É preciso esperar por ${nameOf(now)}`, en: `Wait for ${nameOf(now)}` })) : undefined)} />
      {over ? (
        <Deal again />
      ) : !seated && s.seats.length < SEATS_MOST ? (
        <Button kind="main" label={t({ pt: 'Jogar também', en: 'Play too' })} onPress={() => table.sit(myName())} />
      ) : late ? (
        <Button label={t({ pt: `Passar a vez de ${nameOf(now)}`, en: `Skip ${nameOf(now)}` })} onPress={() => table.pass()} />
      ) : null}
    </View>
  );
}

const TITLE = { pt: 'Pares', en: 'Pairs' };
const open = ({ chat: into }: { chat: Chat }) => into.openScreen(() => <Page />, { title: t(TITLE) });

messages.defineType('table', {
  words: () => ({ pt: 'Pus uma mesa de Pares. Quem joga?', en: 'I set a table of Pairs. Who will play?' }),
  render: () => <Invitation />,
});
function Invitation() {
  const s = table.use();
  const seated = s.seats.some((x) => x.id === me());
  if (!s.cards.length) return <Text>{t({ pt: 'Mesa de Pares', en: 'A table of Pairs' })}</Text>;
  return (
    <View style={{ gap: 12 }}>
      <Players s={s} small />
      <Board s={s} mine={false} height={s.cards.length > 24 ? 124 : 92} />
      {isOver(s) ? <Text align="center" kind="label">{result(s)}</Text> : null}
      <Button kind="main" label={isOver(s) ? t({ pt: 'Outra partida', en: 'Another game' }) : seated ? t({ pt: 'Continuar', en: 'Go on' }) : t({ pt: 'Jogar', en: 'Play' })}
        onPress={() => {
          open({ chat });
          if (!seated && !isOver(s)) table.sit(myName());
        }}
      />
    </View>
  );
}

chat.composer.addButton({ icon: 'grid', label: TITLE, onPress: open });
chat.commands.register('pares', { about: { pt: 'Abre a mesa de Pares', en: 'Opens the table of Pairs' } }, open);
