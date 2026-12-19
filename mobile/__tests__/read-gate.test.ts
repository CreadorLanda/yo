import { expect, test } from 'bun:test';

import { createReadGate } from '@/data/read-gate';

function setup() {
  const sent: Array<[string, number]> = [];
  let visible = true;
  const gate = createReadGate(
    () => visible,
    (c, m) => sent.push([c, m]),
  );
  return { gate, sent, setVisible: (v: boolean) => (visible = v) };
}

test('com a conversa à vista marca como lida logo', () => {
  const { gate, sent } = setup();
  gate.readOrDefer('c1', 5);
  expect(sent).toEqual([['c1', 5]]);
});

test('em segundo plano não marca; ao voltar marca só a mais recente', () => {
  const { gate, sent, setVisible } = setup();
  setVisible(false);
  gate.readOrDefer('c1', 5);
  gate.readOrDefer('c1', 7);
  gate.readOrDefer('c1', 6);
  expect(sent).toEqual([]);
  setVisible(true);
  gate.flush('c1');
  expect(sent).toEqual([['c1', 7]]);
  gate.flush('c1');
  expect(sent).toHaveLength(1);
});

test('cada conversa guarda a sua', () => {
  const { gate, sent, setVisible } = setup();
  setVisible(false);
  gate.readOrDefer('a', 1);
  gate.readOrDefer('b', 2);
  setVisible(true);
  gate.flush('a');
  expect(sent).toEqual([['a', 1]]);
});
