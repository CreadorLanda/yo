import { chat, messages, type Chat } from '@zwosocial/mod/chat';
import { Canvas, type Context2D } from '@zwosocial/mod/game';
import { Button, confirm, haptic, Row, t, Text, useRef, useState, View } from '@zwosocial/mod/ui';

import { board, COLORS, lighter, type Board } from './board';

const TITLE = { pt: 'Quadro', en: 'Board' };

/** A soft line through points in thousandths, on a board this wide. */
function stroke(c: Context2D, points: readonly number[], color: string, size: number) {
  const k = size / 1000;
  c.strokeStyle = color;
  c.lineWidth = Math.max(2, size * 0.012);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(points[0] * k, points[1] * k);
  for (let i = 2; i < points.length - 2; i += 2) {
    // From the middle of one piece to the middle of the next: no corners.
    c.quadraticCurveTo(points[i] * k, points[i + 1] * k, ((points[i] + points[i + 2]) / 2) * k, ((points[i + 1] + points[i + 3]) / 2) * k);
  }
  c.lineTo(points[points.length - 2] * k, points[points.length - 1] * k);
  c.stroke();
}

function paint(c: Context2D, s: Board, size: number) {
  c.fillStyle = '#FFFFFF';
  c.fillRect(0, 0, size, size);
  for (const line of s.lines) stroke(c, line.points, COLORS[line.color], size);
}

function Page() {
  const s = board.use();
  const [color, setColor] = useState(0);
  /** The line under the finger. It goes to the others when the finger leaves. */
  const mine = useRef<number[]>([]);
  const size = useRef(1);
  const [drawing, setDrawing] = useState(false);
  return (
    <View style={{ flex: 1, padding: 16, gap: 16, justify: 'center' }}>
      <Canvas
        label={t({ pt: 'O quadro do grupo', en: 'The board of the group' })}
        paused={!drawing}
        style={{ width: '100%', aspectRatio: 1, radius: 20, clip: true, border: 1 }}
        onFrame={(c, { width }) => {
          size.current = width;
          paint(c, s, width);
          if (mine.current.length > 3) stroke(c, mine.current, COLORS[color], width);
        }}
        onTouch={({ kind, id, x, y }) => {
          // One finger draws. The others rest.
          if (id !== 0) return;
          const at = [(x / size.current) * 1000, (y / size.current) * 1000];
          if (kind === 'down') {
            mine.current = at;
            setDrawing(true);
          } else if (kind === 'move') mine.current.push(...at);
          else {
            const line = lighter(mine.current.length > 2 ? mine.current : [...mine.current, ...mine.current.map((v) => v + 1)]);
            mine.current = [];
            if (kind === 'up' && line.length > 3) board.draw(color, line);
            setDrawing(false);
          }
        }}
      />
      <Row style={{ justify: 'between' }}>
        {COLORS.map((it, i) => (
          <View key={it} label={`${t({ pt: 'Cor', en: 'Colour' })} ${i + 1}`} onPress={() => { haptic(); setColor(i); }} style={{ padding: 3, radius: 999, border: 2.5, borderColor: i === color ? 'text' : 'surface/0' }}>
            <View style={{ width: 32, height: 32, radius: 16, background: it }} />
          </View>
        ))}
      </Row>
      <Row style={{ gap: 12 }}>
        <Button style={{ flex: 1 }} icon="arrow-back" label={t({ pt: 'Voltar atrás', en: 'Undo' })} disabled={!s.lines.some((l) => l.by === chat.me?.id)} onPress={() => board.undo()} />
        <Button
          style={{ flex: 1 }}
          kind="danger"
          label={t({ pt: 'Limpar', en: 'Clear' })}
          disabled={!s.lines.length}
          onPress={async () => {
            if (await confirm({ title: t({ pt: 'Limpar o quadro?', en: 'Clear the board?' }), text: t({ pt: 'Fica vazio para toda a gente.', en: 'It becomes empty for everybody.' }), yes: t({ pt: 'Limpar', en: 'Clear' }), danger: true })) board.clear();
          }}
        />
      </Row>
    </View>
  );
}

const open = (here: Chat) => here.openScreen(() => <Page />, { title: t(TITLE) });

/** The board as it is now, in the chat. */
function Small() {
  const s = board.use();
  return (
    <View style={{ gap: 10 }}>
      <Canvas key={s.lines.length} paused style={{ width: '100%', aspectRatio: 1, radius: 14, clip: true }} onFrame={(c, { width }) => paint(c, s, width)} />
      <Button kind="main" label={t({ pt: 'Desenhar', en: 'Draw' })} onPress={() => open(chat)} />
      {s.lines.length ? null : <Text kind="caption" align="center">{t({ pt: 'Ainda está em branco.', en: 'It is still blank.' })}</Text>}
    </View>
  );
}

messages.defineType('board', { words: () => ({ pt: 'Pus um quadro para desenharmos.', en: 'I put up a board for us to draw on.' }), render: () => <Small /> });

chat.composer.addButton({
  icon: 'pencil',
  label: TITLE,
  onPress: async ({ chat: here }) => {
    open(here);
    if (!board.state.lines.length) await here.send({ type: 'board' });
  },
});
