import { chat, messages, type Chat } from '@zwosocial/mod/chat';
import { Canvas } from '@zwosocial/mod/game';
import { Animated, Avatar, Button, haptic, Input, openSheet, close, Row, ScrollView, Spacer, t, Text, useEffect, useState, View } from '@zwosocial/mod/ui';

import { angleOf, cardOf, circle, isOpen, OWN_MOST, seatOf, SEATS_MOST, type Choice, type Circle, type Seat } from './circle';

const SPINS_FOR = 2600;
const FACE = 52;
/** A bottle that somebody else spun while this phone looked away does not spin again. */
const FRESH = 8000;

const sit = () => circle.sit(chat.me?.name || t({ pt: 'Alguém', en: 'Somebody' }));
/** As the chat knows them. What was written on sitting down is for whoever is not there any more: a phone may write any name. */
const realName = (seat: Seat | undefined) => chat.members.find((m) => m.id === seat?.id)?.name || seat?.name;
const nameOf = (s: Circle, id: string | undefined) => (id === chat.me?.id ? t({ pt: 'tu', en: 'you' }) : (realName(seatOf(s, id)) ?? t({ pt: 'alguém', en: 'somebody' })));

function Bottle() {
  return (
    <Canvas
      paused
      label={t({ pt: 'A garrafa', en: 'The bottle' })}
      style={{ width: 132, height: 132 }}
      onFrame={(c, { width }) => {
        const k = width / 132;
        c.scale(k, k);
        c.translate(66, 66);
        c.setShadow({ color: 'rgba(0,0,0,0.28)', blur: 10, y: 3 });
        const glass = c.createLinearGradient(-15, 0, 15, 0);
        glass.addColorStop(0, '#1E7A54');
        glass.addColorStop(0.45, '#35B27E');
        glass.addColorStop(1, '#17573C');
        c.fillStyle = glass;
        c.beginPath();
        c.moveTo(-6, -58);
        c.lineTo(6, -58);
        c.lineTo(6, -34);
        c.bezierCurveTo(6, -20, 16, -18, 16, -4);
        c.lineTo(16, 48);
        c.quadraticCurveTo(16, 58, 6, 58);
        c.lineTo(-6, 58);
        c.quadraticCurveTo(-16, 58, -16, 48);
        c.lineTo(-16, -4);
        c.bezierCurveTo(-16, -18, -6, -20, -6, -34);
        c.closePath();
        c.fill();
        c.setShadow(null);
        c.fillStyle = '#F2B134';
        c.beginPath();
        c.roundRect(-8, -65, 16, 10, 2.5);
        c.fill();
        c.fillStyle = '#FFF6DF';
        c.fillRect(-16, 6, 32, 26);
        // A band of diamonds around the label.
        c.fillStyle = '#D9483B';
        for (let i = 0; i < 4; i++) {
          c.beginPath();
          c.moveTo(-12 + i * 8, 13);
          c.lineTo(-8 + i * 8, 19);
          c.lineTo(-12 + i * 8, 25);
          c.lineTo(-16 + i * 8, 19);
          c.closePath();
          c.fill();
        }
        c.fillStyle = 'rgba(255,255,255,0.35)';
        c.beginPath();
        c.roundRect(-11.5, -8, 3.6, 58, 1.8);
        c.fill();
      }}
    />
  );
}

