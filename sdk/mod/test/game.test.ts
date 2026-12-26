import { expect, test } from 'bun:test';

import { find, phone, press } from './phone';

const GAME = `
import { chat } from '@zwosocial/mod/chat';
import { Canvas, image, sound } from '@zwosocial/mod/game';
const ball = { x: 10, v: 100 };
const Game = () => <Canvas label="jogo" onTouch={(t) => { ball.x = t.x; sound('hit.mp3').play({ volume: 0.5 }); }} onFrame={(ctx, { dt, time, width, height }) => {
  ball.x += ball.v * dt;
  ctx.fillStyle = 'primary'; ctx.fillRect(0, 0, width, height);
  ctx.save(); ctx.translate(ball.x, 20); ctx.fillStyle = '#ff000080'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Olá', 50, 50); ctx.fillText('Olá', 50, 90);
  ctx.drawImage(image('carta.png'), 1, 2);
}} />;
chat.commands.register('go', ({ chat }) => chat.openScreen(() => <Game />));`;

test('a canvas becomes numbers, and words are sent once', async () => {
  const p = phone(GAME, { files: { 'carta.png': [40, 60], 'hit.mp3': [0, 0] } });
  p.mod.command('go', '', {});
  await p.settle();
  const view = p.page();
  await p.settle();
  const node = find(view, (n) => n.type === 'Canvas')!;
  expect(node.props).toEqual({ label: 'jogo', onFrame: true, onTouch: true });
  expect((await view.frame(node.id, 0)).byteLength).toBe(0);
  view.canvas(node.id, 100, 200);
  const first = new Float32Array(await view.frame(node.id, 1));
  const color = [7, 91, 61, 245, 1];
  expect([...first.slice(0, 5)]).toEqual(color);
  expect([...first.slice(5, 10)]).toEqual([12, 0, 0, 100, 200]);
  expect([...first.slice(10, 14)]).toEqual([1, 3, 10, 20]);
  const words = [...first.slice(14)];
  const at = words.indexOf(41);
  const word = words[at + 1];
  expect(p.mod.word(word)).toBe('Olá');
  expect(words.slice(at + 2, at + 9)).toEqual([50, 50, 24, 700, 1, 0, 0]);
  expect(words.slice(-10)).toEqual([40, 2, 0, 0, 40, 60, 1, 2, 40, 60]);
  expect(p.mod.word(2)).toBe('carta.png');

  // After a pause nothing jumps: a frame is never longer than 50 ms.
  const later = new Float32Array(await view.frame(node.id, 9));
  expect(later[12]).toBeCloseTo(15, 3);
  view.touch(node.id, 'onTouch', { kind: 'down', id: 0, x: 70, y: 3 });
  const third = new Float32Array(await view.frame(node.id, 9));
  expect(third[12]).toBeCloseTo(70, 3);
  expect(p.of('sound')).toEqual([['play', 'hit.mp3', { volume: 0.5, rate: 1, loop: false }]]);
  expect(p.logs).toEqual([]);
});

test('a frame that throws says so and the next one goes on', async () => {
  const p = phone(`import { chat } from '@zwosocial/mod/chat'; import { Canvas } from '@zwosocial/mod/game';
let n = 0; chat.commands.register('go', ({ chat }) => chat.openScreen(() => <Canvas onFrame={(ctx) => { if (!n++) throw new Error('uma vez'); ctx.fillRect(0, 0, 1, 1); }} />));`);
  p.mod.command('go', '', {});
  await p.settle();
  const view = p.page();
  await p.settle();
  const [id] = view.tree.roots();
  view.canvas(id, 10, 10);
  await view.frame(id, 0);
  expect((await view.frame(id, 1)).byteLength).toBe(20);
  await p.settle();
  expect(p.logs[0]).toContain('uma vez');
});

test('a frame with too much in it is cut, and says so', async () => {
  const p = phone(`import { chat } from '@zwosocial/mod/chat'; import { Canvas } from '@zwosocial/mod/game';
chat.commands.register('go', ({ chat }) => chat.openScreen(() => <Canvas onFrame={(ctx) => { for (let i = 0; i < 60000; i++) ctx.fillRect(i, 0, 1, 1); }} />));`);
  p.mod.command('go', '', {});
  await p.settle();
  const view = p.page();
  await p.settle();
  const [id] = view.tree.roots();
  view.canvas(id, 10, 10);
  expect((await view.frame(id, 0)).byteLength).toBeLessThanOrEqual(1 << 19);
  await p.settle();
  expect(p.logs[0]).toContain('too much in it');
});

test('one that stands still is drawn again when it has something new to show, and only then', async () => {
  const p = phone(`
import { chat } from '@zwosocial/mod/chat';
import { Canvas } from '@zwosocial/mod/game';
import { Button, useState, View } from '@zwosocial/mod/ui';
const draw = () => {};
const Page = () => { const [n, set] = useState(1); const [other, setOther] = useState(0);
  return <View><Button label="more" onPress={() => set(n + 1)} /><Button label="other" onPress={() => setOther(other + 1)} />
    <Canvas paused label="new" onFrame={(c) => { for (let i = 0; i < n; i++) c.fillRect(i, 0, 1, 1); }} />
    <Canvas paused label="same" onFrame={draw} /></View>; };
chat.commands.register('go', ({ chat }) => chat.openScreen(() => <Page />));`);
  p.mod.command('go', '', {});
  await p.settle();
  const view = p.page();
  await p.settle();
  const turn = (label: string) => find(view, (n) => n.type === 'Canvas' && n.props.label === label)!.props.turn;
  expect([turn('new'), turn('same')]).toEqual([undefined, undefined]);
  press(view, 'more');
  await p.settle();
  const first = turn('new');
  expect(first).toBeGreaterThan(0);
  press(view, 'more');
  await p.settle();
  expect(turn('new')).toBeGreaterThan(first as number);
  expect(turn('same')).toBeUndefined();
});