/** Everybody around the bottle, and how many times each one has done it. */
function Around({ s, spins, landed, onLand }: { s: Circle; /** It was spun just now, and is seen turning. */ spins: boolean; landed: boolean; onLand: () => void }) {
  const r = s.round;
  return (
    <View style={{ width: '100%', maxWidth: 340, aspectRatio: 1, alignSelf: 'center' }}>
      <View style={{ position: 'absolute', top: '17%', left: '17%', right: '17%', bottom: '17%', radius: 999, border: 1, borderColor: 'divider' }} />
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, align: 'center', justify: 'center' }}>
        <Animated key={r?.n ?? 0} from={{ rotate: (spins ? r?.from : r?.to) ?? 0 }} to={{ rotate: r ? r.to + (spins ? 360 * 5 : 0) : 0 }} how={SPINS_FOR} onEnd={onLand}>
          <Bottle />
        </Animated>
      </View>
      {s.seats.map((seat, i) => {
        const a = (angleOf(i, s.seats.length) * Math.PI) / 180;
        const picked = landed && r?.who === seat.id;
        return (
          <View key={seat.id} style={{ position: 'absolute', left: `${50 + Math.sin(a) * 40}%`, top: `${50 - Math.cos(a) * 40}%`, width: 84, height: 84, marginLeft: -42, marginTop: -36, align: 'center', gap: 5 }}>
            <Animated to={{ scale: picked ? 1.16 : 1 }} how="bounce">
              <View style={{ padding: 3, radius: 999, border: 2.5, borderColor: picked ? 'primary' : 'surface/0' }}>
                <Avatar of={seat} size={FACE} />
              </View>
            </Animated>
            <Text kind="caption" lines={1} weight={picked ? 'bold' : 'regular'} color={picked ? 'text' : 'textSecondary'}>
              {realName(seat)}
              {s.points[seat.id] ? ` · ${s.points[seat.id]}` : ''}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function Own() {
  const [words, setWords] = useState('');
  const send = () => {
    circle.ask(words);
    close();
  };
  return (
    <View style={{ gap: 16 }}>
      <Input value={words} onChange={setWords} max={OWN_MOST} lines={3} autoFocus label={t({ pt: 'O que queres perguntar ou pedir', en: 'What you want to ask' })} />
      <Button kind="main" label={t({ pt: 'Pôr na mesa', en: 'Put it on the table' })} disabled={!words.trim()} onPress={send} />
    </View>
  );
}

const KIND = { truth: { pt: 'Verdade', en: 'Truth' }, dare: { pt: 'Consequência', en: 'Dare' } } as const;

function Pick({ choice }: { choice: Choice }) {
  const press = () => {
    haptic('firm');
    circle.choose(choice);
  };
  return (
    <View onPress={press} label={t(KIND[choice])} style={{ flex: 1, height: 104, radius: 22, align: 'center', justify: 'center', background: choice === 'truth' ? 'info/18' : 'danger/18' }}>
      <Text kind="heading" align="center">{t(KIND[choice])}</Text>
    </View>
  );
}

/** What there is to do now, for whoever is looking. */
function Now({ s, landed }: { s: Circle; landed: boolean }) {
  const me = chat.me?.id;
  const r = s.round;
  const seated = !!seatOf(s, me);
  const card = cardOf(s);

  if (!seated) {
    const full = s.seats.length >= SEATS_MOST;
    return (
      <View style={{ gap: 12 }}>
        <Text align="center" color="textSecondary">
          {full ? t({ pt: 'A roda está cheia. Podes ficar a ver.', en: 'The circle is full. You can watch.' }) : t({ pt: 'Senta-te para a garrafa te poder escolher.', en: 'Sit down so that the bottle can pick you.' })}
        </Text>
        {full ? null : <Button kind="main" label={t({ pt: 'Sentar-me', en: 'Sit down' })} onPress={sit} />}
      </View>
    );
  }
  if (r && !landed) return <Text align="center" kind="heading" color="textSecondary">{t({ pt: 'A quem calha…', en: 'Who will it be…' })}</Text>;
  if (!r || r.end) {
    return (
      <View style={{ gap: 14 }}>
        {r?.end ? (
          <Row style={{ justify: 'center' }}>
            <Text align="center" color="textSecondary">
              {r.end === 'done'
                ? t({ pt: r.who === me ? 'Cumpriste' : `${nameOf(s, r.who)} cumpriu`, en: r.who === me ? 'You did it' : `${nameOf(s, r.who)} did it` })
                : t({ pt: r.who === me ? 'Passaste desta vez' : `${nameOf(s, r.who)} passou`, en: r.who === me ? 'You passed' : `${nameOf(s, r.who)} passed` })}
            </Text>
            {r.end === 'done' && (r.who !== me || r.claps.length) ? (
              <Button kind="quiet" icon="hand-left" label={r.claps.length ? String(r.claps.length) : t({ pt: 'Palmas', en: 'Clap' })} disabled={r.who === me || r.claps.includes(me ?? '')} onPress={() => circle.clap()} />
            ) : null}
          </Row>
        ) : s.seats.length < 2 ? (
          <Text align="center" color="textSecondary">{t({ pt: 'Falta mais uma pessoa. O convite está na conversa.', en: 'One more person is needed. The invitation is in the chat.' })}</Text>
        ) : null}
        <Button
          kind="main"
          icon="refresh"
          label={t({ pt: 'Rodar', en: 'Spin' })}
          disabled={s.seats.length < 2}
          onPress={() => {
            haptic('firm');
            circle.spin();
          }}
        />
      </View>
    );
  }
  if (!card) {
    if (r.who !== me) return <Text align="center" kind="heading">{t({ pt: `Calhou a ${nameOf(s, r.who)}`, en: `It is ${nameOf(s, r.who)}` })}</Text>;
    return (
      <View style={{ gap: 12 }}>
        <Text align="center" kind="heading">{t({ pt: 'Calhou-te a ti', en: 'It is you' })}</Text>
        <Row style={{ gap: 12 }}>
          <Pick choice="truth" />
          <Pick choice="dare" />
        </Row>
      </View>
    );
  }
  return (
    <View style={{ gap: 14 }}>
      <Animated key={`${r.n} ${r.own ?? ''}`} from={{ y: 24, opacity: 0, scale: 0.94 }} to={{ y: 0, opacity: 1, scale: 1 }}>
        <View style={{ radius: 22, padding: 20, gap: 8, background: r.choice === 'truth' ? 'info/18' : 'danger/18' }}>
          <Text kind="label" color="textSecondary">
            {t(KIND[r.choice!])}
            {r.own ? ` · ${t({ pt: `de ${nameOf(s, r.asks)}`, en: `from ${nameOf(s, r.asks)}` })}` : ''}
          </Text>
          <Text kind="title">{t(card)}</Text>
        </View>
      </Animated>
      {r.who === me ? (
        <Row style={{ gap: 12 }}>
          <Button style={{ flex: 1 }} label={t({ pt: 'Passo', en: 'Pass' })} onPress={() => circle.end(false)} />
          <Button
            style={{ flex: 1 }}
            kind="main"
            label={t({ pt: 'Já fiz', en: 'Done' })}
            onPress={() => {
              haptic('win');
              circle.end(true);
            }}
          />
        </Row>
      ) : r.asks === me && !r.own ? (
        <Button kind="quiet" icon="create" label={t({ pt: 'Trocar por uma minha', en: 'Ask my own' })} onPress={() => openSheet(() => <Own />, { title: t(KIND[r.choice!]) })} />
      ) : (
        <Text align="center" color="textSecondary">{t({ pt: `À espera de ${nameOf(s, r.who)}`, en: `Waiting for ${nameOf(s, r.who)}` })}</Text>
      )}
    </View>
  );
}

function Page() {
  const s = circle.use();
  const n = s.round?.n ?? 0;
  const [old] = useState(() => (s.round && Date.now() - s.round.at > FRESH ? n : 0));
  const [seen, setSeen] = useState(old);
  const landed = seen >= n;
  useEffect(() => {
    if (landed && s.round && !s.round.choice && s.round.who === chat.me?.id) haptic('win');
  }, [landed, n]);
  return (
    <ScrollView style={{ flex: 1, padding: 20, gap: 28 }}>
      <Around s={s} spins={n > old} landed={landed} onLand={() => setSeen(n)} />
      <Now s={s} landed={landed} />
      <Spacer size={8} />
      {seatOf(s, chat.me?.id) ? <Button kind="quiet" label={t({ pt: 'Sair da roda', en: 'Leave the circle' })} onPress={() => circle.leave()} /> : null}
    </ScrollView>
  );
}

const TITLE = { pt: 'Verdade ou Consequência', en: 'Truth or Dare' };
const open = (into: Chat) => into.openScreen(() => <Page />, { title: t(TITLE) });

/** Opens the circle, sits down, and tells the chat if there was nobody in it. */
async function begin({ chat: into }: { chat: Chat }) {
  const empty = !circle.state.seats.length;
  open(into);
  sit();
  if (empty) await into.send({ type: 'circle' });
}

messages.defineType('circle', {
  words: () => ({ pt: 'Abri uma roda de Verdade ou Consequência. Anda daí.', en: 'I opened a circle of Truth or Dare. Come along.' }),
  render: () => <Invitation />,
});

function Invitation() {
  const s = circle.use();
  const r = s.round;
  const inside = !!seatOf(s, chat.me?.id);
  return (
    <View style={{ gap: 10 }}>
      <Text weight="bold">{t(TITLE)}</Text>
      {s.seats.length ? (
        <Row style={{ gap: 0 }}>
          {s.seats.slice(0, 6).map((seat, i) => (
            <View key={seat.id} style={{ marginLeft: i ? -10 : 0 }}><Avatar of={seat} size={34} /></View>
          ))}
          {s.seats.length > 6 ? <Text kind="caption" style={{ marginLeft: 8 }}>+{s.seats.length - 6}</Text> : null}
        </Row>
      ) : null}
      <Text kind="caption">
        {r && isOpen(s)
          ? t({ pt: r.who === chat.me?.id ? 'Calhou-te a ti' : `Calhou a ${nameOf(s, r.who)}`, en: `It is ${nameOf(s, r.who)}` })
          : s.seats.length < 2 ? t({ pt: 'À espera de mais gente', en: 'Waiting for more people' }) : t({ pt: `${s.seats.length} na roda`, en: `${s.seats.length} in the circle` })}
      </Text>
      <Button
        kind="main"
        label={inside ? t({ pt: 'Voltar à roda', en: 'Back to the circle' }) : t({ pt: 'Entrar', en: 'Join' })}
        onPress={() => {
          open(chat);
          if (!inside) sit();
        }}
      />
    </View>
  );
}

chat.composer.addButton({ icon: 'wine', label: { pt: 'Verdade', en: 'Truth' }, onPress: begin });
chat.commands.register('verdade', { about: { pt: 'Abre uma roda de Verdade ou Consequência', en: 'Opens a circle of Truth or Dare' } }, begin);
